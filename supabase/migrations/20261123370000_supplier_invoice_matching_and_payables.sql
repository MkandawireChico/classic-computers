-- Supplier invoice matching, accounts payable and append-only payment ledger.
create sequence public.supplier_invoice_number_seq;

create table public.supplier_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  supplier_name_snapshot text not null,
  supplier_invoice_reference text not null check(length(btrim(supplier_invoice_reference)) between 1 and 120),
  currency_code char(3) not null check(currency_code ~ '^[A-Z]{3}$'),
  invoice_date date not null,
  due_date date,
  total_amount numeric(14,2) not null check(total_amount > 0),
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check(due_date is null or due_date >= invoice_date)
);
create unique index supplier_invoices_reference_ci_uidx
  on public.supplier_invoices(supplier_id,lower(supplier_invoice_reference));
create index supplier_invoices_supplier_date_idx
  on public.supplier_invoices(supplier_id,invoice_date desc);

create table public.supplier_invoice_receipts (
  id uuid primary key default gen_random_uuid(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete restrict,
  stock_receipt_id uuid not null unique references public.stock_receipts(id) on delete restrict,
  matched_at timestamptz not null default now(),
  matched_by uuid not null references auth.users(id) on delete restrict
);
create index supplier_invoice_receipts_invoice_idx
  on public.supplier_invoice_receipts(supplier_invoice_id);

create table public.supplier_invoice_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete restrict,
  transaction_type text not null default 'payment' check(transaction_type in ('payment','reversal')),
  original_payment_id uuid references public.supplier_invoice_payments(id) on delete restrict,
  amount numeric(14,2) not null check(amount > 0),
  currency_code char(3) not null check(currency_code ~ '^[A-Z]{3}$'),
  payment_method text not null check(payment_method in ('bank_transfer','cash','cheque','mobile_money','other')),
  provider text not null check(length(btrim(provider)) between 2 and 80),
  provider_reference text not null check(length(btrim(provider_reference)) between 2 and 120),
  provider_checked boolean not null default false,
  notes text,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  recorded_at timestamptz not null default now(),
  check((transaction_type='payment' and original_payment_id is null) or (transaction_type='reversal' and original_payment_id is not null))
);
create unique index supplier_invoice_payments_reference_ci_uidx
  on public.supplier_invoice_payments(lower(provider),lower(provider_reference));
create index supplier_invoice_payments_invoice_date_idx
  on public.supplier_invoice_payments(supplier_invoice_id,recorded_at desc);

alter table public.supplier_invoices enable row level security;
alter table public.supplier_invoice_receipts enable row level security;
alter table public.supplier_invoice_payments enable row level security;

create policy "supplier finance readers can read invoices"
on public.supplier_invoices for select to authenticated
using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read invoice receipt matches"
on public.supplier_invoice_receipts for select to authenticated
using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read invoice payments"
on public.supplier_invoice_payments for select to authenticated
using(public.has_permission(auth.uid(),'suppliers.finance.read'));

-- Finance readers need supplier and GRN snapshots to reconcile accounts payable.
create policy "supplier finance readers can read supplier records"
on public.suppliers for select to authenticated
using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read goods received notes"
on public.stock_receipts for select to authenticated
using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read goods received lines"
on public.stock_receipt_items for select to authenticated
using(public.has_permission(auth.uid(),'suppliers.finance.read'));

create or replace function public.reject_supplier_finance_mutation()
returns trigger language plpgsql set search_path=''
as $function$
begin
 raise exception 'Supplier financial records are append-only' using errcode='55000';
end;
$function$;
create trigger supplier_invoices_append_only before update or delete on public.supplier_invoices
for each row execute function public.reject_supplier_finance_mutation();
create trigger supplier_invoice_receipts_append_only before update or delete on public.supplier_invoice_receipts
for each row execute function public.reject_supplier_finance_mutation();
create trigger supplier_invoice_payments_append_only before update or delete on public.supplier_invoice_payments
for each row execute function public.reject_supplier_finance_mutation();
revoke all on function public.reject_supplier_finance_mutation() from public,anon,authenticated;

create or replace function public.register_supplier_invoice(
 p_supplier_id uuid,
 p_supplier_invoice_reference text,
 p_receipt_ids uuid[],
 p_invoice_date date,
 p_due_date date default null,
 p_total_amount numeric default null,
 p_notes text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();
 v_supplier public.suppliers%rowtype;
 v_invoice_id uuid;
 v_number text;
 v_currency char(3);
 v_receipt_count integer;
 v_distinct_count integer;
 v_receipt_total numeric(14,2);
 v_requested_total numeric(14,2);
 v_reference text:=nullif(btrim(p_supplier_invoice_reference),'');
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then
  raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501';
 end if;
 select * into v_supplier from public.suppliers where id=p_supplier_id for share;
 if not found then raise exception 'Supplier not found' using errcode='P0002'; end if;
 if v_reference is null or length(v_reference)>120 then raise exception 'Enter a valid supplier invoice reference' using errcode='22023'; end if;
 if p_invoice_date is null or (p_due_date is not null and p_due_date<p_invoice_date) then raise exception 'Invalid invoice or due date' using errcode='22023'; end if;
 if p_notes is not null and length(btrim(p_notes))>1000 then raise exception 'Invoice notes are too long' using errcode='22023'; end if;
 if p_receipt_ids is null or cardinality(p_receipt_ids)<1 or cardinality(p_receipt_ids)>100 then raise exception 'Select between 1 and 100 goods-received notes' using errcode='22023'; end if;
 select count(*),count(distinct x) into v_receipt_count,v_distinct_count from unnest(p_receipt_ids) x;
 if v_receipt_count<>v_distinct_count or v_receipt_count<>cardinality(p_receipt_ids) then raise exception 'Duplicate goods-received note selected' using errcode='22023'; end if;
 -- Lock receipts in stable order. A receipt can be matched to one supplier invoice only.
 perform 1 from public.stock_receipts r where r.id=any(p_receipt_ids) order by r.id for update;
 select count(*),min(r.currency_code),sum(r.total_cost)
 into v_receipt_count,v_currency,v_receipt_total
 from public.stock_receipts r
 where r.id=any(p_receipt_ids) and r.supplier_id=p_supplier_id;
 if v_receipt_count<>cardinality(p_receipt_ids) then raise exception 'One or more goods-received notes do not belong to this supplier' using errcode='22023'; end if;
 if exists(select 1 from public.stock_receipts r where r.id=any(p_receipt_ids) and r.currency_code<>v_currency) then raise exception 'Matched receipts must use the same currency' using errcode='22023'; end if;
 if exists(select 1 from public.supplier_invoice_receipts m where m.stock_receipt_id=any(p_receipt_ids)) then raise exception 'A goods-received note is already matched to an invoice' using errcode='23505'; end if;
 if exists(select 1 from public.stock_receipts r where r.id=any(p_receipt_ids) and r.supplier_invoice_reference is not null and lower(r.supplier_invoice_reference)<>lower(v_reference)) then
  raise exception 'Supplier invoice reference differs from the reference recorded on a goods-received note' using errcode='22023';
 end if;
 v_requested_total:=round(p_total_amount,2);
 if v_requested_total is null or v_requested_total<=0 or p_total_amount>999999999999.99 or v_requested_total<>round(v_receipt_total,2) then
  raise exception 'Invoice total must equal the total value of the matched goods-received notes' using errcode='22023';
 end if;
 v_number:='SIN-'||to_char(clock_timestamp(),'YYYYMMDD')||'-'||lpad(nextval('public.supplier_invoice_number_seq')::text,6,'0');
 insert into public.supplier_invoices(invoice_number,supplier_id,supplier_name_snapshot,supplier_invoice_reference,currency_code,invoice_date,due_date,total_amount,notes,created_by)
 values(v_number,p_supplier_id,v_supplier.name,v_reference,v_currency,p_invoice_date,p_due_date,v_requested_total,nullif(btrim(p_notes),''),v_user)
 returning id into v_invoice_id;
 insert into public.supplier_invoice_receipts(supplier_invoice_id,stock_receipt_id,matched_by)
 select v_invoice_id,x,v_user from unnest(p_receipt_ids) x;
 perform public.log_audit_event('procurement.supplier_invoice_registered','supplier_invoice',v_invoice_id,jsonb_build_object('invoice_number',v_number,'supplier_id',p_supplier_id,'receipt_count',v_receipt_count,'total_amount',v_requested_total,'currency_code',v_currency));
 return v_invoice_id;
end;
$function$;

create or replace function public.record_supplier_invoice_payment(
 p_supplier_invoice_id uuid,
 p_amount numeric,
 p_payment_method text,
 p_provider text,
 p_provider_reference text,
 p_provider_checked boolean default false,
 p_notes text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();
 v_invoice public.supplier_invoices%rowtype;
 v_paid numeric(14,2);
 v_payment_id uuid;
 v_provider text:=nullif(btrim(p_provider),'');
 v_reference text:=nullif(btrim(p_provider_reference),'');
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501'; end if;
 select * into v_invoice from public.supplier_invoices where id=p_supplier_invoice_id for update;
 if not found then raise exception 'Supplier invoice not found' using errcode='P0002'; end if;
 if p_amount is null or round(p_amount,2)<=0 or p_amount>999999999999.99 then raise exception 'Payment amount must be positive and within the supported limit' using errcode='22023'; end if;
 if p_provider_checked is distinct from true then raise exception 'Verify the supplier payment reference before recording payment' using errcode='22023'; end if;
 if p_payment_method not in ('bank_transfer','cash','cheque','mobile_money','other') then raise exception 'Invalid payment method' using errcode='22023'; end if;
 if v_provider is null or length(v_provider)>80 or v_reference is null or length(v_reference)>120 then raise exception 'A valid provider and payment reference are required' using errcode='22023'; end if;
 if p_notes is not null and length(btrim(p_notes))>500 then raise exception 'Payment notes are too long' using errcode='22023'; end if;
 select coalesce(sum(case when transaction_type='payment' then amount else -amount end),0)
 into v_paid from public.supplier_invoice_payments where supplier_invoice_id=p_supplier_invoice_id;
 if round(p_amount,2)>v_invoice.total_amount-v_paid then raise exception 'Payment exceeds the outstanding supplier invoice balance' using errcode='22023'; end if;
 insert into public.supplier_invoice_payments(supplier_invoice_id,amount,currency_code,payment_method,provider,provider_reference,provider_checked,notes,recorded_by)
 values(p_supplier_invoice_id,round(p_amount,2),v_invoice.currency_code,p_payment_method,v_provider,v_reference,coalesce(p_provider_checked,false),nullif(btrim(p_notes),''),v_user)
 returning id into v_payment_id;
 perform public.log_audit_event('procurement.supplier_invoice_payment_recorded','supplier_invoice',p_supplier_invoice_id,jsonb_build_object('payment_id',v_payment_id,'amount',round(p_amount,2),'currency_code',v_invoice.currency_code,'payment_method',p_payment_method));
 return v_payment_id;
end;
$function$;

create view public.supplier_invoice_balances with (security_invoker=true) as
select i.id,i.invoice_number,i.supplier_id,i.supplier_name_snapshot,i.supplier_invoice_reference,
 i.currency_code,i.invoice_date,i.due_date,i.total_amount,i.notes,i.created_by,i.created_at,
 coalesce(sum(case when p.transaction_type='payment' then p.amount else -p.amount end),0)::numeric(14,2) as amount_paid,
 (i.total_amount-coalesce(sum(case when p.transaction_type='payment' then p.amount else -p.amount end),0))::numeric(14,2) as balance_due,
 case when coalesce(sum(case when p.transaction_type='payment' then p.amount else -p.amount end),0)>=i.total_amount then 'paid'
      when coalesce(sum(case when p.transaction_type='payment' then p.amount else -p.amount end),0)>0 then 'partially_paid'
      when i.due_date is not null and i.due_date<(now() at time zone 'Africa/Blantyre')::date then 'overdue'
      else 'unpaid' end as payment_status
from public.supplier_invoices i
left join public.supplier_invoice_payments p on p.supplier_invoice_id=i.id
group by i.id;

grant select on public.supplier_invoices,public.supplier_invoice_receipts,public.supplier_invoice_payments,public.supplier_invoice_balances to authenticated;
revoke all on function public.register_supplier_invoice(uuid,text,uuid[],date,date,numeric,text) from public,anon;
revoke all on function public.record_supplier_invoice_payment(uuid,numeric,text,text,text,boolean,text) from public,anon;
grant execute on function public.register_supplier_invoice(uuid,text,uuid[],date,date,numeric,text) to authenticated;
grant execute on function public.record_supplier_invoice_payment(uuid,numeric,text,text,text,boolean,text) to authenticated;

insert into public.permissions(key,description) values
('suppliers.finance.read','View supplier invoices, payment records and account statements.'),
('suppliers.finance.manage','Register matched supplier invoices and record supplier payments.')
on conflict(key) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key in ('suppliers.finance.read','suppliers.finance.manage')
on conflict do nothing;

comment on table public.supplier_invoices is 'Immutable supplier invoices matched to one or more goods-received notes.';
comment on table public.supplier_invoice_payments is 'Append-only supplier payment ledger. Direct updates and deletes are prohibited.';

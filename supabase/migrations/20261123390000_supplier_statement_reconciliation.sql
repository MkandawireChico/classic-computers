-- Supplier statement reconciliation with maker-checker approval and immutable evidence.
create sequence public.supplier_reconciliation_number_seq;

create table public.supplier_reconciliations (
 id uuid primary key default gen_random_uuid(),
 reconciliation_number text not null unique,
 supplier_id uuid not null references public.suppliers(id) on delete restrict,
 supplier_name_snapshot text not null,
 currency_code char(3) not null check(currency_code ~ '^[A-Z]{3}$'),
 statement_period_start date not null,
 statement_period_end date not null,
 statement_date date not null,
 supplier_statement_balance numeric(14,2) not null,
 internal_ledger_balance numeric(14,2) not null,
 balance_variance numeric(14,2) generated always as (supplier_statement_balance-internal_ledger_balance) stored,
 status text not null default 'draft' check(status in ('draft','submitted','approved','rejected')),
 notes text,
 rejection_reason text,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 submitted_by uuid references auth.users(id) on delete restrict,
 submitted_at timestamptz,
 decided_by uuid references auth.users(id) on delete restrict,
 decided_at timestamptz,
 check(statement_period_end>=statement_period_start),
 check(statement_date>=statement_period_end),
 check((status='draft' and submitted_by is null and submitted_at is null and decided_by is null and decided_at is null)
  or (status='submitted' and submitted_by is not null and submitted_at is not null and decided_by is null and decided_at is null)
  or (status in ('approved','rejected') and submitted_by is not null and submitted_at is not null and decided_by is not null and decided_at is not null))
);
create index supplier_reconciliations_supplier_date_idx
 on public.supplier_reconciliations(supplier_id,statement_date desc);
create index supplier_reconciliations_status_date_idx
 on public.supplier_reconciliations(status,created_at desc);

create table public.supplier_reconciliation_lines (
 id uuid primary key default gen_random_uuid(),
 reconciliation_id uuid not null references public.supplier_reconciliations(id) on delete restrict,
 statement_reference text not null check(length(btrim(statement_reference)) between 1 and 120),
 document_type text not null check(document_type in ('invoice','payment','credit_note','debit_note','goods_received','purchase_order','other')),
 transaction_date date not null,
 direction text not null check(direction in ('charge','credit')),
 amount numeric(14,2) not null check(amount>0),
 matched_record_type text check(matched_record_type in ('supplier_invoice','supplier_payment','supplier_adjustment','stock_receipt','purchase_order')),
 matched_record_id uuid,
 match_status text not null default 'unmatched' check(match_status in ('matched','unmatched','partially_matched','variance')),
 variance_amount numeric(14,2) not null default 0,
 notes text,
 recorded_by uuid not null references auth.users(id) on delete restrict,
 recorded_at timestamptz not null default now(),
 check((matched_record_type is null and matched_record_id is null and match_status='unmatched')
  or (matched_record_type is not null and matched_record_id is not null and match_status in ('matched','partially_matched','variance')))
);
create index supplier_reconciliation_lines_parent_idx
 on public.supplier_reconciliation_lines(reconciliation_id,transaction_date,id);
create unique index supplier_reconciliation_lines_reference_ci_uidx
 on public.supplier_reconciliation_lines(reconciliation_id,lower(statement_reference));
create index supplier_reconciliation_lines_match_idx
 on public.supplier_reconciliation_lines(match_status,reconciliation_id);
create unique index supplier_reconciliation_lines_target_uidx
 on public.supplier_reconciliation_lines(reconciliation_id,matched_record_type,matched_record_id)
 where matched_record_id is not null;

create table public.supplier_reconciliation_events (
 id uuid primary key default gen_random_uuid(),
 reconciliation_id uuid not null references public.supplier_reconciliations(id) on delete restrict,
 event_type text not null check(event_type in ('created','line_added','submitted','approved','rejected')),
 actor_id uuid not null references auth.users(id) on delete restrict,
 event_data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index supplier_reconciliation_events_parent_idx
 on public.supplier_reconciliation_events(reconciliation_id,created_at,id);
create trigger supplier_reconciliation_lines_append_only
 before update or delete on public.supplier_reconciliation_lines
 for each row execute function public.reject_supplier_finance_mutation();
create trigger supplier_reconciliation_events_append_only
 before update or delete on public.supplier_reconciliation_events
 for each row execute function public.reject_supplier_finance_mutation();

alter table public.supplier_reconciliations enable row level security;
alter table public.supplier_reconciliation_lines enable row level security;
alter table public.supplier_reconciliation_events enable row level security;
create policy "supplier finance readers can read reconciliations"
 on public.supplier_reconciliations for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read reconciliation lines"
 on public.supplier_reconciliation_lines for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read reconciliation events"
 on public.supplier_reconciliation_events for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));
grant select on public.supplier_reconciliations,public.supplier_reconciliation_lines,public.supplier_reconciliation_events to authenticated;

-- Finance readers also need PO snapshots to perform three-way matching.
create policy "supplier finance readers can read procurement orders"
 on public.purchase_orders for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read procurement order lines"
 on public.purchase_order_items for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));
create policy "supplier finance readers can read procurement receipt links"
 on public.purchase_order_receipts for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));

-- Payment posting must respect credit/debit notes, not only the original invoice amount.
create or replace function public.record_supplier_invoice_payment(
 p_supplier_invoice_id uuid,p_amount numeric,p_payment_method text,p_provider text,
 p_provider_reference text,p_provider_checked boolean default false,p_notes text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();v_invoice public.supplier_invoices%rowtype;
 v_paid numeric(14,2);v_adjusted_total numeric(14,2);v_payment_id uuid;
 v_provider text:=nullif(btrim(p_provider),'');v_reference text:=nullif(btrim(p_provider_reference),'');
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501'; end if;
 select * into v_invoice from public.supplier_invoices where id=p_supplier_invoice_id for update;
 if not found then raise exception 'Supplier invoice not found' using errcode='P0002'; end if;
 if p_amount is null or round(p_amount,2)<=0 or p_amount>999999999999.99 then raise exception 'Payment amount must be positive and within the supported limit' using errcode='22023'; end if;
 if p_provider_checked is distinct from true then raise exception 'Verify the supplier payment reference before recording payment' using errcode='22023'; end if;
 if p_payment_method not in ('bank_transfer','cash','cheque','mobile_money','other') then raise exception 'Invalid payment method' using errcode='22023'; end if;
 if v_provider is null or length(v_provider)>80 or v_reference is null or length(v_reference)>120 then raise exception 'A valid provider and payment reference are required' using errcode='22023'; end if;
 if p_notes is not null and length(btrim(p_notes))>500 then raise exception 'Payment notes are too long' using errcode='22023'; end if;
 select v_invoice.total_amount+coalesce(sum(case when adjustment_type='debit_note' then amount else -amount end),0)
 into v_adjusted_total from public.supplier_invoice_adjustments where supplier_invoice_id=p_supplier_invoice_id;
 select coalesce(sum(case when transaction_type='payment' then amount else -amount end),0)
 into v_paid from public.supplier_invoice_payments where supplier_invoice_id=p_supplier_invoice_id;
 if round(p_amount,2)>v_adjusted_total-v_paid then raise exception 'Payment exceeds the outstanding adjusted supplier invoice balance' using errcode='22023'; end if;
 insert into public.supplier_invoice_payments(supplier_invoice_id,amount,currency_code,payment_method,provider,provider_reference,provider_checked,notes,recorded_by)
 values(p_supplier_invoice_id,round(p_amount,2),v_invoice.currency_code,p_payment_method,v_provider,v_reference,true,nullif(btrim(p_notes),''),v_user)
 returning id into v_payment_id;
 perform public.log_audit_event('procurement.supplier_invoice_payment_recorded','supplier_invoice',p_supplier_invoice_id,jsonb_build_object('payment_id',v_payment_id,'amount',round(p_amount,2),'currency_code',v_invoice.currency_code,'payment_method',p_payment_method,'adjusted_total',v_adjusted_total));
 return v_payment_id;
end;
$function$;

create or replace function public.create_supplier_reconciliation(
 p_supplier_id uuid,p_currency_code text,p_period_start date,p_period_end date,
 p_statement_date date,p_supplier_statement_balance numeric,p_notes text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();v_supplier public.suppliers%rowtype;v_internal numeric(14,2);
 v_id uuid;v_number text;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then
  raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501';
 end if;
 if p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$' then raise exception 'Invalid currency code' using errcode='22023'; end if;
 if p_period_start is null or p_period_end is null or p_period_end<p_period_start or p_statement_date<p_period_end then raise exception 'Invalid supplier statement dates' using errcode='22023'; end if;
 if p_supplier_statement_balance is null or abs(p_supplier_statement_balance)>999999999999.99 then raise exception 'Invalid supplier statement balance' using errcode='22023'; end if;
 if p_notes is not null and length(btrim(p_notes))>1000 then raise exception 'Statement notes are too long' using errcode='22023'; end if;
 select * into v_supplier from public.suppliers where id=p_supplier_id for share;
 if not found then raise exception 'Supplier not found' using errcode='P0002'; end if;
 select coalesce(sum(i.total_amount
   +coalesce(a.debit_total,0)-coalesce(a.credit_total,0)
   -coalesce(pay.net_paid,0)),0)::numeric(14,2) into v_internal
 from public.supplier_invoices i
 left join lateral (
  select sum(case when adjustment_type='debit_note' then amount else 0 end) as debit_total,
         sum(case when adjustment_type='credit_note' then amount else 0 end) as credit_total
  from public.supplier_invoice_adjustments
  where supplier_invoice_id=i.id and (recorded_at at time zone 'Africa/Blantyre')::date<=p_statement_date
 ) a on true
 left join lateral (
  select sum(case when transaction_type='payment' then amount else -amount end) as net_paid
  from public.supplier_invoice_payments
  where supplier_invoice_id=i.id and (recorded_at at time zone 'Africa/Blantyre')::date<=p_statement_date
 ) pay on true
 where i.supplier_id=p_supplier_id and i.currency_code=p_currency_code and i.invoice_date<=p_statement_date;
 v_number:='SR-'||to_char(clock_timestamp(),'YYYYMMDD')||'-'||lpad(nextval('public.supplier_reconciliation_number_seq')::text,6,'0');
 insert into public.supplier_reconciliations(reconciliation_number,supplier_id,supplier_name_snapshot,currency_code,statement_period_start,statement_period_end,statement_date,supplier_statement_balance,internal_ledger_balance,notes,created_by)
 values(v_number,p_supplier_id,v_supplier.name,p_currency_code,p_period_start,p_period_end,p_statement_date,round(p_supplier_statement_balance,2),v_internal,nullif(btrim(p_notes),''),v_user)
 returning id into v_id;
 insert into public.supplier_reconciliation_events(reconciliation_id,event_type,actor_id,event_data)
 values(v_id,'created',v_user,jsonb_build_object('reconciliation_number',v_number,'internal_balance',v_internal,'statement_balance',round(p_supplier_statement_balance,2)));
 perform public.log_audit_event('procurement.supplier_reconciliation_created','supplier_reconciliation',v_id,jsonb_build_object('reconciliation_number',v_number,'supplier_id',p_supplier_id,'currency_code',p_currency_code,'variance',round(p_supplier_statement_balance,2)-v_internal));
 return v_id;
end;
$function$;

create or replace function public.add_supplier_reconciliation_line(
 p_reconciliation_id uuid,p_statement_reference text,p_document_type text,
 p_transaction_date date,p_direction text,p_amount numeric,
 p_matched_record_type text default null,p_matched_record_id uuid default null,p_notes text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();v_rec public.supplier_reconciliations%rowtype;
 v_supplier uuid;v_currency char(3);v_expected numeric(14,2);v_expected_direction text;
 v_line_id uuid;v_status text:='unmatched';v_variance numeric(14,2):=0;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501'; end if;
 select * into v_rec from public.supplier_reconciliations where id=p_reconciliation_id for update;
 if not found then raise exception 'Reconciliation not found' using errcode='P0002'; end if;
 if v_rec.status<>'draft' then raise exception 'Only draft reconciliations accept statement lines' using errcode='55000'; end if;
 if p_statement_reference is null or length(btrim(p_statement_reference))<1 or length(p_statement_reference)>120 then raise exception 'Enter a valid statement reference' using errcode='22023'; end if;
 if p_document_type not in ('invoice','payment','credit_note','debit_note','goods_received','purchase_order','other') then raise exception 'Invalid statement document type' using errcode='22023'; end if;
 if p_transaction_date is null or p_transaction_date<v_rec.statement_period_start or p_transaction_date>v_rec.statement_period_end then raise exception 'Statement line date must fall within the statement period' using errcode='22023'; end if;
 if p_direction not in ('charge','credit') or p_amount is null or round(p_amount,2)<=0 or p_amount>999999999999.99 then raise exception 'Enter a positive statement line amount and direction' using errcode='22023'; end if;
 if p_notes is not null and length(btrim(p_notes))>500 then raise exception 'Line notes are too long' using errcode='22023'; end if;
 if (p_matched_record_type is null)<>(p_matched_record_id is null) then raise exception 'Choose both a matched record type and record' using errcode='22023'; end if;
 if p_matched_record_id is not null then
  if (p_matched_record_type='supplier_invoice' and p_document_type<>'invoice')
   or (p_matched_record_type='supplier_payment' and p_document_type<>'payment')
   or (p_matched_record_type='stock_receipt' and p_document_type<>'goods_received')
   or (p_matched_record_type='purchase_order' and p_document_type<>'purchase_order') then
   raise exception 'Statement document type does not match the selected internal record' using errcode='22023';
  end if;
  case p_matched_record_type
   when 'supplier_invoice' then
    select i.supplier_id,i.currency_code,i.total_amount,'charge' into v_supplier,v_currency,v_expected,v_expected_direction from public.supplier_invoices i where i.id=p_matched_record_id;
   when 'supplier_payment' then
    select i.supplier_id,p.currency_code,p.amount,case when p.transaction_type='payment' then 'credit' else 'charge' end into v_supplier,v_currency,v_expected,v_expected_direction
    from public.supplier_invoice_payments p join public.supplier_invoices i on i.id=p.supplier_invoice_id where p.id=p_matched_record_id;
   when 'supplier_adjustment' then
    select i.supplier_id,a.currency_code,a.amount,case when a.adjustment_type='credit_note' then 'credit' else 'charge' end into v_supplier,v_currency,v_expected,v_expected_direction
    from public.supplier_invoice_adjustments a join public.supplier_invoices i on i.id=a.supplier_invoice_id where a.id=p_matched_record_id;
    if not exists(select 1 from public.supplier_invoice_adjustments a where a.id=p_matched_record_id and a.adjustment_type=case when p_document_type='credit_note' then 'credit_note' else 'debit_note' end)
      or p_document_type not in ('credit_note','debit_note') then
      raise exception 'Statement adjustment type does not match the selected supplier note' using errcode='22023';
    end if;
   when 'stock_receipt' then
    select r.supplier_id,r.currency_code,r.total_cost,'charge' into v_supplier,v_currency,v_expected,v_expected_direction from public.stock_receipts r where r.id=p_matched_record_id;
   when 'purchase_order' then
    select po.supplier_id,po.currency_code,coalesce(sum(poi.line_total),0)::numeric(14,2),'charge'
    into v_supplier,v_currency,v_expected,v_expected_direction
    from public.purchase_orders po left join public.purchase_order_items poi on poi.purchase_order_id=po.id where po.id=p_matched_record_id group by po.id;
   else raise exception 'Unsupported matched record type' using errcode='22023';
  end case;
  if v_supplier is null then raise exception 'Matched document not found' using errcode='P0002'; end if;
  if v_supplier<>v_rec.supplier_id or v_currency<>v_rec.currency_code then raise exception 'Matched document belongs to another supplier or currency' using errcode='22023'; end if;
  v_variance:=round(p_amount,2)-round(v_expected,2);
  if p_direction<>v_expected_direction then raise exception 'Statement direction does not agree with the matched document type' using errcode='22023'; end if;
  v_status:=case when v_variance=0 then 'matched' when round(p_amount,2)<round(v_expected,2) then 'partially_matched' else 'variance' end;
 end if;
 insert into public.supplier_reconciliation_lines(reconciliation_id,statement_reference,document_type,transaction_date,direction,amount,matched_record_type,matched_record_id,match_status,variance_amount,notes,recorded_by)
 values(p_reconciliation_id,btrim(p_statement_reference),p_document_type,p_transaction_date,p_direction,round(p_amount,2),p_matched_record_type,p_matched_record_id,v_status,v_variance,nullif(btrim(p_notes),''),v_user)
 returning id into v_line_id;
 insert into public.supplier_reconciliation_events(reconciliation_id,event_type,actor_id,event_data)
 values(p_reconciliation_id,'line_added',v_user,jsonb_build_object('line_id',v_line_id,'match_status',v_status,'variance',v_variance));
 return v_line_id;
end;
$function$;

create or replace function public.submit_supplier_reconciliation(p_reconciliation_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_rec public.supplier_reconciliations%rowtype;v_unmatched integer;v_variance numeric(14,2);v_line_count integer;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501'; end if;
 select * into v_rec from public.supplier_reconciliations where id=p_reconciliation_id for update;
 if not found or v_rec.status<>'draft' then raise exception 'Only draft reconciliations can be submitted' using errcode='55000'; end if;
 select count(*),count(*) filter(where match_status<>'matched'),coalesce(sum(variance_amount),0)
 into v_line_count,v_unmatched,v_variance from public.supplier_reconciliation_lines where reconciliation_id=p_reconciliation_id;
 if v_line_count=0 then raise exception 'Add at least one supplier statement line before submission' using errcode='22023'; end if;
 update public.supplier_reconciliations set status='submitted',submitted_by=v_user,submitted_at=now()
 where id=p_reconciliation_id;
 insert into public.supplier_reconciliation_events(reconciliation_id,event_type,actor_id,event_data)
 values(p_reconciliation_id,'submitted',v_user,jsonb_build_object('unresolved_lines',v_unmatched,'line_variance_total',v_variance,'balance_variance',v_rec.balance_variance));
 perform public.log_audit_event('procurement.supplier_reconciliation_submitted','supplier_reconciliation',p_reconciliation_id,jsonb_build_object('unmatched_lines',v_unmatched,'balance_variance',v_rec.balance_variance));
end;
$function$;

create or replace function public.decide_supplier_reconciliation(p_reconciliation_id uuid,p_approve boolean,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid();v_rec public.supplier_reconciliations%rowtype;v_unresolved integer;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.approve') then raise exception 'Missing permission: suppliers.finance.approve' using errcode='42501'; end if;
 if p_approve is null then raise exception 'Choose approve or reject' using errcode='22023'; end if;
 select * into v_rec from public.supplier_reconciliations where id=p_reconciliation_id for update;
 if not found or v_rec.status<>'submitted' then raise exception 'Only submitted reconciliations can be decided' using errcode='55000'; end if;
 if v_rec.created_by=v_user or v_rec.submitted_by=v_user then raise exception 'A different authorised approver must review this reconciliation' using errcode='42501'; end if;
 if not p_approve and (p_reason is null or length(btrim(p_reason))<3 or length(p_reason)>1000) then raise exception 'A rejection reason is required' using errcode='22023'; end if;
 select count(*) into v_unresolved from public.supplier_reconciliation_lines
 where reconciliation_id=p_reconciliation_id and match_status<>'matched';
 if p_approve and (v_rec.balance_variance<>0 or v_unresolved>0)
   and (p_reason is null or length(btrim(p_reason))<3 or length(p_reason)>1000) then
  raise exception 'Document the reason for approving a reconciliation with unresolved differences' using errcode='22023';
 end if;
 update public.supplier_reconciliations set status=case when p_approve then 'approved' else 'rejected' end,
  rejection_reason=case when p_approve then null else btrim(p_reason) end,decided_by=v_user,decided_at=now()
 where id=p_reconciliation_id;
 insert into public.supplier_reconciliation_events(reconciliation_id,event_type,actor_id,event_data)
 values(p_reconciliation_id,case when p_approve then 'approved' else 'rejected' end,v_user,jsonb_build_object('reason',nullif(btrim(p_reason),''),'balance_variance',v_rec.balance_variance));
 perform public.log_audit_event(case when p_approve then 'procurement.supplier_reconciliation_approved' else 'procurement.supplier_reconciliation_rejected' end,'supplier_reconciliation',p_reconciliation_id,jsonb_build_object('reason',nullif(btrim(p_reason),''),'balance_variance',v_rec.balance_variance));
end;
$function$;

insert into public.permissions(key,description) values
 ('suppliers.finance.approve','Approve or reject submitted supplier statement reconciliations.')
on conflict(key) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key='suppliers.finance.approve'
on conflict do nothing;

revoke all on function public.create_supplier_reconciliation(uuid,text,date,date,date,numeric,text) from public,anon;
revoke all on function public.add_supplier_reconciliation_line(uuid,text,text,date,text,numeric,text,uuid,text) from public,anon;
revoke all on function public.submit_supplier_reconciliation(uuid) from public,anon;
revoke all on function public.decide_supplier_reconciliation(uuid,boolean,text) from public,anon;
grant execute on function public.create_supplier_reconciliation(uuid,text,date,date,date,numeric,text) to authenticated;
grant execute on function public.add_supplier_reconciliation_line(uuid,text,text,date,text,numeric,text,uuid,text) to authenticated;
grant execute on function public.submit_supplier_reconciliation(uuid) to authenticated;
grant execute on function public.decide_supplier_reconciliation(uuid,boolean,text) to authenticated;

comment on table public.supplier_reconciliations is 'Supplier statement to accounts-payable reconciliations with immutable statement evidence and maker-checker approval.';
comment on table public.supplier_reconciliation_lines is 'Immutable statement lines matched to internal invoices, payments, adjustments, GRNs or purchase orders.';

-- Append-only correction ledger for supplier payment reversals and invoice notes.
alter table public.supplier_invoice_payments
  drop constraint supplier_invoice_payments_transaction_type_check,
  add constraint supplier_invoice_payments_transaction_type_check
    check(transaction_type in ('payment','reversal'));

create table public.supplier_invoice_adjustments (
 id uuid primary key default gen_random_uuid(),
 supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete restrict,
 adjustment_type text not null check(adjustment_type in ('credit_note','debit_note')),
 adjustment_reference text not null check(length(btrim(adjustment_reference)) between 2 and 120),
 amount numeric(14,2) not null check(amount>0),
 currency_code char(3) not null check(currency_code ~ '^[A-Z]{3}$'),
 reason text not null check(length(btrim(reason)) between 3 and 1000),
 recorded_by uuid not null references auth.users(id) on delete restrict,
 recorded_at timestamptz not null default now()
);
create unique index supplier_invoice_adjustments_reference_ci_uidx
 on public.supplier_invoice_adjustments(supplier_invoice_id,lower(adjustment_reference));
create index supplier_invoice_adjustments_invoice_date_idx
 on public.supplier_invoice_adjustments(supplier_invoice_id,recorded_at desc);
alter table public.supplier_invoice_adjustments enable row level security;
create policy "supplier finance readers can read invoice adjustments"
 on public.supplier_invoice_adjustments for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.finance.read'));
grant select on public.supplier_invoice_adjustments to authenticated;

create trigger supplier_invoice_adjustments_append_only
 before update or delete on public.supplier_invoice_adjustments
 for each row execute function public.reject_supplier_finance_mutation();

create or replace function public.record_supplier_payment_reversal(
 p_original_payment_id uuid,
 p_provider text,
 p_provider_reference text,
 p_provider_checked boolean,
 p_reason text
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();
 v_invoice_id uuid;
 v_invoice public.supplier_invoices%rowtype;
 v_original public.supplier_invoice_payments%rowtype;
 v_reversal_id uuid;
 v_provider text:=nullif(btrim(p_provider),'');
 v_reference text:=nullif(btrim(p_provider_reference),'');
 v_reason text:=nullif(btrim(p_reason),'');
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then
  raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501';
 end if;
 select supplier_invoice_id into v_invoice_id from public.supplier_invoice_payments where id=p_original_payment_id;
 if not found then raise exception 'Original supplier payment not found' using errcode='P0002'; end if;
 select * into v_invoice from public.supplier_invoices where id=v_invoice_id for update;
 select * into v_original from public.supplier_invoice_payments where id=p_original_payment_id for update;
 if v_original.transaction_type<>'payment' then raise exception 'Only an original payment can be reversed' using errcode='22023'; end if;
 if exists(select 1 from public.supplier_invoice_payments where original_payment_id=p_original_payment_id and transaction_type='reversal') then
  raise exception 'This supplier payment has already been reversed' using errcode='23505';
 end if;
 if v_provider is null or length(v_provider)>80 or v_reference is null or length(v_reference)>120 then
  raise exception 'A valid reversal provider and reference are required' using errcode='22023';
 end if;
 if p_provider_checked is distinct from true then raise exception 'Verify the reversal reference before recording the reversal' using errcode='22023'; end if;
 if v_reason is null or length(v_reason)>1000 then raise exception 'A reversal reason is required' using errcode='22023'; end if;
 insert into public.supplier_invoice_payments(
  supplier_invoice_id,transaction_type,original_payment_id,amount,currency_code,
  payment_method,provider,provider_reference,provider_checked,notes,recorded_by
 ) values (
  v_invoice.id,'reversal',v_original.id,v_original.amount,v_original.currency_code,
  v_original.payment_method,v_provider,v_reference,true,v_reason,v_user
 ) returning id into v_reversal_id;
 perform public.log_audit_event('procurement.supplier_invoice_payment_reversed','supplier_invoice',v_invoice.id,
  jsonb_build_object('reversal_id',v_reversal_id,'original_payment_id',v_original.id,'amount',v_original.amount,'reason',v_reason));
 return v_reversal_id;
end;
$function$;

create or replace function public.record_supplier_invoice_adjustment(
 p_supplier_invoice_id uuid,
 p_adjustment_type text,
 p_adjustment_reference text,
 p_amount numeric,
 p_reason text
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();
 v_invoice public.supplier_invoices%rowtype;
 v_adjusted_total numeric(14,2);
 v_adjustment_id uuid;
 v_reference text:=nullif(btrim(p_adjustment_reference),'');
 v_reason text:=nullif(btrim(p_reason),'');
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.finance.manage') then
  raise exception 'Missing permission: suppliers.finance.manage' using errcode='42501';
 end if;
 select * into v_invoice from public.supplier_invoices where id=p_supplier_invoice_id for update;
 if not found then raise exception 'Supplier invoice not found' using errcode='P0002'; end if;
 if p_adjustment_type not in ('credit_note','debit_note') then raise exception 'Invalid adjustment type' using errcode='22023'; end if;
 if v_reference is null or length(v_reference)>120 then raise exception 'Enter a valid credit or debit note reference' using errcode='22023'; end if;
 if p_amount is null or round(p_amount,2)<=0 or p_amount>999999999999.99 then raise exception 'Adjustment amount must be positive and within the supported limit' using errcode='22023'; end if;
 if v_reason is null or length(v_reason)>1000 then raise exception 'An adjustment reason is required' using errcode='22023'; end if;
 select v_invoice.total_amount
  + coalesce(sum(case when adjustment_type='debit_note' then amount else -amount end),0)
 into v_adjusted_total
 from public.supplier_invoice_adjustments where supplier_invoice_id=v_invoice.id;
 if p_adjustment_type='credit_note' and round(p_amount,2)>v_adjusted_total then
  raise exception 'Credit note exceeds the remaining adjusted invoice value' using errcode='22023';
 end if;
 if p_adjustment_type='debit_note' and v_adjusted_total+round(p_amount,2)>999999999999.99 then
  raise exception 'Debit note exceeds the supported adjusted invoice value' using errcode='22023';
 end if;
 insert into public.supplier_invoice_adjustments(
  supplier_invoice_id,adjustment_type,adjustment_reference,amount,currency_code,reason,recorded_by
 ) values (
  v_invoice.id,p_adjustment_type,v_reference,round(p_amount,2),v_invoice.currency_code,v_reason,v_user
 ) returning id into v_adjustment_id;
 perform public.log_audit_event('procurement.supplier_invoice_adjustment_recorded','supplier_invoice',v_invoice.id,
  jsonb_build_object('adjustment_id',v_adjustment_id,'adjustment_type',p_adjustment_type,'reference',v_reference,'amount',round(p_amount,2),'reason',v_reason));
 return v_adjustment_id;
end;
$function$;

create or replace view public.supplier_invoice_balances with (security_invoker=true) as
select i.id,i.invoice_number,i.supplier_id,i.supplier_name_snapshot,i.supplier_invoice_reference,
 i.currency_code,i.invoice_date,i.due_date,i.total_amount,i.notes,i.created_by,i.created_at,
 coalesce(p.amount_paid,0)::numeric(14,2) as amount_paid,
 (i.total_amount+coalesce(a.debit_total,0)-coalesce(a.credit_total,0)-coalesce(p.amount_paid,0))::numeric(14,2) as balance_due,
 case
  when i.total_amount+coalesce(a.debit_total,0)-coalesce(a.credit_total,0)-coalesce(p.amount_paid,0)=0 then 'paid'
  when i.total_amount+coalesce(a.debit_total,0)-coalesce(a.credit_total,0)-coalesce(p.amount_paid,0)<0 then 'credit_balance'
  when i.due_date is not null and i.due_date<(now() at time zone 'Africa/Blantyre')::date then 'overdue'
  when coalesce(p.amount_paid,0)>0 then 'partially_paid'
  else 'unpaid' end as payment_status,
 coalesce(a.credit_total,0)::numeric(14,2) as credit_total,
 coalesce(a.debit_total,0)::numeric(14,2) as debit_total,
 (i.total_amount+coalesce(a.debit_total,0)-coalesce(a.credit_total,0))::numeric(14,2) as adjusted_total
from public.supplier_invoices i
left join lateral (
 select sum(case when adjustment_type='credit_note' then amount else 0 end) as credit_total,
        sum(case when adjustment_type='debit_note' then amount else 0 end) as debit_total
 from public.supplier_invoice_adjustments where supplier_invoice_id=i.id
) a on true
left join lateral (
 select sum(case when transaction_type='payment' then amount else -amount end) as amount_paid
 from public.supplier_invoice_payments where supplier_invoice_id=i.id
) p on true;

revoke all on function public.record_supplier_payment_reversal(uuid,text,text,boolean,text) from public,anon;
revoke all on function public.record_supplier_invoice_adjustment(uuid,text,text,numeric,text) from public,anon;
grant execute on function public.record_supplier_payment_reversal(uuid,text,text,boolean,text) to authenticated;
grant execute on function public.record_supplier_invoice_adjustment(uuid,text,text,numeric,text) to authenticated;

comment on table public.supplier_invoice_adjustments is 'Append-only supplier credit and debit note ledger; all adjustments retain their source reference and reason.';

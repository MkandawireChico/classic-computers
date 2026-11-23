-- Keep the payment-status projection consistent with the ledger guard.
-- A refund that leaves a positive net received amount is partially_refunded,
-- not partial. The latter means a partial payment with no refund recorded.

create or replace function public.apply_order_payment_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_total numeric(12,2);
  v_paid numeric(12,2);
  v_refunded numeric(12,2);
  v_net numeric(12,2);
begin
  select o.total into v_order_total
    from public.orders o
    where o.id = new.order_id;

  select
    coalesce(sum(t.amount) filter (where t.transaction_type = 'payment'), 0),
    coalesce(sum(t.amount) filter (where t.transaction_type = 'refund'), 0)
    into v_paid, v_refunded
    from public.order_payment_transactions t
    where t.order_id = new.order_id;

  v_net := v_paid - v_refunded;

  update public.orders
    set payment_status = case
      when v_refunded > 0 and v_net > 0 then 'partially_refunded'::public.payment_status_enum
      when v_net >= v_order_total then 'paid'::public.payment_status_enum
      when v_net > 0 then 'partial'::public.payment_status_enum
      when v_refunded > 0 then 'refunded'::public.payment_status_enum
      else 'unpaid'::public.payment_status_enum
    end
    where id = new.order_id;

  perform public.log_audit_event(
    case when new.transaction_type = 'payment' then 'order.payment_recorded' else 'order.refund_recorded' end,
    'order',
    new.order_id,
    jsonb_build_object(
      'transaction_id', new.id,
      'transaction_type', new.transaction_type,
      'provider', new.provider,
      'amount', new.amount,
      'currency', new.currency,
      'provider_reference', new.provider_reference
    )
  );

  return new;
end;
$$;

revoke all on function public.apply_order_payment_transaction() from public, anon, authenticated;

comment on function public.apply_order_payment_transaction() is
  'Projects verified payment and refund transactions into the order payment status, including partially_refunded.';

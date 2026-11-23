-- Recheck the payment ledger while the order row is locked by the
-- status update. This closes the race between a payment insert and cancellation.

create or replace function public.guard_order_cancellation_payment_position()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transaction_count bigint;
  v_net_received numeric(12,2);
begin
  if new.order_status::text <> 'cancelled'
     or old.order_status::text = 'cancelled' then
    return new;
  end if;

  select
    count(*),
    coalesce(
      sum(case
        when t.transaction_type = 'refund' then -t.amount
        else t.amount
      end),
      0
    )
    into v_transaction_count, v_net_received
    from public.order_payment_transactions t
    where t.order_id = new.id;

  if v_transaction_count = 0
     and old.payment_status::text <> 'unpaid' then
    raise exception 'Order payment position requires reconciliation before cancellation';
  end if;

  if v_net_received > 0 then
    raise exception 'Order has verified funds remaining. Record the required refund before cancellation';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_order_cancellation_payment_position_trigger
  on public.orders;

create trigger guard_order_cancellation_payment_position_trigger
  before update of order_status on public.orders
  for each row
  execute function public.guard_order_cancellation_payment_position();

revoke all on function public.guard_order_cancellation_payment_position()
  from public, anon, authenticated;

comment on function public.guard_order_cancellation_payment_position() is
  'Prevents cancellation with unreconciled legacy payments or positive verified net funds; checks under the order row lock to serialize against payment inserts.';

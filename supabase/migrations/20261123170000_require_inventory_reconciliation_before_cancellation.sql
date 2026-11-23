-- Do not cancel historical or damaged orders until their checkout stock
-- deductions can be reconciled against order_items. The cancellation restore
-- trigger uses the immutable sale ledger, so silently proceeding without a
-- complete match would leave stock incorrect.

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

  -- Every order line must still map to an inventory record. Without this,
  -- the cancellation trigger would have nowhere to return the stock.
  if exists (
    select 1
    from public.order_items oi
    left join public.inventory i
      on i.product_id = oi.product_id
     and i.variant_id is not distinct from oi.variant_id
    where oi.order_id = new.id
      and i.id is null
  ) then
    raise exception 'Order inventory requires reconciliation before cancellation';
  end if;

  -- Verify exact per-inventory quantities. Checkout writes one negative sale
  -- movement per order line. Aggregate by inventory item to support multiple
  -- lines for the same product/configuration.
  if exists (
    with expected as (
      select i.id as inventory_id, sum(oi.quantity)::bigint as quantity
      from public.order_items oi
      join public.inventory i
        on i.product_id = oi.product_id
       and i.variant_id is not distinct from oi.variant_id
      where oi.order_id = new.id
      group by i.id
    ),
    recorded as (
      select m.inventory_id, (-sum(m.quantity_delta))::bigint as quantity
      from public.inventory_movements m
      where m.reference_type = 'order'
        and m.reference_id = new.id
        and m.movement_type = 'sale'::public.movement_type_enum
      group by m.inventory_id
    )
    select 1
    from expected e
    full outer join recorded r using (inventory_id)
    where coalesce(e.quantity, 0) <> coalesce(r.quantity, 0)
  ) then
    raise exception 'Order inventory requires reconciliation before cancellation';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_order_cancellation_payment_position()
  from public, anon, authenticated;

comment on function public.guard_order_cancellation_payment_position() is
  'Blocks cancellation when payment records or checkout stock movements require reconciliation; checks while the order row is locked.';

-- Restore stock atomically when an order is cancelled.
-- Checkout records each stock decrement as a sale movement linked to the order.
-- Reverse those exact ledger movements rather than re-deriving quantities from
-- current product or variant records.

create unique index if not exists inventory_order_cancellation_return_uidx
  on public.inventory_movements (inventory_id, reference_id)
  where movement_type = 'return'::public.movement_type_enum
    and reference_type = 'order_cancellation'
    and reference_id is not null;

create or replace function public.restore_order_inventory_on_cancellation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sale record;
  v_updated_rows integer;
begin
  if new.order_status::text <> 'cancelled'
     or old.order_status::text = 'cancelled' then
    return new;
  end if;

  for v_sale in
    select
      m.inventory_id,
      (-sum(m.quantity_delta))::integer as quantity_to_restore
    from public.inventory_movements m
    where m.reference_type = 'order'
      and m.reference_id = new.id
      and m.movement_type = 'sale'::public.movement_type_enum
    group by m.inventory_id
    having sum(m.quantity_delta) < 0
  loop
    if exists (
      select 1
      from public.inventory_movements existing
      where existing.inventory_id = v_sale.inventory_id
        and existing.reference_type = 'order_cancellation'
        and existing.reference_id = new.id
        and existing.movement_type = 'return'::public.movement_type_enum
    ) then
      continue;
    end if;

    update public.inventory
      set quantity_on_hand = quantity_on_hand + v_sale.quantity_to_restore
      where id = v_sale.inventory_id;

    get diagnostics v_updated_rows = row_count;

    if v_updated_rows <> 1 then
      raise exception 'Cannot restore stock for order %: inventory item % is missing',
        new.id, v_sale.inventory_id;
    end if;

    insert into public.inventory_movements (
      inventory_id,
      movement_type,
      quantity_delta,
      reference_type,
      reference_id,
      note,
      created_by
    )
    values (
      v_sale.inventory_id,
      'return'::public.movement_type_enum,
      v_sale.quantity_to_restore,
      'order_cancellation',
      new.id,
      'Stock restored after cancellation of order ' || new.order_number,
      auth.uid()
    );
  end loop;

  return new;
end;
$$;

drop trigger if exists restore_order_inventory_on_cancellation_trigger
  on public.orders;

create trigger restore_order_inventory_on_cancellation_trigger
  after update of order_status on public.orders
  for each row
  when (old.order_status is distinct from new.order_status and new.order_status = 'cancelled')
  execute function public.restore_order_inventory_on_cancellation();

revoke all on function public.restore_order_inventory_on_cancellation()
  from public, anon, authenticated;

comment on function public.restore_order_inventory_on_cancellation() is
  'Restores the exact stock decremented by checkout when an order is cancelled, recording one idempotent return movement per order and inventory item.';

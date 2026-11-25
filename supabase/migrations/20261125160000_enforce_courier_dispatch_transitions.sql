create or replace function public.validate_order_courier_dispatch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_allowed boolean := false;
begin
  if (select auth.uid()) is null
    or not public.has_permission((select auth.uid()), 'orders.write') then
    raise exception 'You do not have permission to update courier dispatch';
  end if;

  select * into v_order from public.orders where id = new.order_id for update;
  if not found then raise exception 'Order not found'; end if;

  if v_order.fulfillment_type <> 'delivery'
    or coalesce(v_order.delivery_snapshot->'courier'->>'provider', '') = '' then
    raise exception 'Courier dispatch is only available for courier delivery orders';
  end if;

  if tg_op = 'UPDATE' and old.dispatch_status is distinct from new.dispatch_status then
    v_allowed := case old.dispatch_status
      when 'ready_for_dispatch' then new.dispatch_status in ('handed_to_courier','exception')
      when 'handed_to_courier' then new.dispatch_status in ('in_transit','delivered','exception')
      when 'in_transit' then new.dispatch_status in ('delivered','exception')
      when 'exception' then new.dispatch_status in ('handed_to_courier','in_transit')
      else false
    end;
    if not v_allowed then
      raise exception 'Invalid courier dispatch status transition from % to %', old.dispatch_status, new.dispatch_status;
    end if;
  elsif tg_op = 'INSERT' and new.dispatch_status <> 'ready_for_dispatch' then
    raise exception 'Courier dispatch must start as ready_for_dispatch';
  end if;

  new.tracking_reference := nullif(trim(coalesce(new.tracking_reference, '')), '');
  new.customer_update := nullif(trim(coalesce(new.customer_update, '')), '');
  new.updated_by := (select auth.uid());
  new.updated_at := now();
  if new.dispatch_status in ('handed_to_courier','in_transit','delivered') and new.dispatched_at is null then
    new.dispatched_at := now();
  end if;
  if new.dispatch_status = 'delivered' and new.delivered_at is null then
    new.delivered_at := now();
  elsif new.dispatch_status <> 'delivered' then
    new.delivered_at := null;
  end if;
  return new;
end;
$$;

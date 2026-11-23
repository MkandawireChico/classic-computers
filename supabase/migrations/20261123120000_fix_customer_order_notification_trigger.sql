-- Safely handle INSERT and UPDATE events without reading an unassigned OLD row.
-- The existing trigger from 0042 continues to call this function.
create or replace function public.notify_customer_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.customer_id is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    insert into public.notifications (
      recipient_user_id,
      type,
      title,
      body,
      related_entity_type,
      related_entity_id
    )
    values (
      new.customer_id,
      'order.status_changed',
      'Order ' || new.order_number || ': ' || replace(new.order_status::text, '_', ' '),
      'Your order status has been updated.',
      'order',
      new.id
    );
  elsif tg_op = 'UPDATE' and old.order_status is distinct from new.order_status then
    insert into public.notifications (
      recipient_user_id,
      type,
      title,
      body,
      related_entity_type,
      related_entity_id
    )
    values (
      new.customer_id,
      'order.status_changed',
      'Order ' || new.order_number || ': ' || replace(new.order_status::text, '_', ' '),
      'Your order status has been updated.',
      'order',
      new.id
    );
  end if;

  return new;
end;
$$;

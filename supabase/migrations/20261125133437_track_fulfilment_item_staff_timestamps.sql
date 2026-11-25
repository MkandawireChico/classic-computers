-- Preserve separate staff attribution and timestamps for picking and inspection.
alter table public.order_fulfilment_item_checks
  add column picked_by uuid references auth.users(id) on delete set null,
  add column picked_at timestamptz,
  add column inspected_by uuid references auth.users(id) on delete set null,
  add column inspected_at timestamptz;

create or replace function public.save_order_fulfilment_item_check(
  p_order_item_id uuid,
  p_picked boolean,
  p_inspected boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_task_status text;
  v_actor uuid := auth.uid();
begin
  if v_actor is null or not public.has_permission(v_actor, 'orders.write') then
    raise exception 'Permission denied';
  end if;
  if p_inspected and not p_picked then
    raise exception 'An item must be picked before inspection';
  end if;

  select oi.order_id into v_order_id
  from public.order_items oi
  where oi.id = p_order_item_id;
  if v_order_id is null then raise exception 'Order item not found'; end if;

  insert into public.order_fulfilment_tasks(order_id)
  values (v_order_id) on conflict (order_id) do nothing;

  select status into v_task_status
  from public.order_fulfilment_tasks
  where order_id = v_order_id for update;
  if v_task_status = 'packed' then raise exception 'Packed orders are locked'; end if;

  insert into public.order_fulfilment_item_checks(
    order_item_id, order_id, picked, inspected, updated_by, updated_at,
    picked_by, picked_at, inspected_by, inspected_at
  )
  values (
    p_order_item_id, v_order_id, p_picked, p_inspected, v_actor, now(),
    case when p_picked then v_actor else null end,
    case when p_picked then now() else null end,
    case when p_inspected then v_actor else null end,
    case when p_inspected then now() else null end
  )
  on conflict (order_item_id) do update
    set picked = excluded.picked,
        inspected = excluded.inspected,
        updated_by = v_actor,
        updated_at = now(),
        picked_by = case
          when not excluded.picked then null
          when not public.order_fulfilment_item_checks.picked then v_actor
          else public.order_fulfilment_item_checks.picked_by
        end,
        picked_at = case
          when not excluded.picked then null
          when not public.order_fulfilment_item_checks.picked then now()
          else public.order_fulfilment_item_checks.picked_at
        end,
        inspected_by = case
          when not excluded.inspected then null
          when not public.order_fulfilment_item_checks.inspected then v_actor
          else public.order_fulfilment_item_checks.inspected_by
        end,
        inspected_at = case
          when not excluded.inspected then null
          when not public.order_fulfilment_item_checks.inspected then now()
          else public.order_fulfilment_item_checks.inspected_at
        end;

  update public.order_fulfilment_tasks
  set status = case when exists (
        select 1 from public.order_fulfilment_item_checks c
        where c.order_id = v_order_id and c.picked
      ) then 'picking' else 'pending' end,
      picked_by = case when exists (
        select 1 from public.order_fulfilment_item_checks c
        where c.order_id = v_order_id and c.picked
      ) then coalesce(picked_by, v_actor) else null end,
      picked_at = case when exists (
        select 1 from public.order_fulfilment_item_checks c
        where c.order_id = v_order_id and c.picked
      ) then coalesce(picked_at, now()) else null end,
      updated_at = now()
  where order_id = v_order_id;
end;
$$;

revoke all on function public.save_order_fulfilment_item_check(uuid, boolean, boolean) from public, anon;
grant execute on function public.save_order_fulfilment_item_check(uuid, boolean, boolean) to authenticated;

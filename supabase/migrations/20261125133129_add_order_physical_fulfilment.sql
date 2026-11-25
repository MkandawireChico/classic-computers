-- Physical picking, inspection and packing are tracked separately from checkout stock deduction.
create table public.order_fulfilment_tasks (
  order_id uuid primary key references public.orders(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','picking','packed')),
  picked_by uuid references auth.users(id) on delete set null,
  picked_at timestamptz,
  packed_by uuid references auth.users(id) on delete set null,
  packed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint order_fulfilment_packed_fields_check check (
    (status <> 'packed' and packed_by is null and packed_at is null)
    or (status = 'packed' and packed_by is not null and packed_at is not null)
  )
);

create table public.order_fulfilment_item_checks (
  order_item_id uuid primary key references public.order_items(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  picked boolean not null default false,
  inspected boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint order_fulfilment_inspected_requires_picked check (not inspected or picked)
);

create index order_fulfilment_item_checks_order_idx
  on public.order_fulfilment_item_checks(order_id);

alter table public.order_fulfilment_tasks enable row level security;
alter table public.order_fulfilment_item_checks enable row level security;

create policy "orders.read can read fulfilment tasks"
  on public.order_fulfilment_tasks for select to authenticated
  using (public.has_permission((select auth.uid()), 'orders.read'));

create policy "orders.read can read fulfilment item checks"
  on public.order_fulfilment_item_checks for select to authenticated
  using (public.has_permission((select auth.uid()), 'orders.read'));

revoke all on public.order_fulfilment_tasks from anon, authenticated;
revoke all on public.order_fulfilment_item_checks from anon, authenticated;
grant select on public.order_fulfilment_tasks to authenticated;
grant select on public.order_fulfilment_item_checks to authenticated;
grant all on public.order_fulfilment_tasks to service_role;
grant all on public.order_fulfilment_item_checks to service_role;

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

  insert into public.order_fulfilment_item_checks(order_item_id, order_id, picked, inspected, updated_by, updated_at)
  values (p_order_item_id, v_order_id, p_picked, p_inspected, v_actor, now())
  on conflict (order_item_id) do update
    set picked = excluded.picked,
        inspected = excluded.inspected,
        updated_by = excluded.updated_by,
        updated_at = now();

  update public.order_fulfilment_tasks
  set status = case when exists (
        select 1 from public.order_fulfilment_item_checks c
        where c.order_id = v_order_id and c.picked
      ) then 'picking' else 'pending' end,
      picked_by = case when exists (
        select 1 from public.order_fulfilment_item_checks c
        where c.order_id = v_order_id and c.picked
      ) then v_actor else null end,
      picked_at = case when exists (
        select 1 from public.order_fulfilment_item_checks c
        where c.order_id = v_order_id and c.picked
      ) then coalesce(picked_at, now()) else null end,
      updated_at = now()
  where order_id = v_order_id;
end;
$$;

create or replace function public.complete_order_packing(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_expected integer;
  v_checked integer;
begin
  if v_actor is null or not public.has_permission(v_actor, 'orders.write') then
    raise exception 'Permission denied';
  end if;

  perform 1 from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;

  insert into public.order_fulfilment_tasks(order_id)
  values (p_order_id) on conflict (order_id) do nothing;

  perform 1 from public.order_fulfilment_tasks where order_id = p_order_id for update;
  if exists (select 1 from public.order_fulfilment_tasks where order_id = p_order_id and status = 'packed') then
    raise exception 'Order is already packed';
  end if;

  select count(*) into v_expected from public.order_items where order_id = p_order_id;
  select count(*) into v_checked
  from public.order_items oi
  join public.order_fulfilment_item_checks c on c.order_item_id = oi.id
  where oi.order_id = p_order_id and c.picked and c.inspected;

  if v_expected = 0 or v_checked <> v_expected then
    raise exception 'Pick and inspect every order line before packing';
  end if;

  update public.order_fulfilment_tasks
  set status = 'packed',
      picked_by = coalesce(picked_by, v_actor),
      picked_at = coalesce(picked_at, now()),
      packed_by = v_actor,
      packed_at = now(),
      updated_at = now()
  where order_id = p_order_id;
end;
$$;

revoke all on function public.save_order_fulfilment_item_check(uuid, boolean, boolean) from public, anon;
revoke all on function public.complete_order_packing(uuid) from public, anon;
grant execute on function public.save_order_fulfilment_item_check(uuid, boolean, boolean) to authenticated;
grant execute on function public.complete_order_packing(uuid) to authenticated;

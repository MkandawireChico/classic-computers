create table public.order_courier_dispatches (
  order_id uuid primary key references public.orders(id) on delete cascade,
  dispatch_status text not null default 'ready_for_dispatch'
    check (dispatch_status in ('ready_for_dispatch','handed_to_courier','in_transit','delivered','exception')),
  tracking_reference text check (tracking_reference is null or char_length(tracking_reference) <= 120),
  customer_update text check (customer_update is null or char_length(customer_update) <= 500),
  dispatched_at timestamptz,
  delivered_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index order_courier_dispatches_status_idx
  on public.order_courier_dispatches(dispatch_status, updated_at desc);

alter table public.order_courier_dispatches enable row level security;

create policy "customers can read own courier dispatch"
  on public.order_courier_dispatches for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and o.customer_id = (select auth.uid())
  ));

create policy "orders.read can read courier dispatch"
  on public.order_courier_dispatches for select to authenticated
  using (public.has_permission((select auth.uid()), 'orders.read'));

create policy "orders.write can insert courier dispatch"
  on public.order_courier_dispatches for insert to authenticated
  with check (public.has_permission((select auth.uid()), 'orders.write'));

create policy "orders.write can update courier dispatch"
  on public.order_courier_dispatches for update to authenticated
  using (public.has_permission((select auth.uid()), 'orders.write'))
  with check (public.has_permission((select auth.uid()), 'orders.write'));

revoke all on public.order_courier_dispatches from anon, authenticated;
grant select, insert, update on public.order_courier_dispatches to authenticated;

create or replace function public.validate_order_courier_dispatch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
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

  if tg_op = 'UPDATE' and old.dispatch_status = 'delivered'
    and new.dispatch_status <> 'delivered' then
    raise exception 'A delivered courier dispatch cannot be reopened';
  end if;

  new.tracking_reference := nullif(trim(coalesce(new.tracking_reference, '')), '');
  new.customer_update := nullif(trim(coalesce(new.customer_update, '')), '');
  new.updated_by := (select auth.uid());
  new.updated_at := now();

  if new.dispatch_status in ('handed_to_courier','in_transit','delivered')
    and new.dispatched_at is null then new.dispatched_at := now(); end if;
  if new.dispatch_status = 'delivered' and new.delivered_at is null then
    new.delivered_at := now();
  elsif new.dispatch_status <> 'delivered' then new.delivered_at := null;
  end if;
  return new;
end;
$$;

create trigger validate_order_courier_dispatch_trigger
  before insert or update on public.order_courier_dispatches
  for each row execute function public.validate_order_courier_dispatch();

revoke all on function public.validate_order_courier_dispatch() from public, anon, authenticated;

comment on table public.order_courier_dispatches is
  'Staff-managed courier handoff and customer-visible dispatch updates. Kept separate from immutable order delivery snapshot and payment records.';

-- Per-user notification state and preferences for shared role notifications.
create table public.notification_user_states (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(notification_id,user_id),
  check ((is_read and read_at is not null) or (not is_read and read_at is null))
);
create index notification_user_states_user_unread_idx
  on public.notification_user_states(user_id,is_read,updated_at desc);
alter table public.notification_user_states enable row level security;
create policy "Users read their own notification states" on public.notification_user_states
  for select to authenticated using ((select auth.uid())=user_id);
create policy "Users create their own notification states" on public.notification_user_states
  for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Users update their own notification states" on public.notification_user_states
  for update to authenticated using ((select auth.uid())=user_id)
  with check ((select auth.uid())=user_id);
grant select,insert,update on public.notification_user_states to authenticated;

create table public.notification_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check(category in ('procurement_approvals','procurement_budget','supplier_deliveries','supplier_contracts','supplier_compliance','customer_orders','system')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key(user_id,category)
);
alter table public.notification_preferences enable row level security;
create policy "Users read their own notification preferences" on public.notification_preferences
  for select to authenticated using ((select auth.uid())=user_id);
create policy "Users create their own notification preferences" on public.notification_preferences
  for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Users update their own notification preferences" on public.notification_preferences
  for update to authenticated using ((select auth.uid())=user_id)
  with check ((select auth.uid())=user_id);
grant select,insert,update on public.notification_preferences to authenticated;

create or replace function public.set_notification_preference(p_category text,p_enabled boolean)
returns void language plpgsql security invoker set search_path=''
as $function$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode='42501'; end if;
  if p_category not in ('procurement_approvals','procurement_budget','supplier_deliveries','supplier_contracts','supplier_compliance','customer_orders','system') then
    raise exception 'Invalid notification category' using errcode='22023';
  end if;
  insert into public.notification_preferences(user_id,category,enabled,updated_at)
  values(auth.uid(),p_category,p_enabled,now())
  on conflict(user_id,category) do update set enabled=excluded.enabled,updated_at=now();
end;
$function$;
revoke all on function public.set_notification_preference(text,boolean) from public,anon;
grant execute on function public.set_notification_preference(text,boolean) to authenticated;

create or replace function public.mark_role_notification_read(p_notification_id uuid)
returns void language plpgsql security invoker set search_path=''
as $function$
declare v_role_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode='42501'; end if;
  select n.recipient_role_id into v_role_id
  from public.notifications n
  where n.id=p_notification_id
    and n.recipient_role_id in (select ur.role_id from public.user_roles ur where ur.user_id=auth.uid());
  if v_role_id is null then raise exception 'Notification not found or not available to this user' using errcode='P0002'; end if;
  insert into public.notification_user_states(notification_id,user_id,is_read,read_at,updated_at)
  values(p_notification_id,auth.uid(),true,now(),now())
  on conflict(notification_id,user_id) do update set is_read=true,read_at=now(),updated_at=now();
end;
$function$;
revoke all on function public.mark_role_notification_read(uuid) from public,anon;
grant execute on function public.mark_role_notification_read(uuid) to authenticated;

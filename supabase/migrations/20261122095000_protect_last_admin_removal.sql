-- Enforce the last-administrator invariant for every DELETE path, not only
-- the admin UI. A transaction-scoped advisory lock serializes concurrent
-- removals of different administrator assignments.

create or replace function public.guard_last_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role_name text;
  v_admin_count bigint;
begin
  select r.name
    into v_role_name
    from public.roles as r
   where r.id = old.role_id;

  if v_role_name is distinct from 'admin' then
    return old;
  end if;

  -- Every admin-role DELETE obtains this same transaction lock before
  -- counting, so concurrent removals cannot both observe the same last two.
  perform pg_catalog.pg_advisory_xact_lock(8142026, 1);

  if auth.uid() is not null and auth.uid() = old.user_id then
    raise exception 'Cannot remove your own administrator role. Ask another administrator to make this change';
  end if;

  select count(*)
    into v_admin_count
    from public.user_roles as ur
    join public.roles as r on r.id = ur.role_id
   where r.name = 'admin';

  if v_admin_count <= 1 then
    raise exception 'Cannot remove the last administrator. Assign another admin first';
  end if;

  return old;
end;
$function$;

drop trigger if exists guard_last_admin_removal_trigger on public.user_roles;
create trigger guard_last_admin_removal_trigger
before delete on public.user_roles
for each row execute function public.guard_last_admin_removal();

revoke all on function public.guard_last_admin_removal() from public;
revoke all on function public.guard_last_admin_removal() from anon;
revoke all on function public.guard_last_admin_removal() from authenticated;

create or replace function public.remove_user_role_atomic(
  p_user_id uuid,
  p_role_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not public.has_permission(auth.uid(), 'users.manage') then
    raise exception 'You do not have permission to manage staff roles';
  end if;

  if p_user_id is null or p_role_id is null then
    raise exception 'Choose a valid user and role';
  end if;

  delete from public.user_roles as ur
   where ur.user_id = p_user_id
     and ur.role_id = p_role_id;

  return found;
end;
$function$;

revoke all on function public.remove_user_role_atomic(uuid, uuid) from public;
revoke all on function public.remove_user_role_atomic(uuid, uuid) from anon;
revoke all on function public.remove_user_role_atomic(uuid, uuid) from authenticated;
grant execute on function public.remove_user_role_atomic(uuid, uuid) to authenticated;

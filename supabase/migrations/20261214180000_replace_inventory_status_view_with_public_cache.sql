-- Replace the SECURITY DEFINER inventory view with a minimal public cache.
-- The storefront needs status only. Internal stock quantities remain on
-- public.inventory, protected by its existing inventory.read RLS policy.

drop view public.storefront_inventory_status;

create table public.storefront_inventory_status (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  status public.inventory_status_enum not null,
  constraint storefront_inventory_status_product_variant_unique
    unique nulls not distinct (product_id, variant_id)
);

alter table public.storefront_inventory_status enable row level security;

revoke all on table public.storefront_inventory_status from public, anon, authenticated;
grant select on table public.storefront_inventory_status to anon, authenticated, service_role;

create policy "storefront availability is publicly readable"
on public.storefront_inventory_status
for select
to anon, authenticated
using (true);

-- This trigger-only function copies the non-sensitive stock status into the
-- public cache. Keep it outside the exposed public schema and revoke RPC use.
create or replace function private.sync_storefront_inventory_status_cache()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.storefront_inventory_status
    where product_id = old.product_id
      and variant_id is not distinct from old.variant_id;
    return old;
  end if;

  if tg_op = 'UPDATE'
     and (old.product_id is distinct from new.product_id
       or old.variant_id is distinct from new.variant_id) then
    delete from public.storefront_inventory_status
    where product_id = old.product_id
      and variant_id is not distinct from old.variant_id;
  end if;

  insert into public.storefront_inventory_status (product_id, variant_id, status)
  values (new.product_id, new.variant_id, new.status)
  on conflict (product_id, variant_id)
  do update set status = excluded.status;

  return new;
end;
$$;

revoke all on function private.sync_storefront_inventory_status_cache() from public, anon, authenticated;

drop trigger if exists sync_storefront_inventory_status_cache on public.inventory;
create trigger sync_storefront_inventory_status_cache
after insert or update or delete on public.inventory
for each row execute function private.sync_storefront_inventory_status_cache();

-- Seed the cache from current inventory records.
insert into public.storefront_inventory_status (product_id, variant_id, status)
select product_id, variant_id, status
from public.inventory
on conflict (product_id, variant_id)
do update set status = excluded.status;

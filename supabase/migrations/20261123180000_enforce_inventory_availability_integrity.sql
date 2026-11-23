-- Enforce one inventory row per product/configuration, including products
-- without variants. PostgreSQL UNIQUE(product_id, variant_id) permits
-- multiple NULL variant_id values, which makes checkout inventory lookups
-- ambiguous. Also ensure reserved units remain physically on hand.

do $$
begin
  if exists (
    select 1
    from public.inventory
    group by product_id, variant_id
    having count(*) > 1
  ) then
    raise exception 'Inventory contains duplicate product/configuration rows. Reconcile duplicates before applying this migration.';
  end if;

  if exists (
    select 1
    from public.inventory
    where quantity_reserved > quantity_on_hand
  ) then
    raise exception 'Inventory contains more reserved units than units on hand. Reconcile reservations before applying this migration.';
  end if;
end;
$$;

create unique index if not exists inventory_product_variant_unique_idx
  on public.inventory (product_id, variant_id)
  where variant_id is not null;

create unique index if not exists inventory_product_without_variant_unique_idx
  on public.inventory (product_id)
  where variant_id is null;

alter table public.inventory
  add constraint inventory_reserved_not_above_on_hand_check
  check (quantity_reserved <= quantity_on_hand) not valid;

alter table public.inventory
  validate constraint inventory_reserved_not_above_on_hand_check;

-- Storefront availability must reflect unreserved stock, not only physical
-- stock. The existing trigger already runs on every inventory update.
create or replace function public.sync_inventory_status()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_available_quantity integer;
begin
  if new.status in ('discontinued', 'coming_soon') then
    return new;
  end if;

  v_available_quantity := new.quantity_on_hand - new.quantity_reserved;

  if v_available_quantity <= 0 then
    new.status := 'out_of_stock';
  elsif v_available_quantity <= new.low_stock_threshold then
    new.status := 'low_stock';
  else
    new.status := 'in_stock';
  end if;

  return new;
end;
$function$;

-- Recalculate existing statuses using the newly enforced available-stock
-- definition. The trigger updates each row in the same transaction.
update public.inventory
set status = status;

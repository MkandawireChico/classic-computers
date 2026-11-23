-- Ensure every catalogue product and variant has its inventory row.
-- Initial physical stock is recorded through the movement ledger, never by
-- silently inserting a non-zero inventory quantity.
create or replace function public.create_product_inventory_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.inventory (product_id, quantity_on_hand)
  values (new.id, 0)
  on conflict (product_id) where variant_id is null do nothing;
  return new;
end;
$function$;

create or replace function public.create_variant_inventory_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.inventory (product_id, variant_id, quantity_on_hand)
  values (new.product_id, new.id, 0)
  on conflict (product_id, variant_id) where variant_id is not null do nothing;
  return new;
end;
$function$;

drop trigger if exists products_create_inventory_row on public.products;
create trigger products_create_inventory_row
after insert on public.products
for each row execute function public.create_product_inventory_row();

drop trigger if exists product_variants_create_inventory_row on public.product_variants;
create trigger product_variants_create_inventory_row
after insert on public.product_variants
for each row execute function public.create_variant_inventory_row();

revoke all on function public.create_product_inventory_row() from public, anon, authenticated;
revoke all on function public.create_variant_inventory_row() from public, anon, authenticated;

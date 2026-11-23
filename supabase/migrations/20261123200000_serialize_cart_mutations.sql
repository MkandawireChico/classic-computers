-- Serialize cart mutations against checkout and against each other.
-- The checkout RPC locks the parent cart row before reading cart_items; these
-- functions take the same lock before changing those rows.

do $$
begin
  if exists (
    select 1
    from public.cart_items
    group by cart_id, product_id, variant_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate cart item rows exist. Reconcile carts before applying this migration.';
  end if;
end;
$$;

create unique index if not exists cart_items_product_variant_unique_idx
  on public.cart_items (cart_id, product_id, variant_id)
  where variant_id is not null;

create unique index if not exists cart_items_product_without_variant_unique_idx
  on public.cart_items (cart_id, product_id)
  where variant_id is null;

create or replace function public.add_cart_item_quantity(
  p_cart_id uuid,
  p_product_id uuid,
  p_variant_id uuid,
  p_quantity integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cart public.carts%rowtype;
  v_inventory public.inventory%rowtype;
  v_existing public.cart_items%rowtype;
  v_available integer;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Cart quantity must be between 1 and 20';
  end if;

  select * into v_cart
  from public.carts
  where id = p_cart_id
  for update;

  if not found or v_cart.status::text <> 'active' then
    raise exception 'Cart is not available';
  end if;

  if auth.role() <> 'service_role'
     and v_cart.customer_id is distinct from auth.uid() then
    raise exception 'Not authorized for this cart';
  end if;

  if not exists (
    select 1 from public.products p
    where p.id = p_product_id and p.status::text = 'published'
  ) then
    raise exception 'This product is not currently available';
  end if;

  if p_variant_id is not null and not exists (
    select 1 from public.product_variants pv
    where pv.id = p_variant_id
      and pv.product_id = p_product_id
      and pv.status::text = 'active'
  ) then
    raise exception 'This configuration is not currently available';
  end if;

  select * into v_inventory
  from public.inventory i
  where i.product_id = p_product_id
    and i.variant_id is not distinct from p_variant_id
  for update;

  if not found then
    raise exception 'No inventory record exists for this item';
  end if;

  v_available := v_inventory.quantity_on_hand - v_inventory.quantity_reserved;
  if v_inventory.status::text in ('discontinued', 'coming_soon') or v_available <= 0 then
    raise exception 'This item is currently out of stock';
  end if;

  select * into v_existing
  from public.cart_items ci
  where ci.cart_id = p_cart_id
    and ci.product_id = p_product_id
    and ci.variant_id is not distinct from p_variant_id
  for update;

  if found then
    if v_existing.quantity + p_quantity > 20 then
      raise exception 'Maximum 20 of this item per cart';
    end if;
    if v_existing.quantity + p_quantity > v_available then
      raise exception 'Requested quantity exceeds available stock';
    end if;

    update public.cart_items
    set quantity = v_existing.quantity + p_quantity
    where id = v_existing.id;
  else
    if p_quantity > v_available then
      raise exception 'Requested quantity exceeds available stock';
    end if;

    insert into public.cart_items(cart_id, product_id, variant_id, quantity)
    values (p_cart_id, p_product_id, p_variant_id, p_quantity);
  end if;
end;
$function$;

create or replace function public.set_cart_item_quantity(
  p_cart_id uuid,
  p_cart_item_id uuid,
  p_quantity integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cart public.carts%rowtype;
  v_item public.cart_items%rowtype;
  v_inventory public.inventory%rowtype;
  v_available integer;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Cart quantity must be between 1 and 20';
  end if;

  select * into v_cart from public.carts where id = p_cart_id for update;
  if not found or v_cart.status::text <> 'active' then
    raise exception 'Cart is not available';
  end if;
  if auth.role() <> 'service_role'
     and v_cart.customer_id is distinct from auth.uid() then
    raise exception 'Not authorized for this cart';
  end if;

  select * into v_item
  from public.cart_items
  where id = p_cart_item_id and cart_id = p_cart_id
  for update;
  if not found then
    raise exception 'Item not found in your cart';
  end if;

  select * into v_inventory
  from public.inventory
  where product_id = v_item.product_id
    and variant_id is not distinct from v_item.variant_id
  for update;
  if not found then
    raise exception 'No inventory record exists for this item';
  end if;

  v_available := v_inventory.quantity_on_hand - v_inventory.quantity_reserved;
  if p_quantity > v_available then
    raise exception 'Requested quantity exceeds available stock';
  end if;

  update public.cart_items set quantity = p_quantity where id = p_cart_item_id;
end;
$function$;

create or replace function public.remove_cart_item(
  p_cart_id uuid,
  p_cart_item_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cart public.carts%rowtype;
begin
  select * into v_cart from public.carts where id = p_cart_id for update;
  if not found or v_cart.status::text <> 'active' then
    raise exception 'Cart is not available';
  end if;
  if auth.role() <> 'service_role'
     and v_cart.customer_id is distinct from auth.uid() then
    raise exception 'Not authorized for this cart';
  end if;

  delete from public.cart_items
  where id = p_cart_item_id and cart_id = p_cart_id;

  if not found then
    raise exception 'Item not found in your cart';
  end if;
end;
$function$;

create or replace function public.clear_cart_items(p_cart_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cart public.carts%rowtype;
begin
  select * into v_cart from public.carts where id = p_cart_id for update;
  if not found or v_cart.status::text <> 'active' then
    raise exception 'Cart is not available';
  end if;
  if auth.role() <> 'service_role'
     and v_cart.customer_id is distinct from auth.uid() then
    raise exception 'Not authorized for this cart';
  end if;

  delete from public.cart_items where cart_id = p_cart_id;
end;
$function$;

revoke all on function public.add_cart_item_quantity(uuid, uuid, uuid, integer) from public, anon;
revoke all on function public.set_cart_item_quantity(uuid, uuid, integer) from public, anon;
revoke all on function public.remove_cart_item(uuid, uuid) from public, anon;
grant execute on function public.add_cart_item_quantity(uuid, uuid, uuid, integer) to authenticated, service_role;
grant execute on function public.set_cart_item_quantity(uuid, uuid, integer) to authenticated, service_role;
grant execute on function public.remove_cart_item(uuid, uuid) to authenticated, service_role;

revoke all on function public.clear_cart_items(uuid) from public, anon;
grant execute on function public.clear_cart_items(uuid) to authenticated, service_role;

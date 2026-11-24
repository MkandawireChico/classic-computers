-- Keep cart quantity edits aligned with add-to-cart and checkout rules.
-- The parent-cart lock serializes this mutation with create_order().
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
  v_product_status text;
  v_variant_status text;
  v_inventory public.inventory%rowtype;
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

  select * into v_item
  from public.cart_items
  where id = p_cart_item_id and cart_id = p_cart_id
  for update;

  if not found then
    raise exception 'Item not found in your cart';
  end if;

  select p.status::text into v_product_status
  from public.products p
  where p.id = v_item.product_id;

  if v_product_status is distinct from 'published' then
    raise exception 'This product is no longer available';
  end if;

  if v_item.variant_id is not null then
    select pv.status::text into v_variant_status
    from public.product_variants pv
    where pv.id = v_item.variant_id
      and pv.product_id = v_item.product_id;

    if v_variant_status is distinct from 'active' then
      raise exception 'This configuration is no longer available';
    end if;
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

  if v_inventory.status::text in ('discontinued', 'coming_soon') or v_available <= 0 then
    raise exception 'This item is currently out of stock';
  end if;

  if p_quantity > v_available then
    raise exception 'Requested quantity exceeds available stock';
  end if;

  update public.cart_items
  set quantity = p_quantity
  where id = p_cart_item_id;
end;
$function$;

revoke all on function public.set_cart_item_quantity(uuid, uuid, integer) from public, anon;
grant execute on function public.set_cart_item_quantity(uuid, uuid, integer) to authenticated, service_role;

-- inventory.write is for receiving supplier deliveries, not repeatedly
-- posting arbitrary opening balances. Opening movements through the generic
-- RPC are reserved for the catalogue variant creation workflow.
create or replace function public.apply_inventory_movement(
  p_inventory_id uuid,
  p_movement_type public.movement_type_enum,
  p_quantity_delta integer,
  p_reference_type text default null,
  p_reference_id uuid default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_updated_rows integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if p_inventory_id is null then
    raise exception 'Inventory item is required'
      using errcode = '22004';
  end if;

  if p_quantity_delta is null or p_quantity_delta = 0 then
    raise exception 'Inventory movement quantity must be non-zero'
      using errcode = '22023';
  end if;

  if p_movement_type = 'opening'
     and p_reference_type = 'variant_initial_stock' then
    if not public.has_permission(auth.uid(), 'products.write') then
      raise exception 'Missing permission: products.write'
        using errcode = '42501';
    end if;

    if not exists (
      select 1
      from public.inventory i
      join public.product_variants v
        on v.id = i.variant_id and v.product_id = i.product_id
      where i.id = p_inventory_id
        and v.id = p_reference_id
    ) then
      raise exception 'Opening stock reference does not match a catalogue variant'
        using errcode = '22023';
    end if;
  elsif not public.has_permission(auth.uid(), 'inventory.adjust') then
    raise exception 'Missing permission: inventory.adjust'
      using errcode = '42501';
  end if;

  update public.inventory
  set quantity_on_hand = quantity_on_hand + p_quantity_delta
  where id = p_inventory_id;

  get diagnostics v_updated_rows = row_count;

  if v_updated_rows <> 1 then
    raise exception 'Inventory item % does not exist', p_inventory_id
      using errcode = 'P0002';
  end if;

  insert into public.inventory_movements (
    inventory_id,
    movement_type,
    quantity_delta,
    reference_type,
    reference_id,
    note,
    created_by
  )
  values (
    p_inventory_id,
    p_movement_type,
    p_quantity_delta,
    p_reference_type,
    p_reference_id,
    p_note,
    auth.uid()
  );
end;
$function$;

revoke all on function public.apply_inventory_movement(
  uuid, public.movement_type_enum, integer, text, uuid, text
) from public, anon;

grant execute on function public.apply_inventory_movement(
  uuid, public.movement_type_enum, integer, text, uuid, text
) to authenticated;

comment on function public.apply_inventory_movement(
  uuid, public.movement_type_enum, integer, text, uuid, text
) is
  'Manual stock changes require inventory.adjust. Opening movements are limited to verified variant creation and require products.write. Supplier deliveries must use receive_supplier_stock().';

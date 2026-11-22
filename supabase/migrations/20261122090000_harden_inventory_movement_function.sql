-- Harden apply_inventory_movement without changing its public contract.
-- The inventory UPDATE already serializes concurrent stock changes by locking
-- the target row. Capture the affected row explicitly so a missing inventory
-- item fails with a clear error before attempting the ledger INSERT.
--
-- SECURITY DEFINER functions use an empty search_path. Every object reference
-- in the function body is schema-qualified to prevent object-shadowing attacks.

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

  if not (
    public.has_permission(auth.uid(), 'inventory.write')
    or public.has_permission(auth.uid(), 'inventory.adjust')
  ) then
    raise exception 'Missing permission: inventory.write or inventory.adjust'
      using errcode = '42501';
  end if;

  if p_inventory_id is null then
    raise exception 'Inventory item is required'
      using errcode = '22004';
  end if;

  if p_quantity_delta is null or p_quantity_delta = 0 then
    raise exception 'Inventory movement quantity must be non-zero'
      using errcode = '22023';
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

-- Trigger functions and other internal helpers must not be callable by API
-- roles. Preserve the existing authenticated-only application RPC contract.
revoke all on function public.apply_inventory_movement(
  uuid, public.movement_type_enum, integer, text, uuid, text
) from public, anon;

grant execute on function public.apply_inventory_movement(
  uuid, public.movement_type_enum, integer, text, uuid, text
) to authenticated;

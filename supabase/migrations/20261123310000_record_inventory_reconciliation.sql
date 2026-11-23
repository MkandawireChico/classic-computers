-- Record a documented opening-balance correction without changing physical
-- stock. This is intentionally distinct from apply_inventory_movement(),
-- which changes both the physical rollup and the movement ledger.
create or replace function public.record_inventory_reconciliation(
  p_inventory_id uuid,
  p_note text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_physical_quantity integer;
  v_ledger_quantity bigint;
  v_difference bigint;
begin
  if not public.has_permission(auth.uid(), 'inventory.adjust') then
    raise exception 'Missing permission: inventory.adjust'
      using errcode = '42501';
  end if;

  if p_note is null or length(btrim(p_note)) < 10 or length(btrim(p_note)) > 500 then
    raise exception 'Provide a reconciliation explanation between 10 and 500 characters'
      using errcode = '22023';
  end if;

  select i.quantity_on_hand
    into v_physical_quantity
  from public.inventory i
  where i.id = p_inventory_id
  for update;

  if not found then
    raise exception 'Inventory record not found'
      using errcode = 'P0002';
  end if;

  select coalesce(sum(m.quantity_delta), 0)
    into v_ledger_quantity
  from public.inventory_movements m
  where m.inventory_id = p_inventory_id;

  v_difference := v_physical_quantity::bigint - v_ledger_quantity;

  if v_difference = 0 then
    raise exception 'Inventory is already reconciled'
      using errcode = 'P0001';
  end if;

  if v_difference < -2147483647 or v_difference > 2147483647 then
    raise exception 'Reconciliation difference exceeds the supported movement range'
      using errcode = '22003';
  end if;

  insert into public.inventory_movements (
    inventory_id,
    movement_type,
    quantity_delta,
    reference_type,
    reference_id,
    note,
    created_by
  ) values (
    p_inventory_id,
    'correction'::public.movement_type_enum,
    v_difference::integer,
    'inventory_reconciliation',
    null,
    btrim(p_note),
    auth.uid()
  );

  return v_difference::integer;
end;
$function$;

revoke all on function public.record_inventory_reconciliation(uuid, text)
  from public, anon;
grant execute on function public.record_inventory_reconciliation(uuid, text)
  to authenticated;

comment on function public.record_inventory_reconciliation(uuid, text) is
  'Appends an attributed correction movement to align the stock ledger with a physically verified on-hand balance without changing the inventory quantity. Requires inventory.adjust and a documented reason.';

-- Make repair-part removal a single database transaction.
-- The unique ledger indexes prevent duplicate consumption/return records.
-- The RPC locks the ticket and part before checking lifecycle and ledger state.

create unique index inventory_movements_repair_part_consumption_uidx
  on public.inventory_movements (reference_id)
  where reference_type = 'repair_part'
    and reference_id is not null
    and quantity_delta < 0;

create unique index inventory_movements_repair_part_return_uidx
  on public.inventory_movements (reference_id)
  where reference_type = 'repair_part_return'
    and reference_id is not null;

create or replace function public.remove_repair_part(
  p_part_id uuid,
  p_ticket_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_ticket_status public.repair_status_enum;
  v_part public.repair_parts%rowtype;
  v_consumption public.inventory_movements%rowtype;
  v_has_legacy_return boolean := false;
  v_has_current_return boolean := false;
  v_deleted integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.';
  end if;

  if not public.has_permission(auth.uid(), 'repairs.write') then
    raise exception 'Missing permission: repairs.write';
  end if;

  -- Lock order is ticket first, then part. Competing lifecycle updates and
  -- part removals therefore serialize on the same repair ticket row.
  select t.status
    into v_ticket_status
    from public.repair_tickets t
    where t.id = p_ticket_id
    for update;

  if not found then
    raise exception 'Repair ticket not found.';
  end if;

  if v_ticket_status in ('completed', 'cancelled') then
    raise exception 'Parts cannot be removed from a completed or cancelled repair.';
  end if;

  select rp.*
    into v_part
    from public.repair_parts rp
    where rp.id = p_part_id
      and rp.ticket_id = p_ticket_id
    for update;

  if not found then
    raise exception 'Repair part not found or already removed.';
  end if;

  -- Resolve the original deduction even if product_id was later nulled by
  -- product deletion, or the movement link was not saved by an older flow.
  select im.*
    into v_consumption
    from public.inventory_movements im
    where im.reference_type = 'repair_part'
      and im.reference_id = p_part_id
      and im.quantity_delta < 0
    for update;

  if found then
    if v_part.inventory_movement_id is not null
       and v_part.inventory_movement_id <> v_consumption.id then
      raise exception 'The linked stock movement does not match the inventory ledger.';
    end if;

    if v_consumption.movement_type <> 'adjustment'::public.movement_type_enum
       or v_consumption.quantity_delta <> -v_part.quantity then
      raise exception 'The original stock deduction does not match the repair part quantity. Reconcile the inventory ledger before removal.';
    end if;

    if not (
      public.has_permission(auth.uid(), 'inventory.write')
      or public.has_permission(auth.uid(), 'inventory.adjust')
    ) then
      raise exception 'Missing permission: inventory.write or inventory.adjust';
    end if;

    select exists (
      select 1
      from public.inventory_movements im
      where im.reference_type = 'repair_part_return'
        and im.reference_id = p_part_id
    ) into v_has_current_return;

    select exists (
      select 1
      from public.inventory_movements im
      where im.reference_type = 'repair_part'
        and im.reference_id = p_part_id
        and im.movement_type = 'return'
    ) into v_has_legacy_return;

    if not v_has_current_return and not v_has_legacy_return then
      perform public.apply_inventory_movement(
        v_consumption.inventory_id,
        'return'::public.movement_type_enum,
        v_part.quantity,
        'repair_part_return',
        p_part_id,
        format('Removed from repair %s', p_ticket_id)
      );
    end if;
  elsif v_part.product_id is not null then
    raise exception 'No original stock deduction was found for this linked part. Reconcile the inventory ledger before removal.';
  end if;

  delete from public.repair_parts rp
    where rp.id = p_part_id
      and rp.ticket_id = p_ticket_id;

  get diagnostics v_deleted = row_count;
  if v_deleted <> 1 then
    raise exception 'Repair part changed during removal. No changes were committed.';
  end if;
end;
$function$;

revoke all on function public.remove_repair_part(uuid, uuid) from public, anon, authenticated;
grant execute on function public.remove_repair_part(uuid, uuid) to authenticated;

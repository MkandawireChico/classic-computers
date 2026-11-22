-- Make rental status transitions, stock movements and condition-stage
-- validation transactionally consistent.
--
-- Lock order is rental_bookings -> inventory. Condition-report inserts also
-- lock rental_bookings, so an inspection cannot race a lifecycle transition.

create or replace function public.validate_rental_condition_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_status public.rental_status_enum;
begin
  if auth.uid() is null
     or not public.has_permission(auth.uid(), 'rentals.write') then
    raise exception 'You do not have permission to record equipment condition';
  end if;

  select b.status
    into v_status
    from public.rental_bookings as b
   where b.id = new.booking_id
   for update;

  if not found then
    raise exception 'Rental booking not found';
  end if;

  if (new.event_type = 'checkout' and v_status <> 'ready')
     or (new.event_type in ('return', 'damage', 'loss')
         and v_status not in ('active', 'overdue')) then
    raise exception 'A % inspection is not valid while this rental is %',
      new.event_type, v_status;
  end if;

  new.notes := trim(new.notes);
  new.recorded_by := auth.uid();
  return new;
end;
$function$;

create or replace function public.update_rental_status_atomic(
  p_booking_id uuid,
  p_new_status public.rental_status_enum
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_booking public.rental_bookings%rowtype;
  v_required_event text;
  v_product_id uuid;
  v_variant_id uuid;
  v_inventory_id uuid;
  v_movement_type public.movement_type_enum;
  v_quantity_delta integer;
begin
  if auth.uid() is null
     or not public.has_permission(auth.uid(), 'rentals.write') then
    raise exception 'You do not have permission to manage rentals';
  end if;

  if p_booking_id is null or p_new_status is null then
    raise exception 'Invalid rental status transition';
  end if;

  -- Serialize every transition for this booking. A repeated request sees the
  -- new status and fails the transition matrix instead of moving stock twice.
  select b.*
    into v_booking
    from public.rental_bookings as b
   where b.id = p_booking_id
   for update;

  if not found then
    raise exception 'Rental booking not found';
  end if;

  if not (
    (v_booking.status = 'requested' and p_new_status in ('approved', 'cancelled'))
    or (v_booking.status = 'approved' and p_new_status in ('ready', 'cancelled'))
    or (v_booking.status = 'ready' and p_new_status in ('active', 'cancelled'))
    or (v_booking.status = 'active' and p_new_status in ('returned', 'overdue', 'damaged', 'lost'))
    or (v_booking.status = 'overdue' and p_new_status in ('returned', 'damaged', 'lost'))
  ) then
    raise exception 'Cannot move from "%" to "%"', v_booking.status, p_new_status;
  end if;

  v_required_event := case p_new_status
    when 'active' then 'checkout'
    when 'returned' then 'return'
    when 'damaged' then 'damage'
    when 'lost' then 'loss'
    else null
  end;

  if v_required_event is not null
     and not exists (
       select 1
         from public.rental_condition_reports as r
        where r.booking_id = p_booking_id
          and r.event_type = v_required_event
     ) then
    raise exception 'Record the equipment % condition before changing this rental status',
      v_required_event;
  end if;

  -- Checkout consumes stock; return restores it. Damage/loss are already
  -- reflected in on-hand stock because checkout removed the unit. Their
  -- condition report and status audit record the outcome without inventing
  -- a zero-quantity inventory movement.
  if p_new_status in ('active', 'returned') then
    if not (
      public.has_permission(auth.uid(), 'inventory.write')
      or public.has_permission(auth.uid(), 'inventory.adjust')
    ) then
      raise exception 'Missing inventory permission: inventory.write or inventory.adjust';
    end if;

    select rp.product_id, rp.variant_id
      into v_product_id, v_variant_id
      from public.rental_products as rp
     where rp.id = v_booking.rental_product_id;

    if not found or v_product_id is null then
      raise exception 'Rental is not linked to a valid product';
    end if;

    select i.id
      into v_inventory_id
      from public.inventory as i
     where i.product_id = v_product_id
       and i.variant_id is not distinct from v_variant_id
     for update;

    if not found then
      raise exception 'Rental has no matching inventory record';
    end if;

    if p_new_status = 'active' then
      v_movement_type := 'rental_checkout'::public.movement_type_enum;
      v_quantity_delta := -v_booking.quantity;
    else
      v_movement_type := 'rental_return'::public.movement_type_enum;
      v_quantity_delta := v_booking.quantity;
    end if;

    perform public.apply_inventory_movement(
      v_inventory_id,
      v_movement_type,
      v_quantity_delta,
      'rental_booking',
      p_booking_id,
      pg_catalog.format('Rental %s (booking %s)', p_new_status, p_booking_id)
    );
  end if;

  update public.rental_bookings
     set status = p_new_status
   where id = p_booking_id;
end;
$function$;

revoke all on function public.update_rental_status_atomic(uuid, public.rental_status_enum) from public;
revoke all on function public.update_rental_status_atomic(uuid, public.rental_status_enum) from anon;
revoke all on function public.update_rental_status_atomic(uuid, public.rental_status_enum) from authenticated;
grant execute on function public.update_rental_status_atomic(uuid, public.rental_status_enum) to authenticated;

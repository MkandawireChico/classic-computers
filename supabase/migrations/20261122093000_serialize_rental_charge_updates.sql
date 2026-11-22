-- Serialize agreed rental charge changes with payment/refund inserts.
-- The payment validation trigger already locks rental_bookings before reading
-- the payment ledger. This RPC takes the same lock before reading that ledger.

create or replace function public.set_rental_charge(
  p_booking_id uuid,
  p_total_charge numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_booking_id uuid;
  v_paid numeric(12,2);
  v_refunded numeric(12,2);
  v_net_received numeric(12,2);
begin
  if auth.uid() is null
     or not public.has_permission(auth.uid(), 'rentals.write') then
    raise exception 'You do not have permission to change rental charges';
  end if;

  if p_booking_id is null
     or p_total_charge is null
     or p_total_charge < 0
     or p_total_charge > 1000000000
     or p_total_charge <> round(p_total_charge, 2) then
    raise exception 'Invalid rental charge';
  end if;

  -- Match the lock acquired by validate_rental_payment_transaction().
  select b.id
    into v_booking_id
    from public.rental_bookings as b
   where b.id = p_booking_id
   for update;

  if not found then
    raise exception 'Rental booking not found';
  end if;

  -- Read the ledger only after acquiring the booking lock. Payment/refund
  -- inserts for this booking use the same lock in their BEFORE INSERT trigger.
  select
    coalesce(sum(t.amount) filter (where t.transaction_type = 'payment'), 0),
    coalesce(sum(t.amount) filter (where t.transaction_type = 'refund'), 0)
    into v_paid, v_refunded
    from public.rental_payment_transactions as t
   where t.booking_id = p_booking_id;

  v_net_received := v_paid - v_refunded;

  if p_total_charge < v_net_received then
    raise exception 'Agreed charge cannot be lower than verified funds already received';
  end if;

  update public.rental_bookings
     set total_charge = p_total_charge
   where id = p_booking_id;
end;
$function$;

revoke all on function public.set_rental_charge(uuid, numeric) from public;
revoke all on function public.set_rental_charge(uuid, numeric) from anon;
revoke all on function public.set_rental_charge(uuid, numeric) from authenticated;
grant execute on function public.set_rental_charge(uuid, numeric) to authenticated;

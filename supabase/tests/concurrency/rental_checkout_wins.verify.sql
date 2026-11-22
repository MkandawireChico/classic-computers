SELECT (
  (SELECT status = 'active'::public.rental_status_enum FROM public.rental_bookings WHERE id = :'booking_id'::uuid)
  AND
  (SELECT quantity_on_hand = 0 FROM public.inventory WHERE id = :'inventory_id'::uuid)
  AND
  (SELECT count(*) = 1 FROM public.inventory_movements
   WHERE reference_type = 'rental_booking' AND reference_id = :'booking_id'::uuid
     AND movement_type = 'rental_checkout'::public.movement_type_enum AND quantity_delta < 0)
)::text;

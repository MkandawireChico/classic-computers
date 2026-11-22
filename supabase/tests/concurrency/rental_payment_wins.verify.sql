-- Expected final state: charge unchanged and exactly one payment inserted.
SELECT (
  (SELECT total_charge = 100
   FROM public.rental_bookings
   WHERE id = :'booking_id'::uuid)
  AND
  (SELECT count(*) = 1
   FROM public.rental_payment_transactions
   WHERE booking_id = :'booking_id'::uuid
     AND provider_reference = :'payment_reference')
)::text;

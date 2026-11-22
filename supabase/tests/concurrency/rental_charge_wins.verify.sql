-- Expected final state: charge is 50 and the competing payment was not inserted.
SELECT (
  (SELECT total_charge = 50
   FROM public.rental_bookings
   WHERE id = :'booking_id'::uuid)
  AND
  (SELECT count(*) = 0
   FROM public.rental_payment_transactions
   WHERE booking_id = :'booking_id'::uuid
     AND provider_reference = :'payment_reference')
)::text;

-- Session B: must wait for Session A, then reject a charge below the payment.
BEGIN;
SELECT set_config('request.jwt.claim.sub', :'rental_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.set_rental_charge(:'booking_id'::uuid, 50);
COMMIT;

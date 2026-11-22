-- Session A: lower the charge and retain the booking lock, then commit.
BEGIN;
SELECT set_config('request.jwt.claim.sub', :'rental_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.set_rental_charge(:'booking_id'::uuid, 50);
\echo SESSION_A_LOCKED
SELECT pg_sleep(:hold_seconds);
COMMIT;

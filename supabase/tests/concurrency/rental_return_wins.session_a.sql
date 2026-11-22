BEGIN;
SELECT set_config('request.jwt.claim.sub', :'rental_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.update_rental_status_atomic(:'booking_id'::uuid, 'returned'::public.rental_status_enum);
SELECT pg_sleep(:hold_seconds);
COMMIT;

BEGIN;
SELECT set_config('request.jwt.claim.sub', :'rental_user_id', true);
SET LOCAL ROLE authenticated;
INSERT INTO public.rental_condition_reports (
  booking_id, event_type, condition, notes
) VALUES (
  :'booking_id'::uuid, 'checkout', 'good', 'Concurrency checkout inspection'
);
\echo SESSION_A_LOCKED
SELECT pg_sleep(:hold_seconds);
COMMIT;

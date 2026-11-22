BEGIN;
SELECT set_config('request.jwt.claim.sub', :'repair_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.remove_repair_part(:'part_id'::uuid, :'ticket_id'::uuid);
\echo SESSION_A_LOCKED
SELECT pg_sleep(:hold_seconds);
COMMIT;

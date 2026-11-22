-- Session A: remove the first administrator and hold the advisory lock.
BEGIN;
SELECT set_config('request.jwt.claim.sub', :'operator_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.remove_user_role_atomic(
  :'admin_a_user_id'::uuid,
  :'admin_role_id'::uuid
);
\echo SESSION_A_LOCKED
SELECT pg_sleep(:hold_seconds);
COMMIT;

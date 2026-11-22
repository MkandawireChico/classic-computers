-- Session B: must wait for Session A, then reject removal of the final administrator.
BEGIN;
SELECT set_config('request.jwt.claim.sub', :'operator_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.remove_user_role_atomic(
  :'admin_b_user_id'::uuid,
  :'admin_role_id'::uuid
);
COMMIT;

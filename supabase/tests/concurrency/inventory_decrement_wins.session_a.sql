BEGIN;
SELECT set_config('request.jwt.claim.sub', :'inventory_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.apply_inventory_movement(
  :'inventory_id'::uuid, 'adjustment'::public.movement_type_enum, -1,
  'race_inventory_a', :'movement_a_id'::uuid, 'Concurrency race A'
);
\echo SESSION_A_LOCKED
SELECT pg_sleep(:hold_seconds);
COMMIT;

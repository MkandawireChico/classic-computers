-- Negative behavior tests for critical workflow RPC authorization.
-- These tests require all nine proposed migrations to be applied to a disposable
-- local database. They create no business fixtures and perform no writes.
-- The test runner wraps this file in a transaction and rolls it back.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(10);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '';

SELECT extensions.throws_ok(
  $$SELECT public.apply_inventory_movement(
    NULL::uuid,
    'adjustment'::public.movement_type_enum,
    1,
    NULL::text,
    NULL::uuid,
    NULL::text
  )$$,
  '28000',
  'Authentication required',
  'Inventory movement rejects a request without an authenticated user'
);

SELECT extensions.throws_ok(
  $$SELECT public.remove_repair_part(
    '00000000-0000-4000-8000-000000000001'::uuid,
    '00000000-0000-4000-8000-000000000002'::uuid
  )$$,
  'P0001',
  'Authentication is required.',
  'Repair-part removal rejects a request without an authenticated user'
);

SELECT extensions.throws_ok(
  $$SELECT public.set_rental_charge(
    '00000000-0000-4000-8000-000000000003'::uuid,
    100::numeric
  )$$,
  'P0001',
  'You do not have permission to change rental charges',
  'Rental charge changes reject a request without an authenticated user'
);

SELECT extensions.throws_ok(
  $$SELECT public.update_rental_status_atomic(
    '00000000-0000-4000-8000-000000000004'::uuid,
    'active'::public.rental_status_enum
  )$$,
  'P0001',
  'You do not have permission to manage rentals',
  'Rental status transitions reject a request without an authenticated user'
);

SELECT extensions.throws_ok(
  $$SELECT public.remove_user_role_atomic(
    '00000000-0000-4000-8000-000000000005'::uuid,
    '00000000-0000-4000-8000-000000000006'::uuid
  )$$,
  'P0001',
  'You do not have permission to manage staff roles',
  'Staff role removal rejects a request without an authenticated user'
);

RESET ROLE;

-- A syntactically valid user UUID with no role or permission assignments
-- must pass authentication but fail authorization before any data lookup.
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
SET LOCAL ROLE authenticated;

SELECT extensions.throws_ok(
  $$SELECT public.apply_inventory_movement(
    NULL::uuid,
    'adjustment'::public.movement_type_enum,
    1,
    NULL::text,
    NULL::uuid,
    NULL::text
  )$$,
  '42501',
  'Missing permission: inventory.write or inventory.adjust',
  'Authenticated users without inventory permission cannot move stock'
);

SELECT extensions.throws_ok(
  $$SELECT public.remove_repair_part(
    '00000000-0000-4000-8000-000000000001'::uuid,
    '00000000-0000-4000-8000-000000000002'::uuid
  )$$,
  'P0001',
  'Missing permission: repairs.write',
  'Authenticated users without repair permission cannot remove parts'
);

SELECT extensions.throws_ok(
  $$SELECT public.set_rental_charge(
    '00000000-0000-4000-8000-000000000003'::uuid,
    100::numeric
  )$$,
  'P0001',
  'You do not have permission to change rental charges',
  'Authenticated users without rental permission cannot change charges'
);

SELECT extensions.throws_ok(
  $$SELECT public.update_rental_status_atomic(
    '00000000-0000-4000-8000-000000000004'::uuid,
    'active'::public.rental_status_enum
  )$$,
  'P0001',
  'You do not have permission to manage rentals',
  'Authenticated users without rental permission cannot change status'
);

SELECT extensions.throws_ok(
  $$SELECT public.remove_user_role_atomic(
    '00000000-0000-4000-8000-000000000005'::uuid,
    '00000000-0000-4000-8000-000000000006'::uuid
  )$$,
  'P0001',
  'You do not have permission to manage staff roles',
  'Authenticated users without staff-management permission cannot remove roles'
);

RESET ROLE;

SELECT * FROM extensions.finish();

-- Transactional inventory behavior tests.
-- Run only on the disposable local Supabase database after applying migrations.
-- All fixtures are rolled back by the pgTAP transaction.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(6);

-- Stable synthetic identities keep this test deterministic. No hosted data is used.
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'authenticated',
  'authenticated',
  'inventory-test-user@example.invalid',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Inventory Test User"}'::jsonb,
  now(),
  now()
);

INSERT INTO public.roles (id, name, description)
VALUES (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'pgTAP Inventory Writer',
  'Disposable role for local inventory behavior tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,
  p.id
FROM public.permissions p
WHERE p.key IN ('inventory.write', 'inventory.read');

INSERT INTO public.user_roles (user_id, role_id)
VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
);

INSERT INTO public.categories (id, name, slug)
VALUES (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'pgTAP Inventory Test',
  'pgtap-inventory-test'
);

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'PGTAP-INV-001',
  'pgtap-inventory-test-product',
  'Disposable Inventory Test Product',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'laptop'::public.product_type_enum,
  100,
  'draft'::public.product_status_enum
);

INSERT INTO public.inventory (
  id, product_id, quantity_on_hand, quantity_reserved,
  low_stock_threshold, status, created_at, updated_at
) VALUES (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  2,
  0,
  1,
  'in_stock'::public.inventory_status_enum,
  now(),
  now()
);

SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok(
  $$SELECT public.apply_inventory_movement(
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'adjustment'::public.movement_type_enum,
    -1,
    'pgtap_inventory_test',
    'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid,
    'Expected successful decrement'
  )$$,
  'A permitted inventory decrement completes'
);

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  1,
  'Successful movement updates on-hand quantity'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
     AND reference_type = 'pgtap_inventory_test'),
  1,
  'Successful movement writes exactly one ledger entry'
);

SELECT extensions.throws_ok(
  $$SELECT public.apply_inventory_movement(
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'adjustment'::public.movement_type_enum,
    -2,
    'pgtap_inventory_test',
    'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid,
    'Must roll back because stock would become negative'
  )$$,
  '23514',
  NULL,
  'Negative stock is rejected by the inventory constraint'
);


SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  1,
  'Rejected movement rolls back the stock update'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
     AND reference_type = 'pgtap_inventory_test'),
  1,
  'Rejected movement does not leave a ledger entry'
);

RESET ROLE;

SELECT * FROM extensions.finish();

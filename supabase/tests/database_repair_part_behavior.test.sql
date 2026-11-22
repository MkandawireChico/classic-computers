-- Transactional repair-part removal tests.
-- Run only against the disposable local Supabase database after migrations.
-- All synthetic fixtures are rolled back by the pgTAP transaction.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(7);

SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated',
  'repair-test-user@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Repair Test User"}'::jsonb,
  now(), now()
);

INSERT INTO public.roles (id, name, description)
VALUES (
  '22222222-2222-4222-8222-222222222222',
  'pgTAP Repair Inventory Writer',
  'Disposable role for local repair behavior tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '22222222-2222-4222-8222-222222222222'::uuid, p.id
FROM public.permissions p
WHERE p.key IN ('repairs.write', 'inventory.write', 'inventory.read');

INSERT INTO public.user_roles (user_id, role_id)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222'
);

INSERT INTO public.categories (id, name, slug)
VALUES (
  '33333333-3333-4333-8333-333333333333',
  'pgTAP Repair Test',
  'pgtap-repair-test'
);

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  '44444444-4444-4444-8444-444444444444',
  'PGTAP-REP-001',
  'pgtap-repair-test-product',
  'Disposable Repair Test Product',
  '33333333-3333-4333-8333-333333333333',
  'laptop'::public.product_type_enum,
  100,
  'draft'::public.product_status_enum
);

INSERT INTO public.inventory (
  id, product_id, quantity_on_hand, quantity_reserved,
  low_stock_threshold, status, created_at, updated_at
) VALUES (
  '55555555-5555-4555-8555-555555555555',
  '44444444-4444-4444-8444-444444444444',
  0, 0, 1, 'out_of_stock'::public.inventory_status_enum, now(), now()
);

INSERT INTO public.repair_tickets (
  id, ticket_number, guest_name, guest_phone, device_type,
  problem_description, status
) VALUES (
  '66666666-6666-4666-8666-666666666666',
  'PGTAP-REPAIR-001',
  'Disposable Test Customer',
  '0000000000',
  'Laptop',
  'Disposable repair test fixture',
  'in_progress'::public.repair_status_enum
);

-- Record the original stock deduction and link it to the repair part.
INSERT INTO public.inventory_movements (
  id, inventory_id, movement_type, quantity_delta,
  reference_type, reference_id, note
) VALUES (
  '77777777-7777-4777-8777-777777777777',
  '55555555-5555-4555-8555-555555555555',
  'adjustment'::public.movement_type_enum,
  -1,
  'repair_part',
  '88888888-8888-4888-8888-888888888888',
  'Disposable repair part consumption'
);

INSERT INTO public.repair_parts (
  id, ticket_id, part_name, cost, quantity, product_id, inventory_movement_id
) VALUES (
  '88888888-8888-4888-8888-888888888888',
  '66666666-6666-4666-8666-666666666666',
  'Disposable test component',
  10,
  1,
  '44444444-4444-4444-8444-444444444444',
  '77777777-7777-4777-8777-777777777777'
);

-- A second linked part intentionally has no original ledger deduction.
INSERT INTO public.repair_parts (
  id, ticket_id, part_name, cost, quantity, product_id
) VALUES (
  '99999999-9999-4999-8999-999999999999',
  '66666666-6666-4666-8666-666666666666',
  'Missing-ledger component',
  10,
  1,
  '44444444-4444-4444-8444-444444444444'
);

SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok(
  $$SELECT public.remove_repair_part(
    '88888888-8888-4888-8888-888888888888'::uuid,
    '66666666-6666-4666-8666-666666666666'::uuid
  )$$,
  'Removing a valid repair part completes atomically'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.repair_parts
   WHERE id = '88888888-8888-4888-8888-888888888888'::uuid),
  0,
  'Successfully removed repair part is deleted'
);

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = '55555555-5555-4555-8555-555555555555'::uuid),
  1,
  'Removing the part restores the consumed inventory quantity'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements
   WHERE reference_type = 'repair_part_return'
     AND reference_id = '88888888-8888-4888-8888-888888888888'::uuid
     AND quantity_delta = 1),
  1,
  'Removal writes exactly one dedicated return ledger entry'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements
   WHERE id = '77777777-7777-4777-8777-777777777777'::uuid),
  1,
  'Original consumption ledger history is preserved'
);

SELECT extensions.throws_ok(
  $$SELECT public.remove_repair_part(
    '99999999-9999-4999-8999-999999999999'::uuid,
    '66666666-6666-4666-8666-666666666666'::uuid
  )$$,
  'P0001',
  'No original stock deduction was found for this linked part. Reconcile the inventory ledger before removal.',
  'Removal rejects a linked part with no original stock deduction'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.repair_parts
   WHERE id = '99999999-9999-4999-8999-999999999999'::uuid),
  1,
  'Rejected removal preserves the repair part for reconciliation'
);

RESET ROLE;

SELECT * FROM extensions.finish();

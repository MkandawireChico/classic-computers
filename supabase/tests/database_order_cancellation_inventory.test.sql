-- Order cancellation restores checkout stock from the immutable movement ledger.
-- Run only on the disposable local Supabase database after applying migrations.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(34);

SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'authenticated',
  'authenticated',
  'order-cancel-stock-test@example.invalid',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Order Cancellation Test"}'::jsonb,
  now(),
  now()
);

INSERT INTO public.roles (id, name, description)
VALUES (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'pgTAP Order Cancellation Writer',
  'Disposable role for order cancellation inventory tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,
  p.id
FROM public.permissions p
WHERE p.key IN ('orders.write', 'inventory.read', 'inventory.adjust');

INSERT INTO public.user_roles (user_id, role_id)
VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
);

INSERT INTO public.categories (id, name, slug)
VALUES (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'pgTAP Cancellation Test',
  'pgtap-cancellation-test'
);

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'PGTAP-CANCEL-001',
  'pgtap-cancellation-test-product',
  'Disposable Cancellation Test Product',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'laptop'::public.product_type_enum,
  100,
  'published'::public.product_status_enum
);

-- A separate product exercises a reconciled, non-zero ledger balance.
INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  '99999999-9999-4999-8999-999999999999',
  'PGTAP-RECON-001',
  'pgtap-reconciliation-match',
  'Disposable Reconciliation Match Product',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'laptop'::public.product_type_enum,
  100,
  'published'::public.product_status_enum
);

-- A third product retains the trigger-created zero-stock row and no ledger.
INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  '88888888-8888-4888-8888-888888888888',
  'PGTAP-RECON-000',
  'pgtap-reconciliation-empty',
  'Disposable Reconciliation Empty Product',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'laptop'::public.product_type_enum,
  100,
  'published'::public.product_status_enum
);

SET LOCAL ROLE authenticated;
SELECT public.apply_inventory_movement(
  (SELECT id FROM public.inventory WHERE product_id = '99999999-9999-4999-8999-999999999999'::uuid),
  'opening'::public.movement_type_enum,
  4,
  'test_opening',
  null,
  'Reconciliation matching fixture'
);
RESET ROLE;

-- Product creation now provisions its zero-stock inventory row. Give
-- this fixture a stable identifier and a legacy non-zero balance without
-- inventing a historical opening movement.
UPDATE public.inventory
SET id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    quantity_on_hand = 3,
    quantity_reserved = 0,
    low_stock_threshold = 1,
    status = 'in_stock'::public.inventory_status_enum
WHERE product_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  AND variant_id IS NULL;

INSERT INTO public.carts (id, session_token)
VALUES (
  '44444444-4444-4444-8444-444444444444',
  'pgtap-cart-mutation-session'
);

INSERT INTO public.orders (
  id, order_number, guest_name, guest_phone,
  subtotal, discount_total, total, payment_method, fulfillment_type
) VALUES (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'CC-TEST-CANCEL-001',
  'Test Customer',
  '+265000000000',
  200,
  0,
  200,
  'pay_at_shop',
  'pickup'::public.fulfillment_type_enum
);

INSERT INTO public.order_items (
  id, order_id, product_id, product_name_snapshot, sku_snapshot,
  unit_price, quantity, discount_amount, line_total
) VALUES (
  '11111111-1111-4111-8111-111111111111',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'Disposable Cancellation Test Product',
  'PGTAP-CANCEL-001',
  100,
  2,
  0,
  200
);

-- Simulate the exact sale movement written by create_order().
INSERT INTO public.inventory_movements (
  inventory_id, movement_type, quantity_delta,
  reference_type, reference_id, note, created_by
) VALUES (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'sale'::public.movement_type_enum,
  -2,
  'order',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'Checkout stock deduction',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
);

SET LOCAL ROLE authenticated;

UPDATE public.orders
SET order_status = 'cancelled'::public.order_status_enum
WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

RESET ROLE;

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  5,
  'Cancelling an order restores the exact quantity deducted at checkout'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
     AND reference_type = 'order_cancellation'
     AND reference_id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid
     AND movement_type = 'return'::public.movement_type_enum),
  1,
  'Cancellation writes one linked return movement'
);

-- Simulate a repeated cancellation transition to verify the return is idempotent.
SET LOCAL ROLE authenticated;
UPDATE public.orders
SET order_status = 'pending'::public.order_status_enum
WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid;
UPDATE public.orders
SET order_status = 'cancelled'::public.order_status_enum
WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid;
RESET ROLE;

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  5,
  'A repeated cancellation does not restore stock twice'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
     AND reference_type = 'order_cancellation'
     AND reference_id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid),
  1,
  'A repeated cancellation does not duplicate the return ledger entry'
);

-- A historical order with item rows but no matching checkout movement
-- must be blocked rather than silently cancelled without restoring stock.
INSERT INTO public.orders (
  id, order_number, guest_name, guest_phone,
  subtotal, discount_total, total, payment_method, fulfillment_type
) VALUES (
  '22222222-2222-4222-8222-222222222222',
  'CC-TEST-CANCEL-002',
  'Legacy Test Customer',
  '+265000000001',
  100,
  0,
  100,
  'pay_at_shop',
  'pickup'::public.fulfillment_type_enum
);

INSERT INTO public.order_items (
  id, order_id, product_id, product_name_snapshot, sku_snapshot,
  unit_price, quantity, discount_amount, line_total
) VALUES (
  '33333333-3333-4333-8333-333333333333',
  '22222222-2222-4222-8222-222222222222',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'Disposable Cancellation Test Product',
  'PGTAP-CANCEL-001',
  100,
  1,
  0,
  100
);

SET LOCAL ROLE authenticated;
SELECT extensions.throws_ok(
  $UPDATE public.orders
    SET order_status = 'cancelled'::public.order_status_enum
    WHERE id = '22222222-2222-4222-8222-222222222222'::uuid$,
  'P0001',
  'Order inventory requires reconciliation before cancellation',
  'Cancellation is blocked when the checkout stock ledger is missing'
);
RESET ROLE;

SELECT extensions.is(
  (SELECT order_status::text FROM public.orders
   WHERE id = '22222222-2222-4222-8222-222222222222'::uuid),
  'pending',
  'Blocked cancellation leaves the historical order unchanged'
);


SELECT extensions.throws_ok(
  $UPDATE public.inventory
    SET quantity_reserved = 6
    WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid$,
  '23514',
  'new row for relation "inventory" violates check constraint "inventory_reserved_not_above_on_hand_check"',
  'Reserved stock cannot exceed physical stock'
);

SELECT extensions.ok(
  NOT has_column_privilege('authenticated', 'public.inventory', 'quantity_on_hand', 'UPDATE'),
  'Authenticated API users cannot directly change physical stock'
);

SELECT extensions.ok(
  NOT has_column_privilege('authenticated', 'public.inventory', 'quantity_reserved', 'UPDATE'),
  'Authenticated API users cannot directly change reserved stock'
);

SELECT extensions.ok(
  has_column_privilege('authenticated', 'public.inventory', 'low_stock_threshold', 'UPDATE')
  AND has_column_privilege('authenticated', 'public.inventory', 'status', 'UPDATE'),
  'Staff retain column-level access to inventory metadata'
);

SELECT extensions.throws_ok(
  $INSERT INTO public.inventory (
    product_id, variant_id, quantity_on_hand, quantity_reserved,
    low_stock_threshold, status
  ) VALUES (
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid,
    null,
    1,
    0,
    1,
    'in_stock'::public.inventory_status_enum
  )$,
  '23505',
  'duplicate key value violates unique constraint "inventory_product_without_variant_unique_idx"',
  'A product without variants has exactly one inventory row'
);

-- Checkout must preserve stock already reserved for another commitment.
-- The inventory row currently has five units after the cancellation test.
UPDATE public.inventory
SET quantity_reserved = 2
WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid;

SELECT extensions.throws_ok(
  $UPDATE public.inventory
    SET quantity_on_hand = quantity_on_hand - 4
    WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid$,
  '23514',
  'new row for relation "inventory" violates check constraint "inventory_reserved_not_above_on_hand_check"',
  'Checkout stock deduction is rejected when it would consume reserved units'
);

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  5,
  'A rejected checkout leaves physical stock unchanged'
);


-- Cart writes use the same parent-row lock as create_order(). Exercise the
-- database functions as the trusted server role for this guest-cart fixture.
SET LOCAL request.jwt.claim.role = 'service_role';
SET LOCAL ROLE service_role;

SELECT extensions.lives_ok(
  $SELECT public.add_cart_item_quantity(
    '44444444-4444-4444-8444-444444444444'::uuid,
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid,
    null,
    2
  )$,
  'Atomic add-to-cart inserts a new cart line'
);

SELECT extensions.is(
  (SELECT quantity FROM public.cart_items
   WHERE cart_id = '44444444-4444-4444-8444-444444444444'::uuid
     AND product_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid
     AND variant_id is null),
  2,
  'Atomic add-to-cart records the requested quantity'
);

SELECT extensions.throws_ok(
  $SELECT public.add_cart_item_quantity(
    '44444444-4444-4444-8444-444444444444'::uuid,
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid,
    null,
    4
  )$,
  'P0001',
  'Requested quantity exceeds available stock',
  'Concurrent-style additions cannot push a cart line above available stock'
);

SELECT extensions.throws_ok(
  $SELECT public.set_cart_item_quantity(
    '44444444-4444-4444-8444-444444444444'::uuid,
    (SELECT id FROM public.cart_items
     WHERE cart_id = '44444444-4444-4444-8444-444444444444'::uuid
       AND product_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid
       AND variant_id is null),
    6
  )$,
  'P0001',
  'Requested quantity exceeds available stock',
  'Quantity updates reject requests above available stock'
);

SELECT extensions.lives_ok(
  $SELECT public.clear_cart_items('44444444-4444-4444-8444-444444444444'::uuid)$,
  'Cart clearing uses the same serialized mutation path'
);

RESET ROLE;

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.cart_items
   WHERE cart_id = '44444444-4444-4444-8444-444444444444'::uuid),
  0,
  'Atomic cart clearing removes the cart lines'
);

-- Movement history must remain immutable even for privileged server
-- workflows. Corrections are represented by compensating entries.
SET LOCAL ROLE service_role;

SELECT extensions.throws_ok(
  $UPDATE public.inventory_movements
    SET note = 'rewritten history'
    WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
      AND reference_type = 'order'
      AND reference_id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid$,
  '55000',
  'Inventory movement history is append-only',
  'Privileged updates cannot rewrite an existing movement'
);

SELECT extensions.throws_ok(
  $DELETE FROM public.inventory_movements
    WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
      AND reference_type = 'order'
      AND reference_id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid$,
  '55000',
  'Inventory movement history is append-only',
  'Privileged deletes cannot erase an existing movement'
);

SELECT extensions.throws_ok(
  $DELETE FROM public.inventory
    WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid$,
  '23503',
  NULL,
  'Inventory records with movement history cannot be deleted'
);

RESET ROLE;

-- Reconciliation aggregates the complete ledger, including the sale and
-- its compensating cancellation return.
SET LOCAL ROLE service_role;

SELECT extensions.is(
  (SELECT net_quantity_delta::integer FROM public.inventory_movement_totals
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  0,
  'Reconciliation sums all movement deltas rather than only recent rows'
);

SELECT extensions.is(
  (SELECT movement_count::integer FROM public.inventory_movement_totals
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  2,
  'Reconciliation counts both original and compensating movements'
);

SELECT extensions.is(
  (SELECT quantity_on_hand - net_quantity_delta
   FROM public.inventory i
   JOIN public.inventory_movement_totals t ON t.inventory_id = i.id
   WHERE i.id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  5::bigint,
  'Reconciliation exposes the unexplained physical-to-ledger difference'
);

RESET ROLE;

SELECT extensions.ok(
  NOT has_table_privilege('authenticated', 'public.inventory', 'INSERT'),
  'Authenticated API users cannot create inventory rows outside trusted workflows'
);

SELECT extensions.is(
  (SELECT i.quantity_on_hand::bigint - coalesce(t.net_quantity_delta, 0)
   FROM public.inventory i
   LEFT JOIN public.inventory_movement_totals t ON t.inventory_id = i.id
   WHERE i.product_id = '99999999-9999-4999-8999-999999999999'::uuid),
  0::bigint,
  'A non-zero physical balance matches its opening movement ledger'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.inventory_movements m
   JOIN public.inventory i ON i.id = m.inventory_id
   WHERE i.product_id = '88888888-8888-4888-8888-888888888888'::uuid),
  0,
  'A newly provisioned inventory row has no movements before stock is received'
);

SELECT extensions.is(
  (SELECT i.quantity_on_hand::bigint - coalesce(t.net_quantity_delta, 0)
   FROM public.inventory i
   LEFT JOIN public.inventory_movement_totals t ON t.inventory_id = i.id
   WHERE i.product_id = '88888888-8888-4888-8888-888888888888'::uuid),
  0::bigint,
  'A zero-stock inventory row with no movements reconciles to zero'
);

-- A legacy physical balance of five units has no opening movement.
-- Record an attributed ledger baseline without changing physical stock.
SET LOCAL ROLE authenticated;

SELECT extensions.is(
  public.record_inventory_reconciliation(
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'Physical count verified against signed stock sheet dated 2026-11-20.'
  ),
  5,
  'Reconciliation appends the exact physical-to-ledger difference'
);

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  5,
  'Ledger reconciliation does not change physical stock'
);

-- The writer-only account attempts the same manual reference used by the
-- admin action. The database must reject the call before stock or ledger
-- changes, even though inventory.write is sufficient for other workflows.
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-bbbbbbbbbbbb';
SET LOCAL ROLE authenticated;

SELECT extensions.throws_ok(
  $SELECT public.apply_inventory_movement(
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'adjustment'::public.movement_type_enum,
    1,
    'untrusted_alternate_reference',
    null,
    'Attempted direct manual adjustment'
  )$,
  '42501',
  'Missing permission: inventory.adjust',
  'Inventory writers cannot bypass adjustment permission by changing the movement reference'
);

RESET ROLE;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';



SELECT extensions.is(
  (SELECT net_quantity_delta::integer FROM public.inventory_movement_totals
   WHERE inventory_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  5,
  'Ledger reconciliation brings the net movement total into agreement'
);

SELECT extensions.throws_ok(
  $SELECT public.record_inventory_reconciliation(
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'Repeated reconciliation should not add another baseline.'
  )$,
  'P0001',
  'Inventory is already reconciled',
  'A second reconciliation is rejected once the balances agree'
);

RESET ROLE;

SELECT * FROM extensions.finish();

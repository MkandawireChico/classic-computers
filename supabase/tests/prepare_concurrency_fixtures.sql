-- Local-only fixtures for the eight two-session concurrency runner cases.
-- Run once after a fresh disposable local Supabase reset and after all nine
-- proposed migrations have been reviewed and applied locally.
-- NEVER run against the hosted development project or production.
--
-- Run as the local postgres role:
--   bash supabase/tests/prepare_concurrency_fixtures.sh
--
-- This script commits synthetic rows because the race runner opens separate
-- sessions. Re-run only after another local db reset.

BEGIN;

DO $$
DECLARE
  missing_permissions text;
BEGIN
  SELECT string_agg(required.key, ', ')
    INTO missing_permissions
    FROM (VALUES
      ('inventory.write'),
      ('rentals.write'),
      ('repairs.write'),
      ('users.manage')
    ) AS required(key)
   WHERE NOT EXISTS (
     SELECT 1 FROM public.permissions p WHERE p.key = required.key
   );

  IF missing_permissions IS NOT NULL THEN
    RAISE EXCEPTION 'Missing required permission seeds: %', missing_permissions;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.roles WHERE name = 'admin') THEN
    RAISE EXCEPTION 'The local database must contain the admin role';
  END IF;
END;
$$;

-- Dedicated least-privilege roles.
INSERT INTO public.roles (id, name, description) VALUES
('a1000000-0000-4000-8000-000000000001', 'race_inventory_writer', 'Local concurrency fixture'),
('a1000000-0000-4000-8000-000000000002', 'race_rental_writer', 'Local concurrency fixture'),
('a1000000-0000-4000-8000-000000000003', 'race_repair_writer', 'Local concurrency fixture'),
('a1000000-0000-4000-8000-000000000004', 'race_user_manager', 'Local concurrency fixture');

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT mapping.role_id, p.id
FROM (VALUES
  ('a1000000-0000-4000-8000-000000000001'::uuid, 'inventory.write'),
  ('a1000000-0000-4000-8000-000000000002'::uuid, 'rentals.write'),
  ('a1000000-0000-4000-8000-000000000002'::uuid, 'inventory.write'),
  ('a1000000-0000-4000-8000-000000000003'::uuid, 'repairs.write'),
  ('a1000000-0000-4000-8000-000000000003'::uuid, 'inventory.write'),
  ('a1000000-0000-4000-8000-000000000004'::uuid, 'users.manage')
) AS mapping(role_id, permission_key)
JOIN public.permissions p ON p.key = mapping.permission_key;

-- Synthetic users only. These accounts have no real email addresses.
INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
('a2000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'race-inventory@example.invalid', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Race Inventory User"}'::jsonb, now(), now()),
('a2000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'race-rental@example.invalid', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Race Rental User"}'::jsonb, now(), now()),
('a2000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'race-repair@example.invalid', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Race Repair User"}'::jsonb, now(), now()),
('a2000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'race-operator@example.invalid', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Race Operator"}'::jsonb, now(), now()),
('a2000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'race-admin-a@example.invalid', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Race Admin A"}'::jsonb, now(), now()),
('a2000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'race-admin-b@example.invalid', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Race Admin B"}'::jsonb, now(), now());

INSERT INTO public.user_roles (user_id, role_id) VALUES
('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001'),
('a2000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002'),
('a2000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000003'),
('a2000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000004');

-- Each workflow receives independent product/inventory fixtures so the
-- starting conditions of one race never contaminate another.
INSERT INTO public.categories (id, name, slug) VALUES
('a3000000-0000-4000-8000-000000000001', 'Concurrency Test Fixtures', 'concurrency-test-fixtures');

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES
('a4000000-0000-4000-8000-000000000001', 'RACE-INV-001', 'race-inventory-product', 'Race Inventory Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum),
('a4000000-0000-4000-8000-000000000002', 'RACE-PAY-001', 'race-payment-product', 'Race Payment Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum),
('a4000000-0000-4000-8000-000000000003', 'RACE-CHG-001', 'race-charge-product', 'Race Charge Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum),
('a4000000-0000-4000-8000-000000000004', 'RACE-OUT-001', 'race-checkout-product', 'Race Checkout Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum),
('a4000000-0000-4000-8000-000000000005', 'RACE-RET-001', 'race-return-product', 'Race Return Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum),
('a4000000-0000-4000-8000-000000000006', 'RACE-CND-001', 'race-condition-product', 'Race Condition Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum),
('a4000000-0000-4000-8000-000000000007', 'RACE-RPR-001', 'race-repair-product', 'Race Repair Product', 'a3000000-0000-4000-8000-000000000001', 'laptop'::public.product_type_enum, 100, 'draft'::public.product_status_enum);

INSERT INTO public.inventory (
  id, product_id, quantity_on_hand, quantity_reserved, low_stock_threshold, status
) VALUES
('a5000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 1, 0, 1, 'in_stock'::public.inventory_status_enum),
('a5000000-0000-4000-8000-000000000004', 'a4000000-0000-4000-8000-000000000004', 1, 0, 1, 'in_stock'::public.inventory_status_enum),
('a5000000-0000-4000-8000-000000000005', 'a4000000-0000-4000-8000-000000000005', 0, 0, 1, 'out_of_stock'::public.inventory_status_enum),
('a5000000-0000-4000-8000-000000000006', 'a4000000-0000-4000-8000-000000000006', 1, 0, 1, 'in_stock'::public.inventory_status_enum),
('a5000000-0000-4000-8000-000000000007', 'a4000000-0000-4000-8000-000000000007', 0, 0, 1, 'out_of_stock'::public.inventory_status_enum);

INSERT INTO public.rental_products (id, product_id, daily_rate, deposit_amount, is_available) VALUES
('a6000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000002', 10, 20, true),
('a6000000-0000-4000-8000-000000000002', 'a4000000-0000-4000-8000-000000000003', 10, 20, true),
('a6000000-0000-4000-8000-000000000003', 'a4000000-0000-4000-8000-000000000004', 10, 20, true),
('a6000000-0000-4000-8000-000000000004', 'a4000000-0000-4000-8000-000000000005', 10, 20, true),
('a6000000-0000-4000-8000-000000000005', 'a4000000-0000-4000-8000-000000000006', 10, 20, true);

INSERT INTO public.rental_bookings (
  id, rental_product_id, guest_name, guest_phone, start_date, end_date, quantity, status, total_charge
) VALUES
('a7000000-0000-4000-8000-000000000001', 'a6000000-0000-4000-8000-000000000001', 'Race Payment Guest', '0000000001', current_date + 1, current_date + 2, 1, 'approved'::public.rental_status_enum, 100),
('a7000000-0000-4000-8000-000000000002', 'a6000000-0000-4000-8000-000000000002', 'Race Charge Guest', '0000000002', current_date + 1, current_date + 2, 1, 'approved'::public.rental_status_enum, 100),
('a7000000-0000-4000-8000-000000000003', 'a6000000-0000-4000-8000-000000000003', 'Race Checkout Guest', '0000000003', current_date + 1, current_date + 2, 1, 'ready'::public.rental_status_enum, 20),
('a7000000-0000-4000-8000-000000000004', 'a6000000-0000-4000-8000-000000000004', 'Race Return Guest', '0000000004', current_date + 1, current_date + 2, 1, 'active'::public.rental_status_enum, 20),
('a7000000-0000-4000-8000-000000000005', 'a6000000-0000-4000-8000-000000000005', 'Race Condition Guest', '0000000005', current_date + 1, current_date + 2, 1, 'ready'::public.rental_status_enum, 20);

-- Condition reports are inserted under the synthetic rental user's JWT so
-- the report trigger and RLS policies exercise the same permission path.
SELECT set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000002', true);
SET LOCAL ROLE authenticated;
INSERT INTO public.rental_condition_reports (booking_id, event_type, condition, notes) VALUES
('a7000000-0000-4000-8000-000000000003', 'checkout', 'good', 'Prepared checkout condition'),
('a7000000-0000-4000-8000-000000000004', 'return', 'good', 'Prepared return condition');
RESET ROLE;

INSERT INTO public.repair_tickets (
  id, ticket_number, guest_name, guest_phone, device_type, problem_description, status
) VALUES (
  'a8000000-0000-4000-8000-000000000001',
  'RACE-REPAIR-001',
  'Race Repair Guest',
  '0000000006',
  'Laptop',
  'Local concurrency fixture',
  'in_progress'::public.repair_status_enum
);

INSERT INTO public.repair_parts (
  id, ticket_id, part_name, cost, quantity, product_id
) VALUES (
  'a9000000-0000-4000-8000-000000000001',
  'a8000000-0000-4000-8000-000000000001',
  'Race Test Component',
  10,
  1,
  'a4000000-0000-4000-8000-000000000007'
);

INSERT INTO public.inventory_movements (
  id, inventory_id, movement_type, quantity_delta, reference_type, reference_id, note
) VALUES (
  'aa000000-0000-4000-8000-000000000001',
  'a5000000-0000-4000-8000-000000000007',
  'adjustment'::public.movement_type_enum,
  -1,
  'repair_part',
  'a9000000-0000-4000-8000-000000000001',
  'Prepared original repair-part stock deduction'
);

UPDATE public.repair_parts
   SET inventory_movement_id = 'aa000000-0000-4000-8000-000000000001'
 WHERE id = 'a9000000-0000-4000-8000-000000000001';

-- Keep precisely the two synthetic target administrators in this disposable
-- database so the global last-admin invariant is deterministic.
INSERT INTO public.user_roles (user_id, role_id)
SELECT u.id, r.id
FROM public.roles r
CROSS JOIN (VALUES
  ('a2000000-0000-4000-8000-000000000005'::uuid),
  ('a2000000-0000-4000-8000-000000000006'::uuid)
) AS u(id)
WHERE r.name = 'admin';

DELETE FROM public.user_roles ur
USING public.roles r
WHERE ur.role_id = r.id
  AND r.name = 'admin'
  AND ur.user_id NOT IN (
    'a2000000-0000-4000-8000-000000000005'::uuid,
    'a2000000-0000-4000-8000-000000000006'::uuid
  );


-- Fail closed if any fixture is incomplete or the local admin invariant is
-- not isolated as expected. Any exception rolls the entire setup transaction back.
DO $fixture_check$
BEGIN
  IF (
    SELECT count(*) FROM auth.users
    WHERE id IN (
      'a2000000-0000-4000-8000-000000000001'::uuid,
      'a2000000-0000-4000-8000-000000000002'::uuid,
      'a2000000-0000-4000-8000-000000000003'::uuid,
      'a2000000-0000-4000-8000-000000000004'::uuid,
      'a2000000-0000-4000-8000-000000000005'::uuid,
      'a2000000-0000-4000-8000-000000000006'::uuid
    )
  ) <> 6 THEN
    RAISE EXCEPTION 'Concurrency fixture users are incomplete';
  END IF;

  IF (SELECT count(*) FROM public.rental_bookings
      WHERE id BETWEEN 'a7000000-0000-4000-8000-000000000001'::uuid
                   AND 'a7000000-0000-4000-8000-000000000005'::uuid) <> 5 THEN
    RAISE EXCEPTION 'Expected five independent rental bookings';
  END IF;

  IF (SELECT count(*) FROM public.rental_condition_reports
      WHERE booking_id IN (
        'a7000000-0000-4000-8000-000000000003'::uuid,
        'a7000000-0000-4000-8000-000000000004'::uuid
      )) <> 2 THEN
    RAISE EXCEPTION 'Checkout/return condition fixtures are incomplete';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.rental_condition_reports
    WHERE booking_id = 'a7000000-0000-4000-8000-000000000005'::uuid
  ) THEN
    RAISE EXCEPTION 'Condition-report race fixture must start without a report';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.rental_payment_transactions
    WHERE booking_id IN (
      'a7000000-0000-4000-8000-000000000001'::uuid,
      'a7000000-0000-4000-8000-000000000002'::uuid
    )
  ) THEN
    RAISE EXCEPTION 'Payment race fixtures must start without payment rows';
  END IF;

  IF (SELECT quantity_on_hand FROM public.inventory
      WHERE id = 'a5000000-0000-4000-8000-000000000001'::uuid) IS DISTINCT FROM 1
     OR (SELECT quantity_on_hand FROM public.inventory
         WHERE id = 'a5000000-0000-4000-8000-000000000004'::uuid) IS DISTINCT FROM 1
     OR (SELECT quantity_on_hand FROM public.inventory
         WHERE id = 'a5000000-0000-4000-8000-000000000005'::uuid) IS DISTINCT FROM 0
     OR (SELECT quantity_on_hand FROM public.inventory
         WHERE id = 'a5000000-0000-4000-8000-000000000006'::uuid) IS DISTINCT FROM 1
     OR (SELECT quantity_on_hand FROM public.inventory
         WHERE id = 'a5000000-0000-4000-8000-000000000007'::uuid) IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'One or more inventory fixture quantities are incorrect';
  END IF;

  IF (SELECT count(*) FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE r.name = 'admin') <> 2 THEN
    RAISE EXCEPTION 'Last-admin fixture must contain exactly two administrators';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.repair_parts
    WHERE id = 'a9000000-0000-4000-8000-000000000001'::uuid
      AND inventory_movement_id = 'aa000000-0000-4000-8000-000000000001'::uuid
  ) THEN
    RAISE EXCEPTION 'Repair-part fixture is missing its linked original stock deduction';
  END IF;
END;
$fixture_check$;

COMMIT;

-- IDs supplied to run_two_session_race.sh.
SELECT 'INVENTORY_USER_ID' AS variable, 'a2000000-0000-4000-8000-000000000001' AS value
UNION ALL SELECT 'INVENTORY_ID', 'a5000000-0000-4000-8000-000000000001'
UNION ALL SELECT 'MOVEMENT_A_ID', 'ab000000-0000-4000-8000-000000000001'
UNION ALL SELECT 'MOVEMENT_B_ID', 'ab000000-0000-4000-8000-000000000002'
UNION ALL SELECT 'RENTAL_USER_ID', 'a2000000-0000-4000-8000-000000000002'
UNION ALL SELECT 'PAYMENT_BOOKING_ID', 'a7000000-0000-4000-8000-000000000001'
UNION ALL SELECT 'CHARGE_BOOKING_ID', 'a7000000-0000-4000-8000-000000000002'
UNION ALL SELECT 'CHECKOUT_BOOKING_ID', 'a7000000-0000-4000-8000-000000000003'
UNION ALL SELECT 'CHECKOUT_INVENTORY_ID', 'a5000000-0000-4000-8000-000000000004'
UNION ALL SELECT 'RETURN_BOOKING_ID', 'a7000000-0000-4000-8000-000000000004'
UNION ALL SELECT 'RETURN_INVENTORY_ID', 'a5000000-0000-4000-8000-000000000005'
UNION ALL SELECT 'CONDITION_BOOKING_ID', 'a7000000-0000-4000-8000-000000000005'
UNION ALL SELECT 'CONDITION_INVENTORY_ID', 'a5000000-0000-4000-8000-000000000006'
UNION ALL SELECT 'REPAIR_USER_ID', 'a2000000-0000-4000-8000-000000000003'
UNION ALL SELECT 'PART_ID', 'a9000000-0000-4000-8000-000000000001'
UNION ALL SELECT 'TICKET_ID', 'a8000000-0000-4000-8000-000000000001'
UNION ALL SELECT 'REPAIR_INVENTORY_ID', 'a5000000-0000-4000-8000-000000000007'
UNION ALL SELECT 'OPERATOR_USER_ID', 'a2000000-0000-4000-8000-000000000004'
UNION ALL SELECT 'ADMIN_A_USER_ID', 'a2000000-0000-4000-8000-000000000005'
UNION ALL SELECT 'ADMIN_B_USER_ID', 'a2000000-0000-4000-8000-000000000006'
UNION ALL SELECT 'ADMIN_ROLE_ID', (SELECT id::text FROM public.roles WHERE name = 'admin')
UNION ALL SELECT 'MOVEMENT_ID_RACE_A', 'ab000000-0000-4000-8000-000000000001'
UNION ALL SELECT 'MOVEMENT_ID_RACE_B', 'ab000000-0000-4000-8000-000000000002';

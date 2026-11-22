-- Transactional rental lifecycle and inventory behavior tests.
-- Run only against the disposable local Supabase database after migrations.
-- Synthetic fixtures are rolled back by the pgTAP transaction.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(10);

SET LOCAL request.jwt.claim.sub = '12121212-1212-4212-8212-121212121212';

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  '12121212-1212-4212-8212-121212121212',
  'authenticated', 'authenticated',
  'rental-test-user@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Rental Test User"}'::jsonb,
  now(), now()
);

INSERT INTO public.roles (id, name, description)
VALUES (
  '23232323-2323-4323-8323-232323232323',
  'pgTAP Rental Lifecycle Writer',
  'Disposable role for local rental lifecycle tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '23232323-2323-4323-8323-232323232323'::uuid, p.id
FROM public.permissions p
WHERE p.key IN ('rentals.write', 'inventory.write', 'inventory.read');

INSERT INTO public.user_roles (user_id, role_id)
VALUES (
  '12121212-1212-4212-8212-121212121212',
  '23232323-2323-4323-8323-232323232323'
);

INSERT INTO public.categories (id, name, slug)
VALUES (
  '34343434-3434-4434-8434-343434343434',
  'pgTAP Rental Test',
  'pgtap-rental-test'
);

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  '45454545-4545-4454-8454-454545454545',
  'PGTAP-RENT-001',
  'pgtap-rental-test-product',
  'Disposable Rental Test Product',
  '34343434-3434-4434-8434-343434343434',
  'laptop'::public.product_type_enum,
  100,
  'draft'::public.product_status_enum
);

INSERT INTO public.inventory (
  id, product_id, quantity_on_hand, quantity_reserved,
  low_stock_threshold, status, created_at, updated_at
) VALUES (
  '56565656-5656-4565-8565-565656565656',
  '45454545-4545-4454-8454-454545454545',
  2, 0, 1, 'in_stock'::public.inventory_status_enum, now(), now()
);

INSERT INTO public.rental_products (
  id, product_id, daily_rate, deposit_amount, is_available
) VALUES (
  '67676767-6767-4676-8676-676767676767',
  '45454545-4545-4454-8454-454545454545',
  10, 20, true
);

INSERT INTO public.rental_bookings (
  id, rental_product_id, guest_name, guest_phone,
  start_date, end_date, quantity, status, total_charge
) VALUES (
  '78787878-7878-4787-8787-787878787878',
  '67676767-6767-4676-8676-676767676767',
  'Disposable Rental Customer',
  '0000000000',
  current_date,
  current_date + 1,
  1,
  'requested'::public.rental_status_enum,
  20
);

SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok(
  $$SELECT public.update_rental_status_atomic(
    '78787878-7878-4787-8787-787878787878'::uuid,
    'approved'::public.rental_status_enum
  )$$,
  'Requested rental can be approved'
);

SELECT extensions.lives_ok(
  $$SELECT public.update_rental_status_atomic(
    '78787878-7878-4787-8787-787878787878'::uuid,
    'ready'::public.rental_status_enum
  )$$,
  'Approved rental can be marked ready'
);

SELECT extensions.throws_ok(
  $$SELECT public.update_rental_status_atomic(
    '78787878-7878-4787-8787-787878787878'::uuid,
    'active'::public.rental_status_enum
  )$$,
  'P0001',
  'Record the equipment checkout condition before changing this rental status',
  'Checkout is rejected until a checkout condition report exists'
);

SELECT extensions.lives_ok(
  $$INSERT INTO public.rental_condition_reports (
    booking_id, event_type, condition, notes
  ) VALUES (
    '78787878-7878-4787-8787-787878787878',
    'checkout',
    'good',
    'Disposable checkout inspection'
  )$$,
  'Checkout condition report is accepted while rental is ready'
);

SELECT extensions.lives_ok(
  $$SELECT public.update_rental_status_atomic(
    '78787878-7878-4787-8787-787878787878'::uuid,
    'active'::public.rental_status_enum
  )$$,
  'Rental checkout activates the booking'
);

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = '56565656-5656-4565-8565-565656565656'::uuid),
  1,
  'Checkout decrements on-hand inventory by the booking quantity'
);

SELECT extensions.throws_ok(
  $$SELECT public.update_rental_status_atomic(
    '78787878-7878-4787-8787-787878787878'::uuid,
    'active'::public.rental_status_enum
  )$$,
  'P0001',
  'Cannot move from "active" to "active"',
  'Repeated checkout is rejected and cannot deduct stock twice'
);

SELECT extensions.lives_ok(
  $$INSERT INTO public.rental_condition_reports (
    booking_id, event_type, condition, notes
  ) VALUES (
    '78787878-7878-4787-8787-787878787878',
    'return',
    'good',
    'Disposable return inspection'
  )$$,
  'Return condition report is accepted while rental is active'
);

SELECT extensions.lives_ok(
  $$SELECT public.update_rental_status_atomic(
    '78787878-7878-4787-8787-787878787878'::uuid,
    'returned'::public.rental_status_enum
  )$$,
  'Rental return completes the booking'
);

SELECT extensions.is(
  (SELECT quantity_on_hand FROM public.inventory
   WHERE id = '56565656-5656-4565-8565-565656565656'::uuid),
  2,
  'Return restores the checked-out inventory quantity'
);

RESET ROLE;

SELECT * FROM extensions.finish();

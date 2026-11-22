-- Transactional rental payment/charge behavior tests.
-- Run only against the disposable local Supabase database after migrations.
-- These assertions test transaction behavior in one session. They do not
-- substitute for the two-session concurrency protocol in CONCURRENCY_TEST_PLAN.md.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(9);

SET LOCAL request.jwt.claim.sub = '13131313-1313-4313-8313-131313131313';

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  '13131313-1313-4313-8313-131313131313',
  'authenticated', 'authenticated',
  'rental-charge-test-user@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Rental Charge Test User"}'::jsonb,
  now(), now()
);

INSERT INTO public.roles (id, name, description)
VALUES (
  '24242424-2424-4424-8424-242424242424',
  'pgTAP Rental Charge Writer',
  'Disposable role for local rental payment/charge tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '24242424-2424-4424-8424-242424242424'::uuid, p.id
FROM public.permissions p
WHERE p.key IN ('rentals.write', 'rentals.read');

INSERT INTO public.user_roles (user_id, role_id)
VALUES (
  '13131313-1313-4313-8313-131313131313',
  '24242424-2424-4424-8424-242424242424'
);

INSERT INTO public.categories (id, name, slug)
VALUES (
  '35353535-3535-4535-8535-353535353535',
  'pgTAP Rental Charge Test',
  'pgtap-rental-charge-test'
);

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) VALUES (
  '46464646-4646-4646-8464-464646464646',
  'PGTAP-RENT-CHARGE-001',
  'pgtap-rental-charge-test-product',
  'Disposable Rental Charge Test Product',
  '35353535-3535-4535-8535-353535353535',
  'laptop'::public.product_type_enum,
  100,
  'draft'::public.product_status_enum
);

INSERT INTO public.rental_products (
  id, product_id, daily_rate, deposit_amount, is_available
) VALUES (
  '68686868-6868-4686-8686-686868686868',
  '46464646-4646-4646-8464-464646464646',
  10, 20, true
);

INSERT INTO public.rental_bookings (
  id, rental_product_id, guest_name, guest_phone,
  start_date, end_date, quantity, status, total_charge
) VALUES (
  '79797979-7979-4797-8797-797979797979',
  '68686868-6868-4686-8686-686868686868',
  'Disposable Rental Charge Customer',
  '0000000001',
  current_date,
  current_date + 1,
  1,
  'approved'::public.rental_status_enum,
  100
);

SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok(
  $$INSERT INTO public.rental_payment_transactions (
    booking_id, transaction_type, provider, amount, provider_reference
  ) VALUES (
    '79797979-7979-4797-8797-797979797979',
    'payment', 'pgTAP', 60, 'pgtap-rental-charge-payment-001'
  )$$,
  'A valid rental payment is recorded against the agreed charge'
);

SELECT extensions.throws_ok(
  $$SELECT public.set_rental_charge(
    '79797979-7979-4797-8797-797979797979'::uuid, 50
  )$$,
  'P0001',
  'Agreed charge cannot be lower than verified funds already received',
  'Charge reduction below verified payments is rejected'
);

SELECT extensions.is(
  (SELECT total_charge FROM public.rental_bookings
   WHERE id = '79797979-7979-4797-8797-797979797979'::uuid),
  100::numeric,
  'Rejected charge reduction leaves the agreed charge unchanged'
);

SELECT extensions.lives_ok(
  $$SELECT public.set_rental_charge(
    '79797979-7979-4797-8797-797979797979'::uuid, 80
  )$$,
  'Charge can be reduced while remaining above verified payments'
);

SELECT extensions.is(
  (SELECT total_charge FROM public.rental_bookings
   WHERE id = '79797979-7979-4797-8797-797979797979'::uuid),
  80::numeric,
  'Successful charge update persists the new amount'
);

SELECT extensions.lives_ok(
  $$INSERT INTO public.rental_payment_transactions (
    booking_id, transaction_type, provider, amount, provider_reference
  ) VALUES (
    '79797979-7979-4797-8797-797979797979',
    'refund', 'pgTAP', 20, 'pgtap-rental-charge-refund-001'
  )$$,
  'A valid refund is recorded against previously received funds'
);

SELECT extensions.lives_ok(
  $$SELECT public.set_rental_charge(
    '79797979-7979-4797-8797-797979797979'::uuid, 40
  )$$,
  'Charge can equal net verified funds after a refund'
);

SELECT extensions.is(
  (SELECT total_charge FROM public.rental_bookings
   WHERE id = '79797979-7979-4797-8797-797979797979'::uuid),
  40::numeric,
  'Charge update uses payments less refunds when calculating the net balance'
);

SELECT extensions.throws_ok(
  $$SELECT public.set_rental_charge(
    '79797979-7979-4797-8797-797979797979'::uuid, 39.99
  )$$,
  'P0001',
  'Agreed charge cannot be lower than verified funds already received',
  'Charge below net verified funds after refund is rejected'
);

RESET ROLE;

SELECT * FROM extensions.finish();

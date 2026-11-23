-- Order and rental invoice payment synchronization integration tests.
-- Run on a disposable local Supabase database after applying all migrations.
-- Covers historical imports, future mirrors and idempotent invoice issuance.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT extensions.plan(10);

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  '12121212-1212-4212-8212-121212121212',
  'authenticated', 'authenticated',
  'invoice-sync-writer@example.invalid', '',
  now(), '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Invoice Sync Writer"}'::jsonb, now(), now()
);

INSERT INTO public.roles (id, name, description) VALUES (
  '13131313-1313-4313-8313-131313131313',
  'pgTAP Invoice Sync Writer',
  'Temporary role for invoice synchronization integration tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '13131313-1313-4313-8313-131313131313'::uuid, p.id
FROM public.permissions p
WHERE p.key IN ('orders.read', 'orders.write', 'rentals.read', 'rentals.write');

INSERT INTO public.user_roles (user_id, role_id) VALUES (
  '12121212-1212-4212-8212-121212121212',
  '13131313-1313-4313-8313-131313131313'
);

-- Create minimal source records and historical payments as the trusted role.
SET LOCAL request.jwt.claim.role = 'service_role';
SET LOCAL ROLE service_role;

INSERT INTO public.categories (id, name, slug) VALUES (
  '14141414-1414-4414-8414-141414141414',
  'Invoice Sync Test', 'invoice-sync-test'
);

INSERT INTO public.products (
  id, sku, slug, name, category_id, product_type, condition, base_price, status
) VALUES (
  '15151515-1515-4515-8515-151515151515',
  'SYNC-TEST-001', 'invoice-sync-test-product', 'Invoice Sync Test Product',
  '14141414-1414-4414-8414-141414141414',
  'accessory', 'new', 1000, 'published'
);

INSERT INTO public.orders (
  id, order_number, guest_name, guest_phone, guest_email,
  subtotal, discount_total, total, currency, payment_method,
  payment_status, order_status, fulfillment_type
) VALUES (
  '16161616-1616-4616-8616-161616161616',
  'SYNC-ORDER-001', 'Invoice Sync Customer', '+265000000001',
  'invoice-sync@example.invalid',
  1000, 0, 1000, 'MWK', 'bank_transfer',
  'unpaid', 'pending', 'pickup'
);

INSERT INTO public.order_items (
  id, order_id, product_id, product_name_snapshot, sku_snapshot,
  unit_price, quantity, discount_amount, line_total
) VALUES (
  '17171717-1717-4717-8717-171717171717',
  '16161616-1616-4616-8616-161616161616',
  '15151515-1515-4515-8515-151515151515',
  'Invoice Sync Test Product', 'SYNC-TEST-001', 1000, 1, 0, 1000
);

INSERT INTO public.rental_products (
  id, product_id, daily_rate, is_available
) VALUES (
  '18181818-1818-4818-8818-181818181818',
  '15151515-1515-4515-8515-151515151515', 100, true
);

INSERT INTO public.rental_bookings (
  id, rental_product_id, guest_name, guest_phone, guest_email,
  start_date, end_date, quantity, status, total_charge
) VALUES (
  '19191919-1919-4919-8919-191919191919',
  '18181818-1818-4818-8818-181818181818',
  'Invoice Sync Rental Customer', '+265000000002',
  'rental-sync@example.invalid',
  current_date, current_date + 2, 1, 'approved', 500
);

RESET ROLE;
SET LOCAL request.jwt.claim.role = 'authenticated';
SET LOCAL request.jwt.claim.sub = '12121212-1212-4212-8212-121212121212';
SET LOCAL ROLE authenticated;

INSERT INTO public.order_payment_transactions (
  id, order_id, transaction_type, provider, amount, currency, provider_reference
) VALUES (
  '20202020-2020-4020-8020-202020202020',
  '16161616-1616-4616-8616-161616161616',
  'payment', 'Sync Test Bank', 100, 'MWK', 'SYNC-ORDER-HIST-001'
);

INSERT INTO public.rental_payment_transactions (
  id, booking_id, transaction_type, provider, amount, currency, provider_reference
) VALUES (
  '21212121-2121-4121-8121-212121212121',
  '19191919-1919-4919-8919-191919191919',
  'payment', 'Sync Test Bank', 100, 'MWK', 'SYNC-RENTAL-HIST-001'
);

-- Issuing each invoice imports its historical payment exactly once.
SELECT * FROM public.issue_order_invoice('16161616-1616-4616-8616-161616161616');
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_documents
   WHERE source_type = 'order' AND source_id = '16161616-1616-4616-8616-161616161616'::uuid
     AND document_type = 'invoice'),
  1,
  'Order invoice issuance creates exactly one invoice'
);
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'order' AND d.source_id = '16161616-1616-4616-8616-161616161616'::uuid),
  1,
  'Order invoice imports its historical payment once'
);

-- A later verified source payment is mirrored once, and retrying invoice
-- issuance does not duplicate either imported or mirrored transactions.
INSERT INTO public.order_payment_transactions (
  order_id, transaction_type, provider, amount, currency, provider_reference
) VALUES (
  '16161616-1616-4616-8616-161616161616',
  'payment', 'Sync Test Bank', 50, 'MWK', 'SYNC-ORDER-FUTURE-001'
);
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'order' AND d.source_id = '16161616-1616-4616-8616-161616161616'::uuid),
  2,
  'A future order payment is mirrored into the invoice once'
);
INSERT INTO public.order_payment_transactions (
  order_id, transaction_type, provider, amount, currency, provider_reference
) VALUES (
  '16161616-1616-4616-8616-161616161616',
  'refund', 'Sync Test Bank', 25, 'MWK', 'SYNC-ORDER-FUTURE-REFUND-001'
);
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'order' AND d.source_id = '16161616-1616-4616-8616-161616161616'::uuid),
  3,
  'A future order refund is mirrored into the invoice once'
);
SELECT * FROM public.issue_order_invoice('16161616-1616-4616-8616-161616161616');
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'order' AND d.source_id = '16161616-1616-4616-8616-161616161616'::uuid),
  3,
  'Retrying order invoice issuance does not duplicate transactions'
);

SELECT * FROM public.issue_rental_invoice('19191919-1919-4919-8919-191919191919');
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_documents
   WHERE source_type = 'rental' AND source_id = '19191919-1919-4919-8919-191919191919'::uuid
     AND document_type = 'invoice'),
  1,
  'Rental invoice issuance creates exactly one invoice'
);
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'rental' AND d.source_id = '19191919-1919-4919-8919-191919191919'::uuid),
  1,
  'Rental invoice imports its historical payment once'
);

INSERT INTO public.rental_payment_transactions (
  booking_id, transaction_type, provider, amount, currency, provider_reference
) VALUES (
  '19191919-1919-4919-8919-191919191919',
  'payment', 'Sync Test Bank', 50, 'MWK', 'SYNC-RENTAL-FUTURE-001'
);
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'rental' AND d.source_id = '19191919-1919-4919-8919-191919191919'::uuid),
  2,
  'A future rental payment is mirrored into the invoice once'
);
INSERT INTO public.rental_payment_transactions (
  booking_id, transaction_type, provider, amount, currency, provider_reference
) VALUES (
  '19191919-1919-4919-8919-191919191919',
  'refund', 'Sync Test Bank', 25, 'MWK', 'SYNC-RENTAL-FUTURE-REFUND-001'
);
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'rental' AND d.source_id = '19191919-1919-4919-8919-191919191919'::uuid),
  3,
  'A future rental refund is mirrored into the invoice once'
);
SELECT * FROM public.issue_rental_invoice('19191919-1919-4919-8919-191919191919');
SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions t
   JOIN public.business_documents d ON d.id = t.document_id
   WHERE d.source_type = 'rental' AND d.source_id = '19191919-1919-4919-8919-191919191919'::uuid),
  3,
  'Retrying rental invoice issuance does not duplicate transactions'
);

SELECT * FROM extensions.finish();

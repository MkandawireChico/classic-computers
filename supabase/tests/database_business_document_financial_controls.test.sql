-- Financial controls for business-document invoices.
-- Run on a disposable local Supabase database after applying all migrations.
-- Covers numbering, invoice arithmetic, payment/refund limits and source-scoped reads.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT extensions.plan(20);

SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'authenticated', 'authenticated',
  'financial-controls-writer@example.invalid', '',
  now(), '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Financial Controls Writer"}'::jsonb, now(), now()
),
(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'authenticated', 'authenticated',
  'financial-controls-reader@example.invalid', '',
  now(), '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Orders Read Only"}'::jsonb, now(), now()
);

INSERT INTO public.roles (id, name, description) VALUES
(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'pgTAP Financial Writer',
  'Temporary role for invoice financial-control tests'
),
(
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'pgTAP Orders Reader',
  'Temporary orders-only reader for invoice permission tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid, p.id
FROM public.permissions p
WHERE p.key IN (
  'orders.read', 'orders.write',
  'repairs.read', 'repairs.write',
  'rentals.read', 'rentals.write'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid, p.id
FROM public.permissions p
WHERE p.key = 'orders.read';

INSERT INTO public.user_roles (user_id, role_id) VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd');

-- Seed an order invoice and a rental invoice as the trusted database role.
SET LOCAL request.jwt.claim.role = 'service_role';
SET LOCAL ROLE service_role;

INSERT INTO public.business_documents (
  id, document_type, document_number, source_type, source_id,
  customer_name, currency, status, subtotal, discount_amount,
  discount_reason, vat_rate, ppda_rate
) VALUES
(
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'invoice', 0, 'order',
  '11111111-1111-4111-8111-111111111111',
  'Financial Test Order Customer', 'MWK', 'draft',
  1000, 100, 'Checkout discount', 17.5, 1
),
(
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'invoice', 0, 'rental',
  '22222222-2222-4222-8222-222222222222',
  'Financial Test Rental Customer', 'MWK', 'draft',
  500, 0, null, 0, 0
);

INSERT INTO public.business_document_items (
  document_id, description, quantity, unit_price, line_total, sort_order
) VALUES
(
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'Checkout item', 2, 500, 1000, 0
),
(
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'Rental item', 1, 500, 500, 0
);

UPDATE public.business_documents SET status = 'issued'
WHERE id IN (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'ffffffff-ffff-4fff-8fff-ffffffffffff'
);

INSERT INTO public.business_document_transactions (
  document_id, transaction_type, amount, currency, provider,
  provider_reference, provider_checked
) VALUES (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'payment', 100, 'MWK', 'Rental Test Bank',
  'FINANCIAL-TEST-RENTAL-PAYMENT-001', true
);

RESET ROLE;
SET LOCAL request.jwt.claim.role = 'authenticated';
SET LOCAL ROLE authenticated;

SELECT extensions.ok(
  (SELECT document_number > 0 FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  'Invoice number zero is replaced by the invoice sequence'
);

SELECT extensions.is(
  (SELECT subtotal FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  1000::numeric,
  'Issuing an invoice derives subtotal from its item lines'
);

SELECT extensions.is(
  (SELECT discount_amount FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  100::numeric,
  'Checkout discount is preserved as a separate invoice discount'
);

SELECT extensions.is(
  (SELECT vat_amount FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  0::numeric,
  'VAT remains zero even when a legacy non-zero rate is supplied'
);

SELECT extensions.is(
  (SELECT ppda_amount FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  0::numeric,
  'PPDA remains zero even when a legacy non-zero rate is supplied'
);

SELECT extensions.is(
  (SELECT grand_total FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  900::numeric,
  'Invoice total equals the checkout total after discount'
);

SELECT extensions.lives_ok(
  $INSERT INTO public.business_document_transactions (
    document_id, transaction_type, amount, currency, provider,
    provider_reference, provider_checked
  ) VALUES (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'payment', 900, 'MWK', 'Test Bank',
    'FINANCIAL-TEST-PAYMENT-001', true
  )$,
  'A verified payment up to the invoice total is accepted'
);

SELECT extensions.is(
  (SELECT status FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  'paid',
  'A full payment marks the invoice paid'
);

SELECT extensions.throws_ok(
  $INSERT INTO public.business_document_transactions (
    document_id, transaction_type, amount, currency, provider,
    provider_reference, provider_checked
  ) VALUES (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'payment', 1, 'MWK', 'Test Bank',
    'FINANCIAL-TEST-OVERPAY-001', true
  )$,
  'P0001',
  'Payment exceeds the outstanding invoice balance.',
  'An invoice cannot be overpaid'
);

SELECT extensions.lives_ok(
  $INSERT INTO public.business_document_transactions (
    document_id, transaction_type, amount, currency, provider,
    provider_reference, provider_checked
  ) VALUES (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'refund', 100, 'MWK', 'Test Bank',
    'FINANCIAL-TEST-REFUND-001', true
  )$,
  'A refund within the verified payment amount is accepted'
);

SELECT extensions.is(
  (SELECT status FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  'partially_refunded',
  'A refund updates the invoice to partially_refunded'
);

SELECT extensions.throws_ok(
  $INSERT INTO public.business_document_transactions (
    document_id, transaction_type, amount, currency, provider,
    provider_reference, provider_checked
  ) VALUES (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'payment', 1, 'MWK', 'Test Bank',
    'FINANCIAL-TEST-PAY-AFTER-REFUND', true
  )$,
  'P0001',
  'Further payments are blocked after a refund. Reconcile this invoice first.',
  'Further payments are blocked after any refund'
);

SELECT extensions.throws_ok(
  $INSERT INTO public.business_document_transactions (
    document_id, transaction_type, amount, currency, provider,
    provider_reference, provider_checked
  ) VALUES (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'refund', 901, 'MWK', 'Test Bank',
    'FINANCIAL-TEST-OVER-REFUND', true
  )$,
  'P0001',
  'Refund exceeds verified payments received.',
  'Refunds cannot exceed the remaining verified amount'
);

SELECT extensions.throws_ok(
  $INSERT INTO public.business_document_transactions (
    document_id, transaction_type, amount, currency, provider,
    provider_reference, provider_checked
  ) VALUES (
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid,
    'refund', 1, 'MWK', 'Test Bank',
    'FINANCIAL-TEST-PAYMENT-001', true
  )$,
  '23505',
  'duplicate key value violates unique constraint "business_document_transactions_provider_ref"',
  'Provider references cannot be reused across invoice transactions'
);

RESET ROLE;
SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
SET LOCAL ROLE authenticated;

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_documents
   WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  1,
  'An orders.read user can read an order invoice'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_documents
   WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid),
  0,
  'An orders.read-only user cannot read a rental invoice'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_items
   WHERE document_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  1,
  'An orders.read-only user can read order invoice lines'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_items
   WHERE document_id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid),
  0,
  'An orders.read-only user cannot read rental invoice lines'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions
   WHERE document_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid),
  2,
  'An orders.read-only user can read order invoice transactions'
);

SELECT extensions.is(
  (SELECT count(*)::integer FROM public.business_document_transactions
   WHERE document_id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid),
  0,
  'An orders.read-only user cannot read rental invoice transactions'
);

SELECT * FROM extensions.finish();

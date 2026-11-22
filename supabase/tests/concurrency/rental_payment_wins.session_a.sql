-- Session A: insert a payment, retain the booking lock, then commit.
BEGIN;
SELECT set_config('request.jwt.claim.sub', :'rental_user_id', true);
SET LOCAL ROLE authenticated;
INSERT INTO public.rental_payment_transactions (
  booking_id, transaction_type, provider, amount, provider_reference
) VALUES (
  :'booking_id'::uuid, 'payment', 'Concurrency Test', 60,
  :'payment_reference'
);
\echo SESSION_A_LOCKED
SELECT pg_sleep(:hold_seconds);
COMMIT;

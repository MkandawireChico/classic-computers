-- Database security regression contract for the Classic Computers platform.
-- Run only against the local disposable database after applying the development
-- branch migrations. This file performs catalog assertions and does not mutate
-- application data. Supabase CLI runs each pgTAP file in a rollback transaction.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(19);

-- 1. All ten mutable-search_path functions exist and have a pinned empty path.
SELECT extensions.ok(
  (
    SELECT count(*) = 10
       AND bool_and(p.proconfig @> ARRAY['search_path=""'])
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'set_updated_at',
        'generate_referral_code',
        'set_referral_code',
        'sync_inventory_status',
        'generate_order_number',
        'set_order_number',
        'generate_ticket_number',
        'generate_tracking_token',
        'set_repair_tracking_token',
        'set_rental_tracking_token'
      ])
  ),
  'All ten mutable-search_path functions use an empty search_path'
);

-- 2. Search-path hardening must not elevate the original invoker functions.
SELECT extensions.ok(
  (
    SELECT count(*) = 10 AND bool_and(NOT p.prosecdef)
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'set_updated_at',
        'generate_referral_code',
        'set_referral_code',
        'sync_inventory_status',
        'generate_order_number',
        'set_order_number',
        'generate_ticket_number',
        'generate_tracking_token',
        'set_repair_tracking_token',
        'set_rental_tracking_token'
      ])
  ),
  'Search-path remediation preserves SECURITY INVOKER'
);

-- 3. Trigger wrappers are not directly executable through the Data API.
SELECT extensions.ok(
  NOT has_function_privilege('anon', 'public.set_updated_at()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.set_updated_at()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.set_referral_code()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.set_referral_code()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.sync_inventory_status()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.sync_inventory_status()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.set_order_number()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.set_order_number()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.set_repair_tracking_token()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.set_repair_tracking_token()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.set_rental_tracking_token()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.set_rental_tracking_token()', 'EXECUTE'),
  'Six trigger wrapper functions are not directly executable by API roles'
);

-- 4. Invoker trigger/application callers retain EXECUTE on generator helpers.
SELECT extensions.ok(
  has_function_privilege('authenticated', 'public.generate_referral_code()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.generate_order_number()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.generate_ticket_number()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.generate_tracking_token()', 'EXECUTE'),
  'Generator helper grants remain available to invoker callers'
);

-- 5. Tracking tokens keep their 32-character format and use independent random values.
WITH generated AS (
  SELECT public.generate_tracking_token() AS token_a,
         public.generate_tracking_token() AS token_b
)
SELECT extensions.ok(
  length(token_a) = 32
  AND token_a ~ '^[0-9a-f]{32}
-- but lose direct execution for anon and authenticated.
SELECT extensions.ok(
  (
    SELECT count(*) = 23
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'audit_discount_change',
        'audit_inventory_adjustment',
        'audit_order_status_change',
        'audit_products',
        'audit_rental_status_change',
        'audit_repair_ticket_change',
        'audit_review_moderation',
        'audit_site_settings_change',
        'audit_student_verification_change',
        'audit_user_roles_change',
        'enqueue_admin_email_outbox',
        'enqueue_admin_review_email',
        'handle_new_user',
        'handle_referral_signup',
        'notify_customer_order_status',
        'notify_referral_status_change',
        'notify_rental_status_change',
        'notify_repair_status_change',
        'notify_student_verification_decision',
        'prevent_duplicate_review',
        'set_ticket_number',
        'sync_customer_student_status',
        'verify_review_purchase'
      ])
  ),
  'All 23 trigger-only functions remain installed'
);

SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'audit_discount_change','audit_inventory_adjustment','audit_order_status_change',
        'audit_products','audit_rental_status_change','audit_repair_ticket_change',
        'audit_review_moderation','audit_site_settings_change',
        'audit_student_verification_change','audit_user_roles_change',
        'enqueue_admin_email_outbox','enqueue_admin_review_email','handle_new_user',
        'handle_referral_signup','notify_customer_order_status',
        'notify_referral_status_change','notify_rental_status_change',
        'notify_repair_status_change','notify_student_verification_decision',
        'prevent_duplicate_review','set_ticket_number','sync_customer_student_status',
        'verify_review_purchase'
      ])
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  'Anon cannot directly execute trigger-only functions'
);

SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'audit_discount_change','audit_inventory_adjustment','audit_order_status_change',
        'audit_products','audit_rental_status_change','audit_repair_ticket_change',
        'audit_review_moderation','audit_site_settings_change',
        'audit_student_verification_change','audit_user_roles_change',
        'enqueue_admin_email_outbox','enqueue_admin_review_email','handle_new_user',
        'handle_referral_signup','notify_customer_order_status',
        'notify_referral_status_change','notify_rental_status_change',
        'notify_repair_status_change','notify_student_verification_decision',
        'prevent_duplicate_review','set_ticket_number','sync_customer_student_status',
        'verify_review_purchase'
      ])
      AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ),
  'Authenticated users cannot directly execute trigger-only functions'
);

-- 8. Permission helpers are pinned and cannot be used for anonymous probing.
SELECT extensions.ok(
  has_function_privilege('authenticated', 'public.has_permission(uuid,text)', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.has_role(uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.has_permission(uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.has_role(uuid,text)', 'EXECUTE')
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.has_permission(uuid,text)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=""']
  )
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.has_role(uuid,text)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'Permission helpers retain authenticated RLS use and reject anonymous execution'
);

-- 9. Permission helpers must reject another user's UUID even for authenticated callers.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
SELECT extensions.ok(
  NOT public.has_permission('22222222-2222-4222-8222-222222222222'::uuid, 'users.manage')
  AND NOT public.has_role('22222222-2222-4222-8222-222222222222'::uuid, 'admin'),
  'Authenticated callers cannot probe another user role or permission'
);
RESET ROLE;

-- 9. Audit logging is trigger-internal.
SELECT extensions.ok(
  NOT has_function_privilege('anon', 'public.log_audit_event(text,text,uuid,jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.log_audit_event(text,text,uuid,jsonb)', 'EXECUTE')
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.log_audit_event(text,text,uuid,jsonb)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'Audit logging cannot be forged through a direct API call'
);

-- 10. Additional reviewed RPC/trigger functions have pinned paths.
SELECT extensions.ok(
  (
    SELECT count(*) = 5 AND bool_and(p.proconfig @> ARRAY['search_path=""'])
    FROM pg_catalog.pg_proc p
    WHERE p.oid = ANY (ARRAY[
      'public.record_customer_interest_event(text,text,uuid,uuid,text,uuid,uuid,text,text,jsonb)'::regprocedure,
      'public.get_admin_customer_interest_analytics(timestamptz,timestamptz)'::regprocedure,
      'public.get_rental_available_quantity(uuid,date,date)'::regprocedure,
      'public.enqueue_admin_email_outbox()'::regprocedure,
      'public.admin_list_customers(text,date,date,text,integer,integer)'::regprocedure
    ])
  ),
  'Five additional reviewed functions use an empty search_path'
);

-- 11. Public storefront RPCs remain callable by anon.
SELECT extensions.ok(
  has_function_privilege('anon', 'public.get_rental_available_quantity(uuid,date,date)', 'EXECUTE')
  AND has_function_privilege('anon', 'public.record_customer_interest_event(text,text,uuid,uuid,text,uuid,uuid,text,text,jsonb)', 'EXECUTE'),
  'Public rental availability and validated analytics ingestion remain callable'
);

-- 12. The storefront availability view remains a narrow, security-barrier view.
SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'storefront_inventory_status'
      AND c.reloptions @> ARRAY['security_barrier=true']
      AND NOT coalesce(c.reloptions, ARRAY[]::text[]) @> ARRAY['security_invoker=true']
  ),
  'Storefront availability view retains its reviewed security-barrier design'
);

-- 13. Internal tables remain RLS protected and have no broad API policies.
SELECT extensions.ok(
  (
    SELECT count(*) = 2 AND bool_and(c.relrowsecurity)
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = ANY (ARRAY['admin_email_outbox','customer_interest_events'])
  )
  AND NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = ANY (ARRAY['admin_email_outbox','customer_interest_events'])
  ),
  'Internal outbox and interest-event tables remain RLS deny-by-default'
);

-- 14-18. Critical atomic database operations exist and are hardened.
SELECT extensions.ok(
  to_regprocedure('public.apply_inventory_movement(uuid,movement_type_enum,integer,text,uuid,text)') IS NOT NULL
  AND to_regprocedure('public.remove_repair_part(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('public.set_rental_charge(uuid,numeric)') IS NOT NULL
  AND to_regprocedure('public.update_rental_status_atomic(uuid,rental_status_enum)') IS NOT NULL
  AND to_regprocedure('public.remove_user_role_atomic(uuid,uuid)') IS NOT NULL,
  'All five critical atomic workflow RPCs are installed'
);

SELECT extensions.ok(
  (
    SELECT count(*) = 5 AND bool_and(p.prosecdef AND p.proconfig @> ARRAY['search_path=""'])
    FROM pg_catalog.pg_proc p
    WHERE p.oid = ANY (ARRAY[
      'public.apply_inventory_movement(uuid,movement_type_enum,integer,text,uuid,text)'::regprocedure,
      'public.remove_repair_part(uuid,uuid)'::regprocedure,
      'public.set_rental_charge(uuid,numeric)'::regprocedure,
      'public.update_rental_status_atomic(uuid,rental_status_enum)'::regprocedure,
      'public.remove_user_role_atomic(uuid,uuid)'::regprocedure
    ])
  ),
  'Critical atomic workflow RPCs use SECURITY DEFINER with an empty search_path'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE NOT t.tgisinternal
      AND t.tgfoid = 'public.guard_last_admin_removal()'::regprocedure
  ),
  'Last-administrator guard remains attached to a database trigger'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE NOT t.tgisinternal
      AND t.tgfoid = 'public.validate_rental_condition_report()'::regprocedure
  ),
  'Rental condition validation remains attached to a database trigger'
);

SELECT * FROM extensions.finish();

  AND token_a <> token_b,
  'Tracking tokens are 128-bit cryptographic values in the existing 32-character format'
);

-- 5-7. All 23 confirmed trigger-only SECURITY DEFINER functions remain present
-- but lose direct execution for anon and authenticated.
SELECT extensions.ok(
  (
    SELECT count(*) = 23
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'audit_discount_change',
        'audit_inventory_adjustment',
        'audit_order_status_change',
        'audit_products',
        'audit_rental_status_change',
        'audit_repair_ticket_change',
        'audit_review_moderation',
        'audit_site_settings_change',
        'audit_student_verification_change',
        'audit_user_roles_change',
        'enqueue_admin_email_outbox',
        'enqueue_admin_review_email',
        'handle_new_user',
        'handle_referral_signup',
        'notify_customer_order_status',
        'notify_referral_status_change',
        'notify_rental_status_change',
        'notify_repair_status_change',
        'notify_student_verification_decision',
        'prevent_duplicate_review',
        'set_ticket_number',
        'sync_customer_student_status',
        'verify_review_purchase'
      ])
  ),
  'All 23 trigger-only functions remain installed'
);

SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'audit_discount_change','audit_inventory_adjustment','audit_order_status_change',
        'audit_products','audit_rental_status_change','audit_repair_ticket_change',
        'audit_review_moderation','audit_site_settings_change',
        'audit_student_verification_change','audit_user_roles_change',
        'enqueue_admin_email_outbox','enqueue_admin_review_email','handle_new_user',
        'handle_referral_signup','notify_customer_order_status',
        'notify_referral_status_change','notify_rental_status_change',
        'notify_repair_status_change','notify_student_verification_decision',
        'prevent_duplicate_review','set_ticket_number','sync_customer_student_status',
        'verify_review_purchase'
      ])
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  'Anon cannot directly execute trigger-only functions'
);

SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'audit_discount_change','audit_inventory_adjustment','audit_order_status_change',
        'audit_products','audit_rental_status_change','audit_repair_ticket_change',
        'audit_review_moderation','audit_site_settings_change',
        'audit_student_verification_change','audit_user_roles_change',
        'enqueue_admin_email_outbox','enqueue_admin_review_email','handle_new_user',
        'handle_referral_signup','notify_customer_order_status',
        'notify_referral_status_change','notify_rental_status_change',
        'notify_repair_status_change','notify_student_verification_decision',
        'prevent_duplicate_review','set_ticket_number','sync_customer_student_status',
        'verify_review_purchase'
      ])
      AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ),
  'Authenticated users cannot directly execute trigger-only functions'
);

-- 8. Permission helpers are pinned and cannot be used for anonymous probing.
SELECT extensions.ok(
  has_function_privilege('authenticated', 'public.has_permission(uuid,text)', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.has_role(uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.has_permission(uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.has_role(uuid,text)', 'EXECUTE')
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.has_permission(uuid,text)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=""']
  )
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.has_role(uuid,text)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'Permission helpers retain authenticated RLS use and reject anonymous execution'
);

-- 9. Permission helpers must reject another user's UUID even for authenticated callers.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
SELECT extensions.ok(
  NOT public.has_permission('22222222-2222-4222-8222-222222222222'::uuid, 'users.manage')
  AND NOT public.has_role('22222222-2222-4222-8222-222222222222'::uuid, 'admin'),
  'Authenticated callers cannot probe another user role or permission'
);
RESET ROLE;

-- 9. Audit logging is trigger-internal.
SELECT extensions.ok(
  NOT has_function_privilege('anon', 'public.log_audit_event(text,text,uuid,jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.log_audit_event(text,text,uuid,jsonb)', 'EXECUTE')
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.log_audit_event(text,text,uuid,jsonb)'::regprocedure
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'Audit logging cannot be forged through a direct API call'
);

-- 10. Additional reviewed RPC/trigger functions have pinned paths.
SELECT extensions.ok(
  (
    SELECT count(*) = 5 AND bool_and(p.proconfig @> ARRAY['search_path=""'])
    FROM pg_catalog.pg_proc p
    WHERE p.oid = ANY (ARRAY[
      'public.record_customer_interest_event(text,text,uuid,uuid,text,uuid,uuid,text,text,jsonb)'::regprocedure,
      'public.get_admin_customer_interest_analytics(timestamptz,timestamptz)'::regprocedure,
      'public.get_rental_available_quantity(uuid,date,date)'::regprocedure,
      'public.enqueue_admin_email_outbox()'::regprocedure,
      'public.admin_list_customers(text,date,date,text,integer,integer)'::regprocedure
    ])
  ),
  'Five additional reviewed functions use an empty search_path'
);

-- 11. Public storefront RPCs remain callable by anon.
SELECT extensions.ok(
  has_function_privilege('anon', 'public.get_rental_available_quantity(uuid,date,date)', 'EXECUTE')
  AND has_function_privilege('anon', 'public.record_customer_interest_event(text,text,uuid,uuid,text,uuid,uuid,text,text,jsonb)', 'EXECUTE'),
  'Public rental availability and validated analytics ingestion remain callable'
);

-- 12. The storefront availability view remains a narrow, security-barrier view.
SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'storefront_inventory_status'
      AND c.reloptions @> ARRAY['security_barrier=true']
      AND NOT coalesce(c.reloptions, ARRAY[]::text[]) @> ARRAY['security_invoker=true']
  ),
  'Storefront availability view retains its reviewed security-barrier design'
);

-- 13. Internal tables remain RLS protected and have no broad API policies.
SELECT extensions.ok(
  (
    SELECT count(*) = 2 AND bool_and(c.relrowsecurity)
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = ANY (ARRAY['admin_email_outbox','customer_interest_events'])
  )
  AND NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = ANY (ARRAY['admin_email_outbox','customer_interest_events'])
  ),
  'Internal outbox and interest-event tables remain RLS deny-by-default'
);

-- 14-18. Critical atomic database operations exist and are hardened.
SELECT extensions.ok(
  to_regprocedure('public.apply_inventory_movement(uuid,movement_type_enum,integer,text,uuid,text)') IS NOT NULL
  AND to_regprocedure('public.remove_repair_part(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('public.set_rental_charge(uuid,numeric)') IS NOT NULL
  AND to_regprocedure('public.update_rental_status_atomic(uuid,rental_status_enum)') IS NOT NULL
  AND to_regprocedure('public.remove_user_role_atomic(uuid,uuid)') IS NOT NULL,
  'All five critical atomic workflow RPCs are installed'
);

SELECT extensions.ok(
  (
    SELECT count(*) = 5 AND bool_and(p.prosecdef AND p.proconfig @> ARRAY['search_path=""'])
    FROM pg_catalog.pg_proc p
    WHERE p.oid = ANY (ARRAY[
      'public.apply_inventory_movement(uuid,movement_type_enum,integer,text,uuid,text)'::regprocedure,
      'public.remove_repair_part(uuid,uuid)'::regprocedure,
      'public.set_rental_charge(uuid,numeric)'::regprocedure,
      'public.update_rental_status_atomic(uuid,rental_status_enum)'::regprocedure,
      'public.remove_user_role_atomic(uuid,uuid)'::regprocedure
    ])
  ),
  'Critical atomic workflow RPCs use SECURITY DEFINER with an empty search_path'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE NOT t.tgisinternal
      AND t.tgfoid = 'public.guard_last_admin_removal()'::regprocedure
  ),
  'Last-administrator guard remains attached to a database trigger'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE NOT t.tgisinternal
      AND t.tgfoid = 'public.validate_rental_condition_report()'::regprocedure
  ),
  'Rental condition validation remains attached to a database trigger'
);

SELECT * FROM extensions.finish();

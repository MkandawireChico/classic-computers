-- Database security regression contract for the Classic Computers platform.
-- Run only against the local disposable database after applying the development
-- branch migrations. The Supabase CLI wraps each pgTAP file in a rollback transaction.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(19);

-- 1. All ten advisor-flagged functions exist and pin an empty search_path.
SELECT extensions.ok((
  SELECT count(*) = 10 AND bool_and(p.proconfig @> ARRAY['search_path=""'])
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = ANY (ARRAY[
      'set_updated_at','generate_referral_code','set_referral_code',
      'sync_inventory_status','generate_order_number','set_order_number',
      'generate_ticket_number','generate_tracking_token',
      'set_repair_tracking_token','set_rental_tracking_token'
    ])
), 'Ten mutable-search_path functions use an empty search_path');

-- 2. The remediation preserves their original SECURITY INVOKER behavior.
SELECT extensions.ok((
  SELECT count(*) = 10 AND bool_and(NOT p.prosecdef)
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = ANY (ARRAY[
      'set_updated_at','generate_referral_code','set_referral_code',
      'sync_inventory_status','generate_order_number','set_order_number',
      'generate_ticket_number','generate_tracking_token',
      'set_repair_tracking_token','set_rental_tracking_token'
    ])
), 'Search-path hardening does not elevate invoker functions');

-- 3. Trigger wrappers are not directly callable by API roles.
SELECT extensions.ok(
  NOT has_function_privilege('anon','public.set_updated_at()','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.set_updated_at()','EXECUTE')
  AND NOT has_function_privilege('anon','public.set_referral_code()','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.set_referral_code()','EXECUTE')
  AND NOT has_function_privilege('anon','public.sync_inventory_status()','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.sync_inventory_status()','EXECUTE')
  AND NOT has_function_privilege('anon','public.set_order_number()','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.set_order_number()','EXECUTE')
  AND NOT has_function_privilege('anon','public.set_repair_tracking_token()','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.set_repair_tracking_token()','EXECUTE')
  AND NOT has_function_privilege('anon','public.set_rental_tracking_token()','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.set_rental_tracking_token()','EXECUTE'),
  'Six trigger wrappers are not directly executable by API roles'
);

-- 4. Invoker callers retain grants on the four generator helpers.
SELECT extensions.ok(
  has_function_privilege('authenticated','public.generate_referral_code()','EXECUTE')
  AND has_function_privilege('authenticated','public.generate_order_number()','EXECUTE')
  AND has_function_privilege('authenticated','public.generate_ticket_number()','EXECUTE')
  AND has_function_privilege('authenticated','public.generate_tracking_token()','EXECUTE'),
  'Generator helper grants remain available to invoker callers'
);

-- 5. Tracking tokens retain the existing 32-character format and use secure randomness.
WITH generated AS (
  SELECT public.generate_tracking_token() AS token_a,
         public.generate_tracking_token() AS token_b
)
SELECT extensions.ok(
  length(token_a) = 32 AND token_a ~ '^[0-9a-f]{32}$' AND token_a <> token_b,
  'Tracking tokens are 128-bit cryptographic values in the existing format'
) FROM generated;

-- 6. All 23 trigger-only SECURITY DEFINER functions remain installed and are not RPCs.
WITH trigger_names(name) AS (
  VALUES
    ('audit_discount_change'),('audit_inventory_adjustment'),('audit_order_status_change'),
    ('audit_products'),('audit_rental_status_change'),('audit_repair_ticket_change'),
    ('audit_review_moderation'),('audit_site_settings_change'),
    ('audit_student_verification_change'),('audit_user_roles_change'),
    ('enqueue_admin_email_outbox'),('enqueue_admin_review_email'),('handle_new_user'),
    ('handle_referral_signup'),('notify_customer_order_status'),
    ('notify_referral_status_change'),('notify_rental_status_change'),
    ('notify_repair_status_change'),('notify_student_verification_decision'),
    ('prevent_duplicate_review'),('set_ticket_number'),('sync_customer_student_status'),
    ('verify_review_purchase')
)
SELECT extensions.ok((
  SELECT count(*) = 23 AND bool_and(
    p.oid IS NOT NULL
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE')
  )
  FROM trigger_names x
  LEFT JOIN pg_catalog.pg_proc p
    ON p.pronamespace = 'public'::regnamespace AND p.proname = x.name
), 'All trigger-only functions exist and reject direct API execution');

-- 7. Permission helpers retain authenticated policy use and reject anon.
SELECT extensions.ok(
  has_function_privilege('authenticated','public.has_permission(uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.has_role(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.has_permission(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.has_role(uuid,text)','EXECUTE')
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_catalog.pg_proc WHERE oid='public.has_permission(uuid,text)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_catalog.pg_proc WHERE oid='public.has_role(uuid,text)'::regprocedure),
  'Permission helpers have restricted grants and an empty search_path'
);

-- 8. An authenticated caller cannot probe a different user's roles or permissions.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
SELECT extensions.ok(
  NOT public.has_permission('22222222-2222-4222-8222-222222222222'::uuid,'users.manage')
  AND NOT public.has_role('22222222-2222-4222-8222-222222222222'::uuid,'admin'),
  'Permission helpers reject another user UUID'
);
RESET ROLE;

-- 9. Audit logging is trigger-internal, not a direct RPC.
SELECT extensions.ok(
  NOT has_function_privilege('anon','public.log_audit_event(text,text,uuid,jsonb)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.log_audit_event(text,text,uuid,jsonb)','EXECUTE')
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_catalog.pg_proc WHERE oid='public.log_audit_event(text,text,uuid,jsonb)'::regprocedure),
  'Audit logging is restricted and has an empty search_path'
);

-- 10. Five additional SECURITY DEFINER functions have an empty search_path.
SELECT extensions.ok((
  SELECT count(*) = 5 AND bool_and(p.proconfig @> ARRAY['search_path=""'])
  FROM pg_catalog.pg_proc p
  WHERE p.oid = ANY (ARRAY[
    'public.record_customer_interest_event(text,text,uuid,uuid,text,uuid,uuid,text,text,jsonb)'::regprocedure,
    'public.get_admin_customer_interest_analytics(timestamptz,timestamptz)'::regprocedure,
    'public.get_rental_available_quantity(uuid,date,date)'::regprocedure,
    'public.enqueue_admin_email_outbox()'::regprocedure,
    'public.admin_list_customers(text,date,date,text,integer,integer)'::regprocedure
  ])
), 'Five reviewed functions use an empty search_path');

-- 11. The two intentionally public storefront RPCs remain callable by anon.
SELECT extensions.ok(
  has_function_privilege('anon','public.get_rental_available_quantity(uuid,date,date)','EXECUTE')
  AND has_function_privilege('anon','public.record_customer_interest_event(text,text,uuid,uuid,text,uuid,uuid,text,text,jsonb)','EXECUTE'),
  'Public rental availability and validated analytics ingestion remain callable'
);

-- 12. The narrow storefront view retains its security-barrier design.
SELECT extensions.ok(EXISTS (
  SELECT 1 FROM pg_catalog.pg_class c
  WHERE c.oid = 'public.storefront_inventory_status'::regclass
    AND c.reloptions @> ARRAY['security_barrier=true']
    AND NOT coalesce(c.reloptions,ARRAY[]::text[]) @> ARRAY['security_invoker=true']
), 'Storefront availability view retains the reviewed security-barrier configuration');

-- 13. Internal outbox and analytics tables remain RLS deny-by-default.
SELECT extensions.ok((
  SELECT count(*) = 2 AND bool_and(c.relrowsecurity)
  FROM pg_catalog.pg_class c
  WHERE c.oid = ANY (ARRAY['public.admin_email_outbox'::regclass,'public.customer_interest_events'::regclass])
) AND NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_policies p
  WHERE p.schemaname='public' AND p.tablename IN ('admin_email_outbox','customer_interest_events')
), 'Internal outbox and analytics tables remain RLS deny-by-default');

-- 14. All five critical atomic workflow RPCs are installed.
SELECT extensions.ok(
  to_regprocedure('public.apply_inventory_movement(uuid,movement_type_enum,integer,text,uuid,text)') IS NOT NULL
  AND to_regprocedure('public.remove_repair_part(uuid,uuid)') IS NOT NULL
  AND to_regprocedure('public.set_rental_charge(uuid,numeric)') IS NOT NULL
  AND to_regprocedure('public.update_rental_status_atomic(uuid,rental_status_enum)') IS NOT NULL
  AND to_regprocedure('public.remove_user_role_atomic(uuid,uuid)') IS NOT NULL,
  'All five atomic workflow RPCs are installed'
);

-- 15. Atomic workflow RPCs use SECURITY DEFINER with empty search paths.
SELECT extensions.ok((
  SELECT count(*) = 5 AND bool_and(p.prosecdef AND p.proconfig @> ARRAY['search_path=""'])
  FROM pg_catalog.pg_proc p
  WHERE p.oid = ANY (ARRAY[
    'public.apply_inventory_movement(uuid,movement_type_enum,integer,text,uuid,text)'::regprocedure,
    'public.remove_repair_part(uuid,uuid)'::regprocedure,
    'public.set_rental_charge(uuid,numeric)'::regprocedure,
    'public.update_rental_status_atomic(uuid,rental_status_enum)'::regprocedure,
    'public.remove_user_role_atomic(uuid,uuid)'::regprocedure
  ])
), 'Atomic workflow RPCs are hardened');

-- 16. The last-administrator guard remains attached to a trigger.
SELECT extensions.ok(EXISTS (
  SELECT 1 FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal AND t.tgfoid='public.guard_last_admin_removal()'::regprocedure
), 'Last-administrator guard remains attached to a trigger');

-- 17. Rental condition validation remains attached to a trigger.
SELECT extensions.ok(EXISTS (
  SELECT 1 FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal AND t.tgfoid='public.validate_rental_condition_report()'::regprocedure
), 'Rental condition validation remains attached to a trigger');

-- 18. The six revoked trigger wrappers remain attached to their original tables.
SELECT extensions.ok((
  SELECT count(*) = 6 AND bool_and(EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger t
    WHERE NOT t.tgisinternal AND t.tgfoid = p.oid
  ))
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = ANY (ARRAY[
      'set_updated_at','set_referral_code','sync_inventory_status',
      'set_order_number','set_repair_tracking_token','set_rental_tracking_token'
    ])
), 'All six trigger wrappers remain attached after direct execution is revoked');

-- 19. Every routine that calls the restricted audit helper runs with the
-- same trusted owner and SECURITY DEFINER context. Trigger execution does not
-- check EXECUTE grants on the trigger function it invokes.
SELECT extensions.ok((
  SELECT count(*) = 14 AND bool_and(p.prosecdef AND p.proowner = audit_fn.proowner)
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  CROSS JOIN pg_catalog.pg_proc audit_fn
  WHERE n.nspname = 'public'
    AND p.prosrc ILIKE '%log_audit_event%'
    AND audit_fn.oid = 'public.log_audit_event(text,text,uuid,jsonb)'::regprocedure
), 'All audit-helper callers retain trusted SECURITY DEFINER execution');

SELECT * FROM extensions.finish();

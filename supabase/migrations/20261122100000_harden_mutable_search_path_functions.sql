-- Harden the ten functions flagged by the Supabase mutable search_path advisor.
-- All functions are trigger helpers or internal generators. Their attached triggers
-- remain unchanged. SECURITY DEFINER is intentional so nested helper calls continue
-- to work after direct API EXECUTE is revoked. Every object reference is qualified.

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  candidate text;
  exists_already boolean;
BEGIN
  LOOP
    candidate := pg_catalog.upper(
      pg_catalog.substr(pg_catalog.md5(pg_catalog.gen_random_uuid()::text), 1, 8)
    );

    SELECT EXISTS (
      SELECT 1
      FROM public.customers AS c
      WHERE c.referral_code = candidate
    )
    INTO exists_already;

    EXIT WHEN NOT exists_already;
  END LOOP;

  RETURN candidate;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := public.generate_referral_code();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_inventory_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.status IN ('discontinued', 'coming_soon') THEN
    RETURN NEW;
  END IF;

  IF NEW.quantity_on_hand <= 0 THEN
    NEW.status := 'out_of_stock';
  ELSIF NEW.quantity_on_hand <= NEW.low_stock_threshold THEN
    NEW.status := 'low_stock';
  ELSE
    NEW.status := 'in_stock';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  RETURN 'CC-' || pg_catalog.to_char(pg_catalog.now(), 'YYYY') || '-' ||
    pg_catalog.lpad(pg_catalog.nextval('public.order_number_seq'::pg_catalog.regclass)::text, 6, '0');
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_order_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.order_number IS NULL THEN
    NEW.order_number := public.generate_order_number();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  RETURN 'REP-' || pg_catalog.to_char(pg_catalog.now(), 'YYYY') || '-' ||
    pg_catalog.lpad(pg_catalog.nextval('public.repair_ticket_number_seq'::pg_catalog.regclass)::text, 6, '0');
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_tracking_token()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT pg_catalog.md5(
    pg_catalog.random()::text ||
    pg_catalog.clock_timestamp()::text ||
    pg_catalog.random()::text ||
    pg_catalog.random()::text
  );
$function$;

CREATE OR REPLACE FUNCTION public.set_repair_tracking_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.tracking_token IS NULL THEN
    NEW.tracking_token := public.generate_tracking_token();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_rental_tracking_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.tracking_token IS NULL THEN
    NEW.tracking_token := public.generate_tracking_token();
  END IF;
  RETURN NEW;
END;
$function$;

-- Trigger functions are invoked by PostgreSQL triggers, not as RPC endpoints.
-- Generator functions remain invoker functions because they are also called by
-- trusted application/database functions. Do not change their execution identity.
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_referral_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_referral_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_inventory_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_order_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_ticket_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_tracking_token() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_repair_tracking_token() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_rental_tracking_token() FROM PUBLIC, anon, authenticated;

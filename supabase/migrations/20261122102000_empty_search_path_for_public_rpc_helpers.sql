-- These SECURITY DEFINER functions already schema-qualify their relations
-- and auth helpers. Pin them to an empty search_path to remove dependence on
-- the mutable public/auth/extension search path. Built-ins resolve in pg_catalog.

ALTER FUNCTION public.record_customer_interest_event(
  text, text, uuid, uuid, text, uuid, uuid, text, text, jsonb
) SET search_path = '';

ALTER FUNCTION public.get_admin_customer_interest_analytics(
  timestamptz, timestamptz
) SET search_path = '';

ALTER FUNCTION public.get_rental_available_quantity(
  uuid, date, date
) SET search_path = '';

ALTER FUNCTION public.enqueue_admin_email_outbox()
  SET search_path = '';

-- Customer listing is also fully schema-qualified and performs an internal
-- customers.read permission check before returning customer/account information.
ALTER FUNCTION public.admin_list_customers(
  text, date, date, text, integer, integer
) SET search_path = '';

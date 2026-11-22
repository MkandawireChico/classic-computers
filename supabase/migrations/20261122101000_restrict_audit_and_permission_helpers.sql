-- Restrict SECURITY DEFINER helpers to their intended caller context.
-- has_permission/has_role are row-security helpers: the supplied user ID must
-- match the authenticated caller, preventing cross-user role/permission probes.
-- log_audit_event is trigger-internal and must not be callable as a public RPC.

CREATE OR REPLACE FUNCTION public.has_permission(uid uuid, permission_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN uid IS DISTINCT FROM (SELECT auth.uid()) THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles AS ur
      JOIN public.role_permissions AS rp ON rp.role_id = ur.role_id
      JOIN public.permissions AS p ON p.id = rp.permission_id
      WHERE ur.user_id = uid
        AND p.key = permission_key
    )
  END;
$function$;

CREATE OR REPLACE FUNCTION public.has_role(uid uuid, role_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN uid IS DISTINCT FROM (SELECT auth.uid()) THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles AS ur
      JOIN public.roles AS r ON r.id = ur.role_id
      WHERE ur.user_id = uid
        AND r.name = role_name
    )
  END;
$function$;

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.audit_logs (
    actor_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    (SELECT auth.uid()),
    p_action,
    p_entity_type,
    p_entity_id,
    p_metadata
  );
END;
$function$;

-- The helper functions remain usable by authenticated RLS policies, but cannot
-- be used by anonymous callers to probe another user's permissions or roles.
REVOKE ALL ON FUNCTION public.has_permission(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, text) TO authenticated;

-- Only trusted trigger functions owned by the database owner call this helper.
REVOKE ALL ON FUNCTION public.log_audit_event(text, text, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;

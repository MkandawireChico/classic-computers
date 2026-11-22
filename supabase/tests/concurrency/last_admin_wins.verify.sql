-- Exactly one administrator assignment must remain.
SELECT (
  (SELECT count(*) = 1
   FROM public.user_roles ur
   JOIN public.roles r ON r.id = ur.role_id
   WHERE r.id = :'admin_role_id'::uuid
     AND r.name = 'admin')
)::text;

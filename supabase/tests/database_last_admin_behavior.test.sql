-- Transactional last-administrator protection tests.
-- Run only against the disposable local Supabase database after migrations.
-- Synthetic auth users and role assignments are rolled back by pgTAP.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(6);

INSERT INTO auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
(
  '14141414-1414-4414-8414-141414141414',
  'authenticated', 'authenticated',
  'admin-guard-operator@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Admin Guard Operator"}'::jsonb,
  now(), now()
),
(
  '15151515-1515-4515-8515-151515151515',
  'authenticated', 'authenticated',
  'admin-guard-a@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Admin Guard A"}'::jsonb,
  now(), now()
),
(
  '16161616-1616-4616-8616-161616161616',
  'authenticated', 'authenticated',
  'admin-guard-b@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Admin Guard B"}'::jsonb,
  now(), now()
),
(
  '17171717-1717-4717-8717-171717171717',
  'authenticated', 'authenticated',
  'admin-guard-self@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Admin Guard Self"}'::jsonb,
  now(), now()
);

INSERT INTO public.roles (id, name, description)
VALUES (
  '25252525-2525-4525-8525-252525252525',
  'pgTAP User Role Manager',
  'Disposable role granting users.manage for local admin guard tests'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '25252525-2525-4525-8525-252525252525'::uuid, p.id
FROM public.permissions p
WHERE p.key = 'users.manage';

-- The operator is not an administrator. The self-test user also receives
-- users.manage so the RPC reaches the trigger's self-removal protection.
INSERT INTO public.user_roles (user_id, role_id)
VALUES
(
  '14141414-1414-4414-8414-141414141414',
  '25252525-2525-4525-8525-252525252525'
),
(
  '17171717-1717-4717-8717-171717171717',
  '25252525-2525-4525-8525-252525252525'
);

INSERT INTO public.user_roles (user_id, role_id)
SELECT u.user_id, r.id
FROM (
  VALUES
    ('15151515-1515-4515-8515-151515151515'::uuid),
    ('16161616-1616-4616-8616-161616161616'::uuid),
    ('17171717-1717-4717-8717-171717171717'::uuid)
) AS u(user_id)
CROSS JOIN public.roles r
WHERE r.name = 'admin';

SET LOCAL request.jwt.claim.sub = '14141414-1414-4414-8414-141414141414';
SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok(
  $$SELECT public.remove_user_role_atomic(
    '15151515-1515-4515-8515-151515151515'::uuid,
    (SELECT id FROM public.roles WHERE name = 'admin')
  )$$,
  'A manager can remove one administrator while other administrators remain'
);

SELECT extensions.is(
  (SELECT count(*)::integer
   FROM public.user_roles ur
   JOIN public.roles r ON r.id = ur.role_id
   WHERE r.name = 'admin'),
  2,
  'Two administrator assignments remain after the first removal'
);

SET LOCAL request.jwt.claim.sub = '17171717-1717-4717-8717-171717171717';

SELECT extensions.throws_ok(
  $$SELECT public.remove_user_role_atomic(
    '17171717-1717-4717-8717-171717171717'::uuid,
    (SELECT id FROM public.roles WHERE name = 'admin')
  )$$,
  'P0001',
  'Cannot remove your own administrator role. Ask another administrator to make this change',
  'An administrator cannot remove their own administrator assignment'
);

SET LOCAL request.jwt.claim.sub = '14141414-1414-4414-8414-141414141414';

SELECT extensions.lives_ok(
  $$SELECT public.remove_user_role_atomic(
    '16161616-1616-4616-8616-161616161616'::uuid,
    (SELECT id FROM public.roles WHERE name = 'admin')
  )$$,
  'A manager can remove an administrator while one other administrator remains'
);

SELECT extensions.throws_ok(
  $$SELECT public.remove_user_role_atomic(
    '17171717-1717-4717-8717-171717171717'::uuid,
    (SELECT id FROM public.roles WHERE name = 'admin')
  )$$,
  'P0001',
  'Cannot remove the last administrator. Assign another admin first',
  'The final administrator assignment cannot be removed'
);

SELECT extensions.is(
  (SELECT count(*)::integer
   FROM public.user_roles ur
   JOIN public.roles r ON r.id = ur.role_id
   WHERE r.name = 'admin'),
  1,
  'One administrator remains after the rejected final removal'
);

RESET ROLE;

SELECT * FROM extensions.finish();

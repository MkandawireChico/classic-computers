-- Private supplier documents must be linked to the correct supplier record and remain protected.
create extension if not exists pgtap with schema extensions;
select extensions.plan(7);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('51515151-5151-4151-8151-515151515151','authenticated','authenticated','supplier-docs-test@example.invalid','',now(),
 '{"provider":"email","providers":["email"]}'::jsonb,'{"full_name":"Supplier Documents Test"}'::jsonb,now(),now());
insert into public.roles(id,name,description)
values('52525252-5252-4252-8252-525252525252','pgTAP Supplier Documents','Supplier document upload permissions');
insert into public.role_permissions(role_id,permission_id)
select '52525252-5252-4252-8252-525252525252'::uuid,p.id
from public.permissions p where p.key in ('suppliers.documents.read','suppliers.documents.manage');
insert into public.user_roles(user_id,role_id)
values('51515151-5151-4151-8151-515151515151','52525252-5252-4252-8252-525252525252');
insert into public.suppliers(id,name,created_by)
values('53535353-5353-4353-8353-535353535353','Supplier Documents Test Supplier','51515151-5151-4151-8151-515151515151');

set local request.jwt.claim.sub='51515151-5151-4151-8151-515151515151';
set local role authenticated;

select extensions.is(
 (select not "public" and file_size_limit=15728640 from storage.buckets where id='supplier-documents'),
 true,'Supplier documents use a private bucket with a 15MB file limit'
);
select extensions.throws_ok(
 $$select public.register_supplier_document(
 '53535353-5353-4353-8353-535353535353','supplier','53535353-5353-4353-8353-535353535353',
 'other',null,'invoice.exe','53535353-5353-4353-8353-535353535353/51515151-5151-4151-8151-515151515151.pdf',
 'application/x-msdownload',100,null)$$,
 '22023','Unsupported supplier document format',
 'Unsupported supplier document MIME types are rejected'
);
select extensions.throws_ok(
 $$select public.register_supplier_document(
 '53535353-5353-4353-8353-535353535353','supplier','53535353-5353-4353-8353-535353535353',
 'other',null,'invoice.pdf','53535353-5353-4353-8353-535353535353/not-a-uuid.pdf',
 'application/pdf',100,null)$$,
 '22023','Supplier document storage path is invalid',
 'Storage paths must contain the supplier UUID and a generated UUID filename'
);
select extensions.throws_ok(
 $$select public.register_supplier_document(
 '53535353-5353-4353-8353-535353535353','supplier','53535353-5353-4353-8353-535353535353',
 'supplier_invoice',null,'invoice.pdf','53535353-5353-4353-8353-535353535353/51515151-5151-4151-8151-515151515151.pdf',
 'application/pdf',100,null)$$,
 'P0002','Uploaded supplier document could not be verified',
 'A document cannot be registered without an uploaded private storage object'
);
select extensions.is(
 (select relrowsecurity from pg_class where oid='public.supplier_documents'::regclass),
 true,'Supplier document metadata has row-level security enabled'
);

select extensions.is(
 (select count(*)::integer from pg_policies where schemaname='storage' and tablename='objects'
  and policyname in ('supplier document readers can download private files','supplier document managers can upload private files','supplier document managers can remove unregistered uploads')),
 3,'Private storage has scoped read, upload and orphan-cleanup policies'
);
select extensions.is(
 (select count(*)::integer from pg_trigger where tgrelid='public.supplier_documents'::regclass and not tgisinternal and tgname='supplier_documents_append_only'),
 1,'Supplier document metadata is protected by an append-only trigger'
);
reset role;
select * from extensions.finish();

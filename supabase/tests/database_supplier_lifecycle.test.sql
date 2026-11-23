-- Supplier contract lifecycle, compliance onboarding and procurement eligibility.
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('61616161-6161-4161-8161-616161616161','authenticated','authenticated','supplier-lifecycle-test@example.invalid','',now(),
 '{"provider":"email","providers":["email"]}'::jsonb,'{"full_name":"Supplier Lifecycle Test"}'::jsonb,now(),now());
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('61616161-6161-4161-8161-616161616162','authenticated','authenticated','supplier-lifecycle-reviewer@example.invalid','',now(),
 '{"provider":"email","providers":["email"]}'::jsonb,'{"full_name":"Supplier Lifecycle Reviewer"}'::jsonb,now(),now());
insert into public.roles(id,name,description)
values('62626262-6262-4262-8262-626262626262','pgTAP Supplier Lifecycle','Supplier contract and compliance permissions');
insert into public.role_permissions(role_id,permission_id)
select '62626262-6262-4262-8262-626262626262'::uuid,p.id
from public.permissions p where p.key in ('suppliers.read','suppliers.write','suppliers.compliance.read','suppliers.compliance.manage','suppliers.compliance.approve','suppliers.contracts.read','suppliers.contracts.manage','suppliers.contracts.approve','procurement.orders.read','procurement.orders.manage');
insert into public.user_roles(user_id,role_id)
values
 ('61616161-6161-4161-8161-616161616161','62626262-6262-4262-8262-626262626262'),
 ('61616161-6161-4161-8161-616161616162','62626262-6262-4262-8262-626262626262');

insert into public.suppliers(id,name,created_by)
values('63636363-6363-4363-8363-636363636363','Supplier Lifecycle Test','61616161-6161-4161-8161-616161616161');
insert into public.supplier_contracts(id,contract_number,supplier_id,title,contract_type,status,effective_date,expiry_date,renewal_notice_days,currency_code,created_by)
values('64646464-6464-4464-8464-646464646464','SC-TEST-000001','63636363-6363-4363-8363-636363636363','Test Supply Agreement','supply_agreement','draft',current_date,current_date+365,30,'MWK','61616161-6161-4161-8161-616161616161');

set local request.jwt.claim.sub='61616161-6161-4161-8161-616161616162';
set local role authenticated;

select extensions.is(
 (select status from public.supplier_compliance_profiles where supplier_id='63636363-6363-4363-8363-636363636363'),
 'pending','New suppliers start with pending compliance approval'
);
select extensions.is(
 (select count(*)::integer from public.supplier_compliance_records where supplier_id='63636363-6363-4363-8363-636363636363' and is_required),
 2,'New suppliers receive mandatory business registration and tax clearance checks'
);
select extensions.throws_ok(
 $$select public.submit_supplier_contract('64646464-6464-4464-8464-646464646464')$$,
 '55000','Attach the signed contract document before submission',
 'A supplier contract cannot be submitted without signed contract evidence'
);
select extensions.throws_ok(
 $$select public.decide_supplier_compliance_profile('63636363-6363-4363-8363-636363636363','approved','Initial approval')$$,
 '55000','Required compliance evidence is missing, rejected or expired',
 'Supplier approval is blocked while mandatory compliance evidence is incomplete'
);
select extensions.lives_ok(
 $$select public.decide_supplier_compliance_profile('63636363-6363-4363-8363-636363636363','suspended','Compliance review pending')$$,
 'An authorised compliance reviewer can suspend a supplier with a recorded reason'
);
select extensions.is(
 (select status from public.supplier_compliance_profiles where supplier_id='63636363-6363-4363-8363-636363636363'),
 'suspended','Supplier suspension is recorded in the compliance profile'
);
reset role;
select extensions.throws_ok(
 $$insert into public.purchase_orders(order_number,supplier_id,supplier_name_snapshot,created_by)
 values('PO-COMPLIANCE-TEST','63636363-6363-4363-8363-636363636363','Supplier Lifecycle Test','61616161-6161-4161-8161-616161616161')$$,
 '55000','Supplier is not approved for procurement. Complete compliance review first.',
 'Suspended or unapproved suppliers cannot receive new purchase orders'
);
select extensions.is(
 (select count(*)::integer from public.supplier_contract_events where contract_id='64646464-6464-4464-8464-646464646464'),
 0,'Contract event history starts empty until a controlled workflow action occurs'
);

select * from extensions.finish();

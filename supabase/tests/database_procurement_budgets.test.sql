-- Procurement budget lifecycle and append-only revision history.
-- Run on a disposable local Supabase database after applying migrations.
create extension if not exists pgtap with schema extensions;
select extensions.plan(13);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('91919191-9191-4191-8191-919191919191','authenticated','authenticated','budget-maker@example.invalid','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
 ('92929292-9292-4292-8292-929292929292','authenticated','authenticated','budget-approver@example.invalid','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now());
insert into public.roles(id,name,description) values
 ('93939393-9393-4393-8393-939393939393','Budget Maker Test','Temporary budget maker'),
 ('94949494-9494-4494-8494-949494949494','Budget Approver Test','Temporary budget approver');
insert into public.role_permissions(role_id,permission_id)
select '93939393-9393-4393-8393-939393939393'::uuid,p.id from public.permissions p
where p.key in ('procurement.budgets.read','procurement.budgets.manage','procurement.budgets.approve');
insert into public.role_permissions(role_id,permission_id)
select '94949494-9494-4494-8494-949494949494'::uuid,p.id from public.permissions p
where p.key in ('procurement.budgets.read','procurement.budgets.approve');
insert into public.user_roles(user_id,role_id) values
 ('91919191-9191-4191-8191-919191919191','93939393-9393-4393-8393-939393939393'),
 ('92929292-9292-4292-8292-929292929292','94949494-9494-4494-8494-949494949494');

create temporary table budget_test_state(id uuid);
grant select,insert on budget_test_state to authenticated;
set local request.jwt.claim.sub='91919191-9191-4191-8191-919191919191';
set local role authenticated;
insert into budget_test_state values(public.create_procurement_budget(extract(year from (now() at time zone 'Africa/Blantyre'))::integer,'MWK',2500000,'Initial annual procurement allocation'));
select extensions.is((select status from public.procurement_budgets where id=(select id from budget_test_state)),'draft','New budget starts in draft');
select extensions.is((select count(*)::integer from public.procurement_budget_monthly_allocations where budget_id=(select id from budget_test_state)),12,'New annual budgets receive twelve monthly allocations');
select extensions.is((select sum(allocation)::numeric(16,2) from public.procurement_budget_monthly_allocations where budget_id=(select id from budget_test_state)),2500000.00::numeric(16,2),'Default monthly allocations equal the annual budget');
select extensions.throws_ok($$select public.set_procurement_budget_monthly_allocations((select id from budget_test_state),jsonb_build_array(
 jsonb_build_object('month_number',1,'allocation',200000),jsonb_build_object('month_number',2,'allocation',200000),
 jsonb_build_object('month_number',3,'allocation',200000),jsonb_build_object('month_number',4,'allocation',200000),
 jsonb_build_object('month_number',5,'allocation',200000),jsonb_build_object('month_number',6,'allocation',200000),
 jsonb_build_object('month_number',7,'allocation',200000),jsonb_build_object('month_number',8,'allocation',200000),
 jsonb_build_object('month_number',9,'allocation',200000),jsonb_build_object('month_number',10,'allocation',200000),
 jsonb_build_object('month_number',11,'allocation',200000),jsonb_build_object('month_number',12,'allocation',299999)
))$$,'23514','Monthly allocations must total the annual budget of 2500000.00 MWK','Monthly allocations must equal the annual budget');
select extensions.lives_ok($monthly$select public.set_procurement_budget_monthly_allocations((select id from budget_test_state),jsonb_build_array(
 jsonb_build_object('month_number',1,'allocation',200000),jsonb_build_object('month_number',2,'allocation',200000),
 jsonb_build_object('month_number',3,'allocation',200000),jsonb_build_object('month_number',4,'allocation',200000),
 jsonb_build_object('month_number',5,'allocation',200000),jsonb_build_object('month_number',6,'allocation',200000),
 jsonb_build_object('month_number',7,'allocation',200000),jsonb_build_object('month_number',8,'allocation',200000),
 jsonb_build_object('month_number',9,'allocation',200000),jsonb_build_object('month_number',10,'allocation',200000),
 jsonb_build_object('month_number',11,'allocation',200000),jsonb_build_object('month_number',12,'allocation',300000)
))$monthly$,'Budget manager can configure twelve monthly amounts within the annual limit');

select extensions.lives_ok($$select public.submit_procurement_budget((select id from budget_test_state))$$,'Budget manager can submit a draft');
select extensions.is((select status from public.procurement_budgets where id=(select id from budget_test_state)),'submitted','Submitted budget awaits independent review');
select extensions.throws_ok($$select public.decide_procurement_budget((select id from budget_test_state),true,null)$$,'42501','A budget creator or submitter cannot approve their own budget','Maker cannot approve own submission');
reset role;
set local request.jwt.claim.sub='92929292-9292-4292-8292-929292929292';
set local role authenticated;
select extensions.lives_ok($$select public.decide_procurement_budget((select id from budget_test_state),true,'Reviewed against annual procurement plan')$$,'Independent approver can approve the budget');
select extensions.is((select status from public.procurement_budgets where id=(select id from budget_test_state)),'approved','Budget approval activates the limit');
select extensions.is((select count(*)::integer from public.procurement_budget_revisions where budget_id=(select id from budget_test_state)),1,'Initial approved budget has an immutable revision record');
select extensions.is((select count(*)::integer from public.procurement_budget_events where budget_id=(select id from budget_test_state)),3,'Create, submit and approve actions are recorded');
select extensions.is(has_table_privilege('authenticated','public.procurement_budget_revisions','UPDATE'),false,'Authenticated users cannot update immutable budget revision history');
reset role;
select * from extensions.finish();

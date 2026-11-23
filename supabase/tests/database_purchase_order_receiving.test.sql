-- Purchase-order approval, partial receiving and stock integration.
-- Run on a disposable local Supabase database after applying migrations.
create extension if not exists pgtap with schema extensions;
select extensions.plan(15);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('21212121-2121-4121-8121-212121212121','authenticated','authenticated','purchase-order-test@example.invalid','',now(),
'{"provider":"email","providers":["email"]}'::jsonb,'{"full_name":"Purchase Order Test"}'::jsonb,now(),now());

insert into public.roles(id,name,description)
values('23232323-2323-4323-8323-232323232323','pgTAP Procurement','Temporary purchase order test role');
insert into public.role_permissions(role_id,permission_id)
select '23232323-2323-4323-8323-232323232323'::uuid,p.id
from public.permissions p
where p.key in ('procurement.orders.read','procurement.orders.manage','procurement.orders.approve','inventory.read','inventory.write','suppliers.read');
insert into public.user_roles(user_id,role_id)
values('21212121-2121-4121-8121-212121212121','23232323-2323-4323-8323-232323232323');

insert into public.categories(id,name,slug)
values('24242424-2424-4424-8424-242424242424','Purchase Order Test','purchase-order-test');
insert into public.products(id,sku,slug,name,category_id,product_type,base_price,status)
values('25252525-2525-4525-8525-252525252525','PGTAP-PO-001','pgtap-purchase-order-product','Purchase Order Test Product',
'24242424-2424-4424-8424-242424242424','laptop'::public.product_type_enum,100,'published'::public.product_status_enum);
insert into public.suppliers(id,name,created_by)
values('26262626-2626-4626-8626-262626262626','Purchase Order Test Supplier','21212121-2121-4121-8121-212121212121');

update public.supplier_compliance_profiles set status='approved',decision_reason='Approved test supplier.' where supplier_id='26262626-2626-4626-8626-262626262626';

insert into public.procurement_budgets(
 id,budget_year,currency_code,annual_limit,status,created_by,last_changed_by,submitted_by,submitted_at,approved_by,approved_at
) values(
 '27272727-2727-4727-8727-272727272727',
 extract(year from (now() at time zone 'Africa/Blantyre'))::integer,'MWK',10000000,'approved',
 '21212121-2121-4121-8121-212121212121','21212121-2121-4121-8121-212121212121',
 '21212121-2121-4121-8121-212121212121',now(),'21212121-2121-4121-8121-212121212121',now()
);

insert into public.procurement_budget_monthly_allocations(budget_id,month_number,allocation)
select '27272727-2727-4727-8727-272727272727',m,
 case when m=12 then 10000000-(round(10000000/12,2)*11) else round(10000000/12,2) end
from generate_series(1,12) m;

create temporary table purchase_order_test_state(id uuid);
create temporary table purchase_order_overspend_test_state(id uuid);
create temporary table purchase_order_monthly_overspend_test_state(id uuid);
grant select,insert on purchase_order_test_state to authenticated;
grant select,insert on purchase_order_overspend_test_state to authenticated;
grant select,insert on purchase_order_monthly_overspend_test_state to authenticated;

set local request.jwt.claim.sub='21212121-2121-4121-8121-212121212121';
set local role authenticated;

insert into purchase_order_test_state(id)
select public.create_purchase_order(
 '26262626-2626-4626-8626-262626262626',
 jsonb_build_array(jsonb_build_object(
  'inventory_id',(select id from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
  'quantity',5,'unit_cost',125
 )),
 'MWK',current_date+7,'Purchase order integration test'
);

select extensions.is(
 (select status from public.purchase_orders where id=(select id from purchase_order_test_state)),
 'draft','A new purchase order starts as a draft'
);
select extensions.lives_ok(
 $$select public.submit_purchase_order((select id from purchase_order_test_state))$$,
 'A procurement manager can submit a draft order'
);
select extensions.is(
 (select status from public.purchase_orders where id=(select id from purchase_order_test_state)),
 'submitted','Submitted orders await approval'
);
select extensions.lives_ok(
 $$select public.approve_purchase_order((select id from purchase_order_test_state))$$,
 'An authorized approver can approve a submitted order'
);
select extensions.is(
 (select status from public.purchase_orders where id=(select id from purchase_order_test_state)),
 'approved','Approval changes the order to approved'
);

insert into purchase_order_overspend_test_state(id)
select public.create_purchase_order(
 '26262626-2626-4626-8626-262626262626',
 jsonb_build_array(jsonb_build_object(
  'inventory_id',(select id from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
  'quantity',1,'unit_cost',10000001
 )),
 'MWK',current_date+14,'Purchase order exceeding annual budget'
);
select public.submit_purchase_order((select id from purchase_order_overspend_test_state));
select extensions.throws_ok(
 $$select public.approve_purchase_order((select id from purchase_order_overspend_test_state))$$,
 '23514','Purchase order exceeds the remaining annual procurement budget',
 'The database rejects a purchase order that exceeds the approved annual budget'
);

insert into purchase_order_monthly_overspend_test_state(id)
select public.create_purchase_order(
 '26262626-2626-4626-8626-262626262626',
 jsonb_build_array(jsonb_build_object(
  'inventory_id',(select id from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
  'quantity',1,'unit_cost',900000
 )),
 'MWK',current_date+14,'Purchase order exceeding monthly allocation'
);
select public.submit_purchase_order((select id from purchase_order_monthly_overspend_test_state));
select extensions.throws_ok(
 $$select public.approve_purchase_order((select id from purchase_order_monthly_overspend_test_state))$$,
 '23514','Purchase order exceeds the remaining monthly allocation. Available: 832708.33, requested: 900000.00 MWK',
 'The database rejects a purchase order that exceeds the monthly allocation even when annual headroom remains'
);
select extensions.lives_ok(
 $$select public.receive_purchase_order(
  (select id from purchase_order_test_state),
  jsonb_build_array(jsonb_build_object(
   'inventory_id',(select id from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
   'quantity',2
  )),
  'PO-TEST-DELIVERY-001','First partial delivery'
 )$$,
 'An approved order accepts a partial delivery'
);
select extensions.is(
 (select quantity_on_hand from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
 2,'Partial receiving increases physical stock by the delivered quantity'
);
select extensions.is(
 (select quantity_received from public.purchase_order_items where purchase_order_id=(select id from purchase_order_test_state)),
 2,'Purchase order line tracks received quantity'
);
select extensions.is(
 (select status from public.purchase_orders where id=(select id from purchase_order_test_state)),
 'partially_received','An incomplete delivery leaves the order partially received'
);
select extensions.is(
 (select count(*)::integer from public.purchase_order_receipts where purchase_order_id=(select id from purchase_order_test_state)),
 1,'A goods-received note is linked to the purchase order'
);
select extensions.throws_ok(
 $$select public.receive_purchase_order(
  (select id from purchase_order_test_state),
  jsonb_build_array(jsonb_build_object(
   'inventory_id',(select id from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
   'quantity',4
  )),
  'PO-TEST-OVER-DELIVERY','Over-receipt attempt'
 )$$,
 '22023','Received quantity exceeds outstanding order quantity',
 'The workflow rejects quantities above the remaining order balance'
);
select extensions.lives_ok(
 $$select public.receive_purchase_order(
  (select id from purchase_order_test_state),
  jsonb_build_array(jsonb_build_object(
   'inventory_id',(select id from public.inventory where product_id='25252525-2525-4525-8525-252525252525'::uuid and variant_id is null),
   'quantity',3
  )),
  'PO-TEST-DELIVERY-002','Final delivery'
 )$$,
 'The remaining ordered quantity can be received'
);
select extensions.is(
 (select status from public.purchase_orders where id=(select id from purchase_order_test_state)),
 'received','The order becomes received when all ordered quantities arrive'
);

reset role;
select * from extensions.finish();

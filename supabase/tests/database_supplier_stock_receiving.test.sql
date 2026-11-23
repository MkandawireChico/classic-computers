-- Supplier receipts must create immutable, attributed inventory movements.
-- Run on a disposable local Supabase database after applying migrations.

create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '12121212-1212-4121-8121-121212121212',
  'authenticated',
  'authenticated',
  'supplier-receiving-test@example.invalid',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Supplier Receiving Test"}'::jsonb,
  now(),
  now()
);

insert into public.roles (id, name, description)
values (
  '13131313-1313-4131-8131-131313131313',
  'pgTAP Stock Receiver',
  'Can receive supplier stock but cannot manually adjust stock'
);

insert into public.role_permissions (role_id, permission_id)
select
  '13131313-1313-4131-8131-131313131313'::uuid,
  p.id
from public.permissions p
where p.key in ('inventory.read', 'inventory.write', 'suppliers.read');

insert into public.user_roles (user_id, role_id)
values (
  '12121212-1212-4121-8121-121212121212',
  '13131313-1313-4131-8131-131313131313'
);

insert into public.categories (id, name, slug)
values (
  '14141414-1414-4141-8141-141414141414',
  'Supplier Receipt Test',
  'supplier-receipt-test'
);

insert into public.products (
  id, sku, slug, name, category_id, product_type, base_price, status
) values (
  '15151515-1515-4151-8151-151515151515',
  'PGTAP-GRN-001',
  'pgtap-supplier-receipt-product',
  'Supplier Receipt Test Product',
  '14141414-1414-4141-8141-141414141414',
  'laptop'::public.product_type_enum,
  100,
  'published'::public.product_status_enum
);

insert into public.suppliers (
  id, name, contact_name, created_by
) values (
  '16161616-1616-4161-8161-161616161616',
  'Disposable Test Supplier',
  'Receiving Contact',
  '12121212-1212-4121-8121-121212121212'
);

set local request.jwt.claim.sub = '12121212-1212-4121-8121-121212121212';
set local role authenticated;

select extensions.lives_ok(
  $SELECT public.receive_supplier_stock(
    '16161616-1616-4161-8161-161616161616'::uuid,
    jsonb_build_array(jsonb_build_object(
      'inventory_id', (
        select id from public.inventory
        where product_id = '15151515-1515-4151-8151-151515151515'::uuid
          and variant_id is null
      ),
      'quantity', 5,
      'unit_cost', 50
    )),
    'SUPPLIER-INV-001',
    'MWK',
    'Initial supplier delivery'
  )$,
  'A staff member with inventory.write can record supplier stock'
);

reset role;

select extensions.is(
  (select quantity_on_hand
   from public.inventory
   where product_id = '15151515-1515-4151-8151-151515151515'::uuid
     and variant_id is null),
  5,
  'A supplier receipt increases physical stock by the received quantity'
);

select extensions.is(
  (select total_cost
   from public.stock_receipts
   where supplier_invoice_reference = 'SUPPLIER-INV-001'
     and supplier_name_snapshot = 'Disposable Test Supplier'),
  250::numeric,
  'The receipt stores the calculated supplier line total'
);

select extensions.is(
  (select count(*)::integer
   from public.stock_receipt_items i
   join public.stock_receipts r on r.id = i.receipt_id
   where r.supplier_invoice_reference = 'SUPPLIER-INV-001'
     and i.quantity_received = 5
     and i.unit_cost = 50
     and i.line_total = 250
     and i.product_name_snapshot = 'Supplier Receipt Test Product'
     and i.sku_snapshot = 'PGTAP-GRN-001'),
  1,
  'The receipt preserves quantity and supplier unit cost'
);

select extensions.is(
  (select count(*)::integer
   from public.inventory_movements m
   join public.stock_receipts r
     on r.id = m.reference_id
   where r.supplier_invoice_reference = 'SUPPLIER-INV-001'
     and m.movement_type = 'supplier_receipt'::public.movement_type_enum
     and m.reference_type = 'stock_receipt'
     and m.quantity_delta = 5),
  1,
  'The receipt creates one linked supplier-receipt movement'
);

select extensions.ok(
  (select receipt_number like 'GRN-%'
   from public.stock_receipts
   where supplier_invoice_reference = 'SUPPLIER-INV-001'),
  'The goods-received note receives a unique GRN number'
);

set local role service_role;

select extensions.throws_ok(
  $UPDATE public.stock_receipts
    SET notes = 'Changed after posting'
    WHERE supplier_invoice_reference = 'SUPPLIER-INV-001'$,
  '55000',
  'Stock receipts are append-only; record a separate correction',
  'Posted goods-received notes cannot be rewritten'
);

reset role;

set local request.jwt.claim.sub = '12121212-1212-4121-8121-121212121212';
set local role authenticated;

select extensions.throws_ok(
  $SELECT public.receive_supplier_stock(
    '16161616-1616-4161-8161-161616161616'::uuid,
    jsonb_build_array(
      jsonb_build_object(
        'inventory_id', (select id from public.inventory
          where product_id = '15151515-1515-4151-8151-151515151515'::uuid
            and variant_id is null),
        'quantity', 1,
        'unit_cost', 50
      ),
      jsonb_build_object(
        'inventory_id', (select id from public.inventory
          where product_id = '15151515-1515-4151-8151-151515151515'::uuid
            and variant_id is null),
        'quantity', 1,
        'unit_cost', 50
      )
    ),
    'SUPPLIER-INV-DUPLICATE',
    'MWK',
    'Duplicate item test'
  )$,
  '22023',
  'Each inventory item must appear once per receipt',
  'A receipt rejects duplicate inventory lines'
);

select extensions.throws_ok(
  $SELECT public.apply_inventory_movement(
    (select id from public.inventory
     where product_id = '15151515-1515-4151-8151-151515151515'::uuid
       and variant_id is null),
    'adjustment'::public.movement_type_enum,
    1,
    'test',
    null,
    'Writer attempts manual adjustment'
  )$,
  '42501',
  'Missing permission: inventory.adjust',
  'Receiving permission does not grant manual stock-adjustment permission'
);

reset role;

set local role authenticated;

select extensions.throws_ok(
  $SELECT public.apply_inventory_movement(
    (select id from public.inventory
     where product_id = '15151515-1515-4151-8151-151515151515'::uuid
       and variant_id is null),
    'opening'::public.movement_type_enum,
    2,
    'unverified_opening',
    null,
    'Writer attempts an unverified opening balance'
  )$,
  '42501',
  'Missing permission: inventory.adjust',
  'Receiving permission cannot be used to post arbitrary opening balances'
);

reset role;

select * from extensions.finish();

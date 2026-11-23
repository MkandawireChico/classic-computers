-- Supplier invoices must match immutable GRNs and payments must never overrun balances.
create extension if not exists pgtap with schema extensions;
select extensions.plan(39);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('31313131-3131-4131-8131-313131313131','authenticated','authenticated','supplier-finance-test@example.invalid','',now(),
'{"provider":"email","providers":["email"]}'::jsonb,'{"full_name":"Supplier Finance Test"}'::jsonb,now(),now());
insert into public.roles(id,name,description)
values('32323232-3232-4232-8232-323232323232','pgTAP Supplier Finance','Supplier invoice and payment test permissions');
insert into public.role_permissions(role_id,permission_id)
select '32323232-3232-4232-8232-323232323232'::uuid,p.id
from public.permissions p
where p.key in ('inventory.write','suppliers.read','suppliers.finance.read','suppliers.finance.manage','suppliers.finance.approve');
insert into public.user_roles(user_id,role_id)
values('31313131-3131-4131-8131-313131313131','32323232-3232-4232-8232-323232323232');
insert into public.categories(id,name,slug)
values('33333333-3333-4333-8333-333333333333','Supplier Finance Test','supplier-finance-test');
insert into public.products(id,sku,slug,name,category_id,product_type,base_price,status)
values('34343434-3434-4434-8434-343434343434','PGTAP-SFIN-001','pgtap-supplier-finance-product','Supplier Finance Test Product',
'33333333-3333-4333-8333-333333333333','laptop'::public.product_type_enum,100,'published'::public.product_status_enum);
insert into public.suppliers(id,name,created_by)
values('35353535-3535-4535-8535-353535353535','Supplier Finance Test Supplier','31313131-3131-4131-8131-313131313131');

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('41414141-4141-4141-8141-414141414141','authenticated','authenticated','supplier-finance-approver@example.invalid','',now(),
'{"provider":"email","providers":["email"]}'::jsonb,'{"full_name":"Supplier Finance Approver"}'::jsonb,now(),now());
insert into public.roles(id,name,description)
values('42424242-4242-4242-8242-424242424242','pgTAP Supplier Finance Approver','Supplier statement reconciliation approval test');
insert into public.role_permissions(role_id,permission_id)
select '42424242-4242-4242-8242-424242424242'::uuid,p.id
from public.permissions p where p.key in ('suppliers.finance.read','suppliers.finance.approve');
insert into public.user_roles(user_id,role_id)
values('41414141-4141-4141-8141-414141414141','42424242-4242-4242-8242-424242424242');

set local request.jwt.claim.sub='31313131-3131-4131-8131-313131313131';
set local role authenticated;

select extensions.lives_ok(
 $$select public.receive_supplier_stock('35353535-3535-4535-8535-353535353535',
 jsonb_build_array(jsonb_build_object('inventory_id',(select id from public.inventory where product_id='34343434-3434-4434-8434-343434343434' and variant_id is null),'quantity',5,'unit_cost',50)),
 'SUP-INV-001','MWK','First supplier delivery')$$,
 'A supplier delivery creates a goods-received note for invoice matching'
);
select extensions.lives_ok(
 $$select public.receive_supplier_stock('35353535-3535-4535-8535-353535353535',
 jsonb_build_array(jsonb_build_object('inventory_id',(select id from public.inventory where product_id='34343434-3434-4434-8434-343434343434' and variant_id is null),'quantity',1,'unit_cost',50)),
 'SUP-INV-001','MWK','Second supplier delivery')$$,
 'A second delivery remains available for a separate invoice'
);

select extensions.throws_ok(
 $$select public.register_supplier_invoice('35353535-3535-4535-8535-353535353535','SUP-INV-001',
 array(select id from public.stock_receipts where notes='First supplier delivery'),
 current_date,null,251,'Incorrect invoice amount')$$,
 '22023','Invoice total must equal the total value of the matched goods-received notes',
 'Invoice matching rejects a total that differs from the matched receipts'
);
select extensions.lives_ok(
 $$select public.register_supplier_invoice('35353535-3535-4535-8535-353535353535','SUP-INV-001',
 array(select id from public.stock_receipts where notes='First supplier delivery'),
 current_date,current_date+14,250,'First supplier invoice')$$,
 'An invoice matching the exact GRN value is registered'
);
select extensions.is(
 (select count(*)::integer from public.supplier_invoice_receipts m join public.supplier_invoices i on i.id=m.supplier_invoice_id where i.supplier_invoice_reference='SUP-INV-001'),
 1,'The invoice retains its goods-received note match'
);
select extensions.is(
 (select balance_due from public.supplier_invoice_balances where supplier_invoice_reference='SUP-INV-001'),
 250::numeric,'A newly registered invoice starts with the full amount outstanding'
);
select extensions.lives_ok(
 $$select public.record_supplier_invoice_payment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 100,'bank_transfer','Test Bank','SFIN-PAY-001',true,'First instalment')$$,
 'A partial supplier payment is recorded'
);
select extensions.is(
 (select amount_paid from public.supplier_invoice_balances where supplier_invoice_reference='SUP-INV-001'),
 100::numeric,'The supplier statement reflects the recorded payment'
);
select extensions.is(
 (select balance_due from public.supplier_invoice_balances where supplier_invoice_reference='SUP-INV-001'),
 150::numeric,'The supplier statement calculates the remaining payable balance'
);
select extensions.throws_ok(
 $$select public.record_supplier_invoice_payment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 151,'bank_transfer','Test Bank','SFIN-PAY-OVER',true,'Overpayment attempt')$$,
 '22023','Payment exceeds the outstanding supplier invoice balance',
 'Supplier payment RPC rejects overpayment'
);
select extensions.throws_ok(
 $$select public.record_supplier_invoice_payment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 10,'bank_transfer','Test Bank','SFIN-PAY-001',true,'Duplicate reference')$$,
 '23505',null,'A provider reference cannot be posted twice'
);
select extensions.throws_ok(
 $$select public.register_supplier_invoice('35353535-3535-4535-8535-353535353535','SUP-INV-001',
 array(select id from public.stock_receipts where notes='Second supplier delivery'),
 current_date,null,50,'Duplicate supplier invoice reference')$$,
 '23505',null,'A supplier cannot register the same invoice reference twice'
);


select extensions.lives_ok(
 $$select public.record_supplier_payment_reversal(
 (select id from public.supplier_invoice_payments where provider_reference='SFIN-PAY-001'),
 'Test Bank','SFIN-REV-001',true,'Payment returned by bank')$$,
 'An original supplier payment can be reversed with a verified reference'
);
select extensions.is(
 (select amount_paid from public.supplier_invoice_balances where supplier_invoice_reference='SUP-INV-001'),
 0::numeric,'A payment reversal restores the invoice balance'
);
select extensions.throws_ok(
 $$select public.record_supplier_payment_reversal(
 (select id from public.supplier_invoice_payments where provider_reference='SFIN-PAY-001'),
 'Test Bank','SFIN-REV-002',true,'Second reversal attempt')$$,
 '23505',null,'The same supplier payment cannot be reversed twice'
);
select extensions.lives_ok(
 $$select public.record_supplier_invoice_adjustment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 'credit_note','SUP-CN-001',50,'Returned damaged item')$$,
 'A supplier credit note is recorded'
);
select extensions.is(
 (select adjusted_total from public.supplier_invoice_balances where supplier_invoice_reference='SUP-INV-001'),
 200::numeric,'A credit note reduces the adjusted invoice value'
);
select extensions.lives_ok(
 $$select public.record_supplier_invoice_adjustment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 'debit_note','SUP-DN-001',25,'Additional agreed delivery charge')$$,
 'A supplier debit note is recorded'
);
select extensions.is(
 (select adjusted_total from public.supplier_invoice_balances where supplier_invoice_reference='SUP-INV-001'),
 225::numeric,'A debit note increases the adjusted invoice value'
);
select extensions.throws_ok(
 $$select public.record_supplier_invoice_adjustment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 'credit_note','SUP-CN-001',10,'Duplicate credit note reference')$$,
 '23505',null,'A supplier adjustment reference cannot be duplicated on an invoice'
);

select extensions.throws_ok(
 $$select public.record_supplier_invoice_payment(
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),
 226,'bank_transfer','Test Bank','SFIN-PAY-AFTER-CREDIT',true,'Exceeds adjusted balance')$$,
 '22023','Payment exceeds the outstanding adjusted supplier invoice balance',
 'Supplier payment validation respects credit and debit note adjustments'
);
select extensions.lives_ok(
 $$select public.create_supplier_reconciliation(
 '35353535-3535-4535-8535-353535353535','MWK',current_date,current_date,current_date,225,'April supplier statement')$$,
 'A supplier statement reconciliation is created'
);
select extensions.is(
 (select internal_ledger_balance from public.supplier_reconciliations order by created_at desc limit 1),
 225::numeric,'The reconciliation snapshots the internal payable balance'
);
select extensions.is(
 (select balance_variance from public.supplier_reconciliations order by created_at desc limit 1),
 0::numeric,'The supplier statement and internal ledger balances agree'
);
select extensions.throws_ok(
 $$select public.submit_supplier_reconciliation((select id from public.supplier_reconciliations order by created_at desc limit 1))$$,
 '22023','Add at least one supplier statement line before submission',
 'An empty supplier reconciliation cannot be submitted'
);
select extensions.lives_ok(
 $$select public.add_supplier_reconciliation_line(
 (select id from public.supplier_reconciliations order by created_at desc limit 1),
 'SUP-INV-001','invoice',current_date,'charge',250,'supplier_invoice',
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),'Matched supplier invoice')$$,
 'A supplier statement invoice line can be matched to the internal invoice'
);
select extensions.is(
 (select match_status from public.supplier_reconciliation_lines where statement_reference='SUP-INV-001'),
 'matched','An exact supplier invoice match is marked matched'
);
select extensions.lives_ok(
 $$select public.add_supplier_reconciliation_line(
 (select id from public.supplier_reconciliations order by created_at desc limit 1),
 'GRN-PARTIAL','goods_received',current_date,'charge',25,'stock_receipt',
 (select id from public.stock_receipts where notes='Second supplier delivery'),'Partially matched goods received note')$$,
 'A supplier statement line can be partially matched to a goods-received note'
);
select extensions.is(
 (select match_status from public.supplier_reconciliation_lines where statement_reference='GRN-PARTIAL'),
 'partially_matched','A statement line below the internal document value is marked partially matched'
);
select extensions.throws_ok(
 $$select public.add_supplier_reconciliation_line(
 (select id from public.supplier_reconciliations order by created_at desc limit 1),
 'SUP-INV-DUP','invoice',current_date,'charge',250,'supplier_invoice',
 (select id from public.supplier_invoices where supplier_invoice_reference='SUP-INV-001'),'Duplicate internal document match')$$,
 '23505',null,'An internal supplier document cannot be matched twice in one reconciliation'
);
select extensions.lives_ok(
 $$select public.add_supplier_reconciliation_line(
 (select id from public.supplier_reconciliations order by created_at desc limit 1),
 'EXT-ADJ-001','other',current_date,'charge',10,null,null,'Unidentified supplier charge')$$,
 'An unmatched supplier statement line can be recorded for investigation'
);
select extensions.is(
 (select count(*)::integer from public.supplier_reconciliation_lines
  where reconciliation_id=(select id from public.supplier_reconciliations order by created_at desc limit 1)
  and match_status='unmatched'),
 1,'Unmatched statement lines remain visible'
);
select extensions.lives_ok(
 $$select public.submit_supplier_reconciliation((select id from public.supplier_reconciliations order by created_at desc limit 1))$$,
 'A draft supplier reconciliation can be submitted'
);
select extensions.is(
 (select status from public.supplier_reconciliations order by created_at desc limit 1),
 'submitted','Submission moves the reconciliation into independent review'
);
select extensions.throws_ok(
 $$select public.decide_supplier_reconciliation((select id from public.supplier_reconciliations order by created_at desc limit 1),true,'Approved with unmatched supplier charge documented')$$,
 '42501','A different authorised approver must review this reconciliation',
 'The reconciliation creator cannot approve their own submission'
);
set local request.jwt.claim.sub='41414141-4141-4141-8141-414141414141';
select extensions.throws_ok(
 $$select public.decide_supplier_reconciliation((select id from public.supplier_reconciliations order by created_at desc limit 1),true,null)$$,
 '22023','Document the reason for approving a reconciliation with unresolved differences',
 'Approval with unmatched statement lines requires a documented rationale'
);
select extensions.lives_ok(
 $$select public.decide_supplier_reconciliation((select id from public.supplier_reconciliations order by created_at desc limit 1),true,'Approved with unmatched supplier charge documented')$$,
 'A separate authorised approver can approve the supplier reconciliation'
);
select extensions.is(
 (select status from public.supplier_reconciliations order by created_at desc limit 1),
 'approved','Approval records the final reconciliation status'
);
select extensions.is(
 (select count(*)::integer from public.supplier_reconciliation_events
  where reconciliation_id=(select id from public.supplier_reconciliations order by created_at desc limit 1)),
 6,'The reconciliation preserves creation, line, submission and approval events'
);

reset role;
select * from extensions.finish();

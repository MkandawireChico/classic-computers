-- Private supplier document repository
-- Document readers need read-only access to linked record labels and ownership.
create policy "supplier document readers can read linked supplier records" on public.suppliers for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document readers can read linked invoices" on public.supplier_invoices for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document readers can read linked GRNs" on public.stock_receipts for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document readers can read linked purchase orders" on public.purchase_orders for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document readers can read linked reconciliations" on public.supplier_reconciliations for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document readers can read linked invoice adjustments" on public.supplier_invoice_adjustments for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document readers can read linked invoice payments" on public.supplier_invoice_payments for select to authenticated using(public.has_permission(auth.uid(),'suppliers.documents.read'));

 with immutable metadata and record links.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('supplier-documents','supplier-documents',false,15728640,
 array['application/pdf','image/jpeg','image/png','image/webp','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict(id) do update set public=false,file_size_limit=15728640,
 allowed_mime_types=excluded.allowed_mime_types;

create table public.supplier_documents(
 id uuid primary key default gen_random_uuid(),
 supplier_id uuid not null references public.suppliers(id) on delete restrict,
 record_type text not null check(record_type in ('supplier','purchase_order','stock_receipt','supplier_invoice','supplier_reconciliation','supplier_invoice_adjustment','supplier_invoice_payment')),
 record_id uuid not null,
 document_type text not null check(document_type in ('supplier_invoice','supplier_statement','purchase_order','delivery_note','goods_received_note','credit_note','debit_note','payment_proof','reconciliation_evidence','tax_document','correspondence','other')),
 document_reference text,
 original_file_name text not null check(length(btrim(original_file_name)) between 1 and 255),
 storage_path text not null unique,
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png','image/webp','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
 file_size_bytes bigint not null check(file_size_bytes between 1 and 15728640),
 description text check(description is null or length(description)<=1000),
 uploaded_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 check(storage_path ~ ('^'||supplier_id::text||'/[0-9a-fA-F-]{36}\.(pdf|jpg|jpeg|png|webp|csv|xlsx)$'))
);
create index supplier_documents_supplier_date_idx on public.supplier_documents(supplier_id,created_at desc,id);
create index supplier_documents_record_idx on public.supplier_documents(record_type,record_id,created_at desc);
alter table public.supplier_documents enable row level security;
create policy "supplier document readers can read metadata"
 on public.supplier_documents for select to authenticated
 using(public.has_permission(auth.uid(),'suppliers.documents.read'));
grant select on public.supplier_documents to authenticated;
create trigger supplier_documents_append_only
 before update or delete on public.supplier_documents
 for each row execute function public.reject_supplier_finance_mutation();

create policy "supplier document readers can download private files"
 on storage.objects for select to authenticated
 using(bucket_id='supplier-documents' and public.has_permission(auth.uid(),'suppliers.documents.read'));
create policy "supplier document managers can upload private files"
 on storage.objects for insert to authenticated
 with check(bucket_id='supplier-documents'
  and public.has_permission(auth.uid(),'suppliers.documents.manage')
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}

create or replace function public.register_supplier_document(
 p_supplier_id uuid,p_record_type text,p_record_id uuid,p_document_type text,
 p_document_reference text,p_original_file_name text,p_storage_path text,
 p_mime_type text,p_file_size_bytes bigint,p_description text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();v_record_supplier uuid;v_document_id uuid;
 v_extension text;v_object_size bigint;v_object_mime text;v_object_size bigint;v_object_mime text;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.documents.manage') then
  raise exception 'Missing permission: suppliers.documents.manage' using errcode='42501';
 end if;
 if p_supplier_id is null or p_record_id is null then raise exception 'Choose a supplier and linked record' using errcode='22023'; end if;
 if p_record_type not in ('supplier','purchase_order','stock_receipt','supplier_invoice','supplier_reconciliation','supplier_invoice_adjustment','supplier_invoice_payment') then raise exception 'Unsupported supplier document record type' using errcode='22023'; end if;
 if p_document_type not in ('supplier_invoice','supplier_statement','purchase_order','delivery_note','goods_received_note','credit_note','debit_note','payment_proof','reconciliation_evidence','tax_document','correspondence','other') then raise exception 'Unsupported supplier document type' using errcode='22023'; end if;
 if p_mime_type not in ('application/pdf','image/jpeg','image/png','image/webp','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') then raise exception 'Unsupported supplier document format' using errcode='22023'; end if;
 if p_file_size_bytes is null or p_file_size_bytes not between 1 and 15728640 then raise exception 'Supplier documents must be 15MB or smaller' using errcode='22023'; end if;
 if p_original_file_name is null or length(btrim(p_original_file_name)) not between 1 and 255 then raise exception 'Enter a valid original file name' using errcode='22023'; end if;
 if p_description is not null and length(p_description)>1000 then raise exception 'Document description is too long' using errcode='22023'; end if;
 v_extension:=case p_mime_type when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' when 'text/csv' then 'csv' else 'xlsx' end;
 if p_storage_path !~* ('^'||p_supplier_id::text||'/[0-9a-f-]{36}\.'||v_extension||'$') then raise exception 'Supplier document storage path is invalid' using errcode='22023'; end if;
 select (o.metadata->>'size')::bigint,o.metadata->>'mimetype'
 into v_object_size,v_object_mime
 from storage.objects o where o.bucket_id='supplier-documents' and o.name=p_storage_path;
 if not found then raise exception 'Uploaded supplier document could not be verified' using errcode='P0002'; end if;
 if v_object_size is distinct from p_file_size_bytes or v_object_mime is distinct from p_mime_type then
  raise exception 'Uploaded document metadata does not match the stored object' using errcode='22023';
 end if;
 case p_record_type
  when 'supplier' then select s.id into v_record_supplier from public.suppliers s where s.id=p_record_id;
  when 'purchase_order' then select po.supplier_id into v_record_supplier from public.purchase_orders po where po.id=p_record_id;
  when 'stock_receipt' then select r.supplier_id into v_record_supplier from public.stock_receipts r where r.id=p_record_id;
  when 'supplier_invoice' then select i.supplier_id into v_record_supplier from public.supplier_invoices i where i.id=p_record_id;
  when 'supplier_reconciliation' then select r.supplier_id into v_record_supplier from public.supplier_reconciliations r where r.id=p_record_id;
  when 'supplier_invoice_adjustment' then select i.supplier_id into v_record_supplier from public.supplier_invoice_adjustments a join public.supplier_invoices i on i.id=a.supplier_invoice_id where a.id=p_record_id;
  when 'supplier_invoice_payment' then select i.supplier_id into v_record_supplier from public.supplier_invoice_payments p join public.supplier_invoices i on i.id=p.supplier_invoice_id where p.id=p_record_id;
 end case;
 if v_record_supplier is null then raise exception 'Linked supplier record was not found' using errcode='P0002'; end if;
 if v_record_supplier<>p_supplier_id then raise exception 'Linked record belongs to another supplier' using errcode='22023'; end if;
 insert into public.supplier_documents(supplier_id,record_type,record_id,document_type,document_reference,original_file_name,storage_path,mime_type,file_size_bytes,description,uploaded_by)
 values(p_supplier_id,p_record_type,p_record_id,p_document_type,nullif(btrim(p_document_reference),''),btrim(p_original_file_name),p_storage_path,p_mime_type,p_file_size_bytes,nullif(btrim(p_description),''),v_user)
 returning id into v_document_id;
 perform public.log_audit_event('procurement.supplier_document_uploaded','supplier_document',v_document_id,
  jsonb_build_object('supplier_id',p_supplier_id,'record_type',p_record_type,'record_id',p_record_id,'document_type',p_document_type,'mime_type',p_mime_type,'file_size_bytes',p_file_size_bytes));
 return v_document_id;
end;
$function$;
revoke all on function public.register_supplier_document(uuid,text,uuid,text,text,text,text,text,bigint,text) from public,anon;
grant execute on function public.register_supplier_document(uuid,text,uuid,text,text,text,text,text,bigint,text) to authenticated;

insert into public.permissions(key,description) values
 ('suppliers.documents.read','View and download private supplier documents.'),
 ('suppliers.documents.manage','Upload supplier documents and link them to procurement and finance records.')
on conflict(key) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key in ('suppliers.documents.read','suppliers.documents.manage')
on conflict do nothing;

comment on table public.supplier_documents is 'Immutable metadata and private storage links for supplier procurement and finance evidence.';

  and exists(select 1 from public.suppliers s where s.id=(storage.foldername(name))[1]::uuid));
create policy "supplier document managers can remove unregistered uploads"
 on storage.objects for delete to authenticated
 using(bucket_id='supplier-documents'
  and public.has_permission(auth.uid(),'suppliers.documents.manage')
  and not exists(select 1 from public.supplier_documents d where d.storage_path=name));

create or replace function public.register_supplier_document(
 p_supplier_id uuid,p_record_type text,p_record_id uuid,p_document_type text,
 p_document_reference text,p_original_file_name text,p_storage_path text,
 p_mime_type text,p_file_size_bytes bigint,p_description text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();v_record_supplier uuid;v_document_id uuid;
 v_extension text;v_expected_path text;
begin
 if v_user is null or not public.has_permission(v_user,'suppliers.documents.manage') then
  raise exception 'Missing permission: suppliers.documents.manage' using errcode='42501';
 end if;
 if p_supplier_id is null or p_record_id is null then raise exception 'Choose a supplier and linked record' using errcode='22023'; end if;
 if p_record_type not in ('supplier','purchase_order','stock_receipt','supplier_invoice','supplier_reconciliation','supplier_invoice_adjustment','supplier_invoice_payment') then raise exception 'Unsupported supplier document record type' using errcode='22023'; end if;
 if p_document_type not in ('supplier_invoice','supplier_statement','purchase_order','delivery_note','goods_received_note','credit_note','debit_note','payment_proof','reconciliation_evidence','tax_document','correspondence','other') then raise exception 'Unsupported supplier document type' using errcode='22023'; end if;
 if p_mime_type not in ('application/pdf','image/jpeg','image/png','image/webp','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') then raise exception 'Unsupported supplier document format' using errcode='22023'; end if;
 if p_file_size_bytes is null or p_file_size_bytes not between 1 and 15728640 then raise exception 'Supplier documents must be 15MB or smaller' using errcode='22023'; end if;
 if p_original_file_name is null or length(btrim(p_original_file_name)) not between 1 and 255 then raise exception 'Enter a valid original file name' using errcode='22023'; end if;
 if p_description is not null and length(p_description)>1000 then raise exception 'Document description is too long' using errcode='22023'; end if;
 v_extension:=case p_mime_type when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' when 'text/csv' then 'csv' else 'xlsx' end;
 if p_storage_path !~* ('^'||p_supplier_id::text||'/[0-9a-f-]{36}\.'||v_extension||'$') then raise exception 'Supplier document storage path is invalid' using errcode='22023'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='supplier-documents' and o.name=p_storage_path) then raise exception 'Uploaded supplier document could not be verified' using errcode='P0002'; end if;
 case p_record_type
  when 'supplier' then select s.id into v_record_supplier from public.suppliers s where s.id=p_record_id;
  when 'purchase_order' then select po.supplier_id into v_record_supplier from public.purchase_orders po where po.id=p_record_id;
  when 'stock_receipt' then select r.supplier_id into v_record_supplier from public.stock_receipts r where r.id=p_record_id;
  when 'supplier_invoice' then select i.supplier_id into v_record_supplier from public.supplier_invoices i where i.id=p_record_id;
  when 'supplier_reconciliation' then select r.supplier_id into v_record_supplier from public.supplier_reconciliations r where r.id=p_record_id;
  when 'supplier_invoice_adjustment' then select i.supplier_id into v_record_supplier from public.supplier_invoice_adjustments a join public.supplier_invoices i on i.id=a.supplier_invoice_id where a.id=p_record_id;
  when 'supplier_invoice_payment' then select i.supplier_id into v_record_supplier from public.supplier_invoice_payments p join public.supplier_invoices i on i.id=p.supplier_invoice_id where p.id=p_record_id;
 end case;
 if v_record_supplier is null then raise exception 'Linked supplier record was not found' using errcode='P0002'; end if;
 if v_record_supplier<>p_supplier_id then raise exception 'Linked record belongs to another supplier' using errcode='22023'; end if;
 insert into public.supplier_documents(supplier_id,record_type,record_id,document_type,document_reference,original_file_name,storage_path,mime_type,file_size_bytes,description,uploaded_by)
 values(p_supplier_id,p_record_type,p_record_id,p_document_type,nullif(btrim(p_document_reference),''),btrim(p_original_file_name),p_storage_path,p_mime_type,p_file_size_bytes,nullif(btrim(p_description),''),v_user)
 returning id into v_document_id;
 perform public.log_audit_event('procurement.supplier_document_uploaded','supplier_document',v_document_id,
  jsonb_build_object('supplier_id',p_supplier_id,'record_type',p_record_type,'record_id',p_record_id,'document_type',p_document_type,'mime_type',p_mime_type,'file_size_bytes',p_file_size_bytes));
 return v_document_id;
end;
$function$;
revoke all on function public.register_supplier_document(uuid,text,uuid,text,text,text,text,text,bigint,text) from public,anon;
grant execute on function public.register_supplier_document(uuid,text,uuid,text,text,text,text,text,bigint,text) to authenticated;

insert into public.permissions(key,description) values
 ('suppliers.documents.read','View and download private supplier documents.'),
 ('suppliers.documents.manage','Upload supplier documents and link them to procurement and finance records.')
on conflict(key) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key in ('suppliers.documents.read','suppliers.documents.manage')
on conflict do nothing;

comment on table public.supplier_documents is 'Immutable metadata and private storage links for supplier procurement and finance evidence.';

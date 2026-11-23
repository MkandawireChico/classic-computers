-- Create one itemised invoice for each order and synchronize its verified payment ledger.
do $$ begin
  if exists (select 1 from public.business_documents where source_type='order' and document_type='invoice' and source_id is not null group by source_id having count(*)>1) then
    raise exception 'Duplicate order invoices exist. Reconcile them before applying this migration.';
  end if;
end $$;
create unique index if not exists business_documents_one_invoice_per_order
  on public.business_documents(source_id) where source_type='order' and document_type='invoice' and source_id is not null;

create or replace function public.issue_order_invoice(p_order_id uuid)
returns table(document_id uuid, document_number bigint)
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_customer_name text;
  v_customer_phone text;
  v_document_id uuid;
  v_document_number bigint;
begin
  if auth.uid() is null or not public.has_permission(auth.uid(), 'orders.write') then raise exception 'Order write permission required.'; end if;
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.currency <> 'MWK' then raise exception 'Only MWK orders can be invoiced with the current business document system.'; end if;
  select coalesce(pr.full_name, v_order.guest_name, 'Customer'), coalesce(pr.phone, v_order.guest_phone)
    into v_customer_name, v_customer_phone
    from (select 1) seed left join public.profiles pr on pr.id=v_order.customer_id;
  select d.id, d.document_number into v_document_id, v_document_number
    from public.business_documents d where d.source_type='order' and d.source_id=p_order_id and d.document_type='invoice' limit 1;
  if v_document_id is not null then return query select v_document_id, v_document_number; return; end if;
  if not exists(select 1 from public.order_items where order_id=p_order_id) then raise exception 'Order has no items to invoice.'; end if;
  insert into public.business_documents (document_type, document_number, source_type, source_id, customer_id, customer_name, customer_email, customer_phone, currency, status, subtotal, discount_amount, discount_reason, vat_rate, ppda_rate, notes, issued_at)
  values ('invoice', 0, 'order', p_order_id, v_order.customer_id, v_customer_name, v_order.guest_email, v_customer_phone, 'MWK', 'draft', v_order.subtotal, v_order.discount_total,
    case when v_order.discount_total > 0 then 'Discounts applied at checkout' else null end,
    0, 0, 'Order ' || v_order.order_number || '. Fulfilment: ' || v_order.fulfillment_type::text || '.', now())
  returning id, business_documents.document_number into v_document_id, v_document_number;
  insert into public.business_document_items (document_id, description, quantity, unit_price, line_total, product_id, variant_id, sort_order)
  select v_document_id, oi.product_name_snapshot || case when nullif(oi.sku_snapshot,'') is null then '' else ' (SKU ' || oi.sku_snapshot || ')' end,
    oi.quantity, oi.unit_price, oi.line_total, oi.product_id, oi.variant_id, row_number() over(order by oi.id)::integer - 1
  from public.order_items oi where oi.order_id=p_order_id;
  update public.business_documents set status='issued', issued_at=now() where id=v_document_id and status='draft';
  insert into public.business_document_transactions (document_id, transaction_type, amount, currency, provider, provider_reference, provider_checked, recorded_by, created_at, notes)
  select v_document_id, t.transaction_type, t.amount, t.currency, case when length(trim(t.provider)) < 2 then 'Order ' || t.provider else t.provider end, 'order-ledger-' || t.id::text, true, null, t.created_at,
    'Imported from verified order payment ledger. Original reference: ' || coalesce(t.provider_reference, 'not supplied')
  from public.order_payment_transactions t where t.order_id=p_order_id order by t.created_at, t.id;
  return query select v_document_id, v_document_number;
end;
$$;
revoke all on function public.issue_order_invoice(uuid) from public, anon;
grant execute on function public.issue_order_invoice(uuid) to authenticated;

create or replace function public.mirror_order_payment_to_business_invoice()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_document_id uuid;
begin
  select d.id into v_document_id from public.business_documents d
  where d.source_type='order' and d.source_id=new.order_id and d.document_type='invoice' limit 1;
  if v_document_id is null then return new; end if;
  insert into public.business_document_transactions (document_id, transaction_type, amount, currency, provider, provider_reference, provider_checked, recorded_by, created_at, notes)
  values (v_document_id, new.transaction_type, new.amount, new.currency, case when length(trim(new.provider)) < 2 then 'Order ' || new.provider else new.provider end, 'order-ledger-' || new.id::text, true, null, new.created_at,
    'Synchronized from verified order payment ledger. Original reference: ' || coalesce(new.provider_reference, 'not supplied'));
  return new;
end;
$$;
drop trigger if exists mirror_order_payment_to_business_invoice_trigger on public.order_payment_transactions;
create trigger mirror_order_payment_to_business_invoice_trigger after insert on public.order_payment_transactions
for each row execute function public.mirror_order_payment_to_business_invoice();
revoke all on function public.mirror_order_payment_to_business_invoice() from public, anon, authenticated;

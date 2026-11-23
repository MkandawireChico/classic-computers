-- Atomically convert an accepted quotation into one issued invoice.
create or replace function public.convert_accepted_quotation_to_invoice(p_quotation_id uuid)
returns table(invoice_id uuid, invoice_number bigint)
language plpgsql security definer set search_path = ''
as $$
declare
  v_quote public.business_documents%rowtype;
  v_invoice_id uuid;
  v_invoice_number bigint;
begin
  select * into v_quote from public.business_documents where id=p_quotation_id and document_type='quotation' for update;
  if not found then raise exception 'Quotation not found.'; end if;
  if v_quote.status <> 'accepted' then raise exception 'Only customer-accepted quotations can become invoices.'; end if;
  if v_quote.source_type='repair' and not public.has_permission(auth.uid(),'repairs.write') then raise exception 'Repair write permission required.';
  elsif v_quote.source_type='order' and not public.has_permission(auth.uid(),'orders.write') then raise exception 'Order write permission required.';
  elsif v_quote.source_type='rental' and not public.has_permission(auth.uid(),'rentals.write') then raise exception 'Rental write permission required.';
  elsif v_quote.source_type not in ('repair','order','rental') then raise exception 'Unsupported quotation source.';
  end if;
  select id, document_number into v_invoice_id, v_invoice_number from public.business_documents
    where origin_document_id=p_quotation_id and document_type='invoice' limit 1;
  if v_invoice_id is not null then return query select v_invoice_id, v_invoice_number; return; end if;
  if not exists(select 1 from public.business_document_items where document_id=p_quotation_id) then raise exception 'The quotation has no saved line items.'; end if;
  insert into public.business_documents (document_type, source_type, source_id, origin_document_id, customer_id, customer_name, customer_email, customer_phone, billing_address, currency, status, subtotal, discount_amount, discount_reason, taxable_amount, vat_rate, vat_amount, ppda_rate, ppda_amount, grand_total, notes, terms)
  values ('invoice',v_quote.source_type,v_quote.source_id,v_quote.id,v_quote.customer_id,v_quote.customer_name,v_quote.customer_email,v_quote.customer_phone,v_quote.billing_address,v_quote.currency,'draft',v_quote.subtotal,v_quote.discount_amount,v_quote.discount_reason,v_quote.taxable_amount,v_quote.vat_rate,v_quote.vat_amount,v_quote.ppda_rate,v_quote.ppda_amount,v_quote.grand_total,v_quote.notes,v_quote.terms)
  returning id, document_number into v_invoice_id, v_invoice_number;
  insert into public.business_document_items (document_id,description,quantity,unit_price,line_total,product_id,variant_id,sort_order)
  select v_invoice_id,description,quantity,unit_price,line_total,product_id,variant_id,sort_order
  from public.business_document_items where document_id=p_quotation_id order by sort_order;
  update public.business_documents set status='issued',issued_at=now() where id=v_invoice_id and status='draft';
  return query select v_invoice_id, v_invoice_number;
end;
$$;
revoke all on function public.convert_accepted_quotation_to_invoice(uuid) from public, anon;
grant execute on function public.convert_accepted_quotation_to_invoice(uuid) to authenticated;

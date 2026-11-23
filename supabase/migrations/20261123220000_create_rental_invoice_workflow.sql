-- Generate an issued, itemised invoice from an agreed rental charge.
-- One invoice per rental; repeated requests return the existing invoice.
do $$
begin
  if exists (
    select 1 from public.business_documents
    where source_type = 'rental' and document_type = 'invoice' and source_id is not null
    group by source_id having count(*) > 1
  ) then raise exception 'Duplicate rental invoices exist. Reconcile them before applying this migration.'; end if;
end $$;

create unique index if not exists business_documents_one_invoice_per_rental
  on public.business_documents(source_id)
  where source_type = 'rental' and document_type = 'invoice' and source_id is not null;

create or replace function public.issue_rental_invoice(p_booking_id uuid)
returns table(document_id uuid, document_number bigint)
language plpgsql security definer set search_path = ''
as $$
declare
  v_booking public.rental_bookings%rowtype;
  v_product_name text;
  v_customer_name text;
  v_document_id uuid;
  v_document_number bigint;
begin
  if auth.uid() is null or not public.has_permission(auth.uid(), 'rentals.write') then raise exception 'Rental write permission required.'; end if;
  select * into v_booking from public.rental_bookings where id = p_booking_id for update;
  if not found then raise exception 'Rental booking not found.'; end if;
  if v_booking.status in ('requested', 'cancelled') then raise exception 'Approve the rental before issuing its invoice.'; end if;
  if v_booking.total_charge is null then raise exception 'Set the agreed rental charge before issuing an invoice.'; end if;
  if v_booking.total_charge < 0 then raise exception 'Rental charge is invalid.'; end if;
  select p.name into v_product_name from public.rental_products rp join public.products p on p.id = rp.product_id where rp.id = v_booking.rental_product_id;
  if v_product_name is null then raise exception 'Rental product details are unavailable.'; end if;
  select coalesce(pr.full_name, v_booking.guest_name, 'Customer') into v_customer_name
  from (select 1) seed left join public.profiles pr on pr.id = v_booking.customer_id;
  select d.id, d.document_number into v_document_id, v_document_number
  from public.business_documents d where d.source_type = 'rental' and d.source_id = p_booking_id and d.document_type = 'invoice' limit 1;
  if v_document_id is not null then return query select v_document_id, v_document_number; return; end if;
  insert into public.business_documents (document_type, document_number, source_type, source_id, customer_id, customer_name, customer_email, customer_phone, currency, status, notes, issued_at)
  values ('invoice', 0, 'rental', p_booking_id, v_booking.customer_id, v_customer_name, v_booking.guest_email, v_booking.guest_phone, 'MWK', 'draft',
    'Rental period: ' || v_booking.start_date::text || ' to ' || v_booking.end_date::text || '. Quantity: ' || v_booking.quantity::text || '.', now())
  returning id, business_documents.document_number into v_document_id, v_document_number;
  insert into public.business_document_items (document_id, description, quantity, unit_price, line_total, sort_order)
  values (v_document_id, v_product_name || ' rental (' || v_booking.start_date::text || ' to ' || v_booking.end_date::text || ', quantity ' || v_booking.quantity::text || ')', 1, v_booking.total_charge, v_booking.total_charge, 0);
  update public.business_documents set status = 'issued', issued_at = now() where id = v_document_id and status = 'draft';
  return query select v_document_id, v_document_number;
end;
$$;
revoke all on function public.issue_rental_invoice(uuid) from public, anon;
grant execute on function public.issue_rental_invoice(uuid) to authenticated;
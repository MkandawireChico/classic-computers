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
  insert into public.business_documents (document_type, document_number, source_type, source_id, customer_id, customer_name, customer_email, customer_phone, currency, status, vat_rate, ppda_rate, notes, issued_at)
  values ('invoice', 0, 'rental', p_booking_id, v_booking.customer_id, v_customer_name, v_booking.guest_email, v_booking.guest_phone, 'MWK', 'draft', 0, 0,
    'Rental period: ' || v_booking.start_date::text || ' to ' || v_booking.end_date::text || '. Quantity: ' || v_booking.quantity::text || '.', now())
  returning id, business_documents.document_number into v_document_id, v_document_number;
  insert into public.business_document_items (document_id, description, quantity, unit_price, line_total, sort_order)
  values (v_document_id, v_product_name || ' rental (' || v_booking.start_date::text || ' to ' || v_booking.end_date::text || ', quantity ' || v_booking.quantity::text || ')', 1, v_booking.total_charge, v_booking.total_charge, 0);
  update public.business_documents set status = 'issued', issued_at = now() where id = v_document_id and status = 'draft';

  -- Bring earlier rental payments and refunds into the invoice ledger.
  insert into public.business_document_transactions (document_id, transaction_type, amount, currency, provider, provider_reference, provider_checked, recorded_by, created_at, notes)
  select v_document_id, t.transaction_type, t.amount, 'MWK', t.provider,
    'rental-' || t.id::text, true, t.created_by, t.created_at, 'Imported from rental ledger. Original reference: ' || coalesce(t.provider_reference, 'not supplied')
  from public.rental_payment_transactions t
  where t.booking_id = p_booking_id
  order by t.created_at, t.id;

  return query select v_document_id, v_document_number;
end;
$$;
revoke all on function public.issue_rental_invoice(uuid) from public, anon;
grant execute on function public.issue_rental_invoice(uuid) to authenticated;
-- Mirror future rental ledger entries into the issued invoice ledger.
create or replace function public.mirror_rental_payment_to_business_invoice()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_document_id uuid;
begin
  select d.id into v_document_id from public.business_documents d
  where d.source_type = 'rental' and d.source_id = new.booking_id and d.document_type = 'invoice'
  limit 1;
  if v_document_id is null then return new; end if;
  insert into public.business_document_transactions (document_id, transaction_type, amount, currency, provider, provider_reference, provider_checked, recorded_by, created_at, notes)
  values (v_document_id, new.transaction_type, new.amount, 'MWK', new.provider,
    'rental-' || new.id::text, true, new.created_by, new.created_at, 'Synchronized from rental payment ledger. Original reference: ' || coalesce(new.provider_reference, 'not supplied'));
  return new;
end;
$$;

drop trigger if exists mirror_rental_payment_to_business_invoice_trigger on public.rental_payment_transactions;
create trigger mirror_rental_payment_to_business_invoice_trigger
after insert on public.rental_payment_transactions
for each row execute function public.mirror_rental_payment_to_business_invoice();
revoke all on function public.mirror_rental_payment_to_business_invoice() from public, anon, authenticated;

-- Keep the agreed charge immutable after an invoice is issued.
create or replace function public.set_rental_charge(p_booking_id uuid, p_total_charge numeric)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_paid numeric(12,2);
  v_refunded numeric(12,2);
begin
  if auth.uid() is null or not public.has_permission(auth.uid(), 'rentals.write') then raise exception 'You do not have permission to change rental charges'; end if;
  if p_booking_id is null or p_total_charge is null or p_total_charge < 0 or p_total_charge > 1000000000 or p_total_charge <> round(p_total_charge, 2) then raise exception 'Invalid rental charge'; end if;
  perform 1 from public.rental_bookings where id = p_booking_id for update;
  if not found then raise exception 'Rental booking not found'; end if;
  if exists (select 1 from public.business_documents where source_type = 'rental' and source_id = p_booking_id and document_type = 'invoice') then
    raise exception 'Rental charge cannot change after its invoice has been issued';
  end if;
  select coalesce(sum(amount) filter (where transaction_type = 'payment'), 0),
         coalesce(sum(amount) filter (where transaction_type = 'refund'), 0)
    into v_paid, v_refunded from public.rental_payment_transactions where booking_id = p_booking_id;
  if p_total_charge < v_paid - v_refunded then raise exception 'Agreed charge cannot be lower than verified funds already received'; end if;
  update public.rental_bookings set total_charge = p_total_charge where id = p_booking_id;
end;
$$;
revoke all on function public.set_rental_charge(uuid, numeric) from public, anon, authenticated;
grant execute on function public.set_rental_charge(uuid, numeric) to authenticated;

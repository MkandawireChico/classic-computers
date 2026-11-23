-- Preserve order-level checkout discounts when generating an invoice.
-- Restrict document reads to the permission scope matching each source module.

drop policy if exists "Staff can read business documents" on public.business_documents;
create policy "Customers and source-scoped staff read business documents"
on public.business_documents
for select to authenticated
using (
  customer_id = auth.uid()
  or (source_type = 'repair' and public.has_permission(auth.uid(), 'repairs.read'))
  or (source_type = 'order' and public.has_permission(auth.uid(), 'orders.read'))
  or (source_type = 'rental' and public.has_permission(auth.uid(), 'rentals.read'))
  or (source_type = 'manual' and (
    public.has_permission(auth.uid(), 'orders.read')
    or public.has_permission(auth.uid(), 'repairs.read')
    or public.has_permission(auth.uid(), 'rentals.read')
  ))
);

drop policy if exists "Staff can read business document items" on public.business_document_items;
create policy "Customers and source-scoped staff read business document items"
on public.business_document_items
for select to authenticated
using (
  exists (
    select 1 from public.business_documents d
    where d.id = document_id and (
      d.customer_id = auth.uid()
      or (d.source_type = 'repair' and public.has_permission(auth.uid(), 'repairs.read'))
      or (d.source_type = 'order' and public.has_permission(auth.uid(), 'orders.read'))
      or (d.source_type = 'rental' and public.has_permission(auth.uid(), 'rentals.read'))
      or (d.source_type = 'manual' and (
        public.has_permission(auth.uid(), 'orders.read')
        or public.has_permission(auth.uid(), 'repairs.read')
        or public.has_permission(auth.uid(), 'rentals.read')
      ))
    )
  )
);

drop policy if exists "Customers and staff read invoice transactions" on public.business_document_transactions;
create policy "Customers and source-scoped staff read invoice transactions"
on public.business_document_transactions
for select to authenticated
using (
  exists (
    select 1 from public.business_documents d
    where d.id = document_id and (
      d.customer_id = auth.uid()
      or (d.source_type = 'repair' and public.has_permission(auth.uid(), 'repairs.read'))
      or (d.source_type = 'order' and public.has_permission(auth.uid(), 'orders.read'))
      or (d.source_type = 'rental' and public.has_permission(auth.uid(), 'rentals.read'))
      or (d.source_type = 'manual' and (
        public.has_permission(auth.uid(), 'orders.read')
        or public.has_permission(auth.uid(), 'repairs.read')
        or public.has_permission(auth.uid(), 'rentals.read')
      ))
    )
  )
);

drop policy if exists "Customers and staff read document decisions" on public.business_document_decisions;
create policy "Customers and source-scoped staff read document decisions"
on public.business_document_decisions
for select to authenticated
using (
  customer_id = auth.uid()
  or exists (
    select 1 from public.business_documents d
    where d.id = document_id and (
      (d.source_type = 'repair' and public.has_permission(auth.uid(), 'repairs.read'))
      or (d.source_type = 'order' and public.has_permission(auth.uid(), 'orders.read'))
      or (d.source_type = 'rental' and public.has_permission(auth.uid(), 'rentals.read'))
      or (d.source_type = 'manual' and (
        public.has_permission(auth.uid(), 'orders.read')
        or public.has_permission(auth.uid(), 'repairs.read')
        or public.has_permission(auth.uid(), 'rentals.read')
      ))
    )
  )
);

comment on policy "Customers and source-scoped staff read business documents" on public.business_documents is
  'Customers read their own documents; staff read only documents in modules for which they hold the matching read permission.';
comment on policy "Customers and source-scoped staff read business document items" on public.business_document_items is
  'Line items inherit the customer ownership or source-module read permission of their parent document.';
comment on policy "Customers and source-scoped staff read invoice transactions" on public.business_document_transactions is
  'Invoice transactions inherit the customer ownership or source-module read permission of their parent document.';
comment on policy "Customers and source-scoped staff read document decisions" on public.business_document_decisions is
  'Quotation decisions inherit customer ownership or source-module read permission.';

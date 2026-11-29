alter table public.business_documents
  add column if not exists corporate_enquiry_id uuid
    references public.corporate_enquiries(id) on delete set null,
  add column if not exists preferred_delivery_method text not null default 'email'
    check (preferred_delivery_method in ('email', 'whatsapp'));

create index if not exists business_documents_corporate_enquiry_idx
  on public.business_documents(corporate_enquiry_id)
  where corporate_enquiry_id is not null;

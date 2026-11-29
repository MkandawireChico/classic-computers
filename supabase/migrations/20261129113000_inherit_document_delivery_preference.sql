create or replace function public.inherit_business_document_delivery_preference()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.document_type = 'invoice' and new.origin_document_id is not null then
    select preferred_delivery_method
      into new.preferred_delivery_method
      from public.business_documents
      where id = new.origin_document_id
        and document_type = 'quotation';
  end if;
  return new;
end;
$$;

drop trigger if exists inherit_business_document_delivery_preference_trigger
  on public.business_documents;

create trigger inherit_business_document_delivery_preference_trigger
before insert on public.business_documents
for each row execute function public.inherit_business_document_delivery_preference();

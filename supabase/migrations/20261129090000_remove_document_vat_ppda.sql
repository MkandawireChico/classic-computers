-- Remove VAT and PPDA from all business document pricing.
-- Legacy columns remain for schema compatibility and are always stored as zero.
begin;

alter table public.business_documents disable trigger assign_business_document_number_trigger;

update public.business_documents
set vat_rate = 0,
    vat_amount = 0,
    ppda_rate = 0,
    ppda_amount = 0,
    taxable_amount = round(subtotal - discount_amount, 2),
    grand_total = round(subtotal - discount_amount, 2);

alter table public.business_documents enable trigger assign_business_document_number_trigger;

create or replace function public.assign_business_document_number()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.document_number is null or new.document_number = 0 then
    if new.document_type = 'quotation' then
      new.document_number := nextval('public.quotation_number_seq');
    else
      new.document_number := nextval('public.invoice_number_seq');
    end if;
  end if;

  if tg_op = 'UPDATE' and old.status <> 'draft' then
    if (old.status = 'issued' and new.status in ('accepted', 'rejected'))
      or (old.document_type = 'invoice'
        and old.status in ('issued','partially_paid','paid','partially_refunded')
        and new.status in ('issued','partially_paid','paid','partially_refunded','refunded')) then
      new.updated_at := now();
      return new;
    end if;
    raise exception 'Issued documents are locked. Create a revision instead.';
  end if;

  if new.discount_amount > 0 then
    if new.discount_reason is null or length(trim(new.discount_reason)) < 3 then
      raise exception 'A reason is required for an authorised discount.';
    end if;
    new.discount_authorized_by := auth.uid();
  else
    new.discount_authorized_by := null;
  end if;

  if new.created_by is null then new.created_by := auth.uid(); end if;

  if new.status = 'issued' then
    select coalesce(sum(line_total), 0) into new.subtotal
    from public.business_document_items where document_id = new.id;
  end if;

  if new.discount_amount > new.subtotal then
    raise exception 'Discount exceeds the selling subtotal.';
  end if;

  new.taxable_amount := round(new.subtotal - new.discount_amount, 2);
  new.vat_rate := 0;
  new.vat_amount := 0;
  new.ppda_rate := 0;
  new.ppda_amount := 0;
  new.grand_total := new.taxable_amount;
  new.updated_at := now();
  return new;
end;
$$;

comment on column public.business_documents.vat_amount is
  'Legacy compatibility field. Always zero; VAT is not added to customer documents.';
comment on column public.business_documents.ppda_amount is
  'Legacy compatibility field. Always zero; PPDA is not added to customer documents.';

commit;

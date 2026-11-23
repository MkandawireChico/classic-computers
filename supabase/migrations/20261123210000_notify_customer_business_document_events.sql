-- Notify registered customers when a quotation or invoice is issued,
-- and when an invoice payment/refund changes its payment status.
create or replace function public.notify_business_document_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title text;
  v_body text;
  v_type text;
begin
  if new.customer_id is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'issued' then
      return new;
    end if;
  elsif old.status is not distinct from new.status then
    return new;
  end if;

  if new.document_type = 'quotation' and new.status = 'issued' then
    v_type := 'document.quotation_issued';
    v_title := 'Quotation ' || new.document_number::text || ' is ready';
    v_body := 'Your quotation is ready to review in your customer account.';
  elsif new.document_type = 'invoice' and new.status = 'issued' then
    v_type := 'document.invoice_issued';
    v_title := 'Invoice ' || new.document_number::text || ' is ready';
    v_body := 'Your invoice is ready to review in your customer account.';
  elsif new.document_type = 'invoice' and new.status in ('partially_paid','paid','partially_refunded','refunded') then
    v_type := 'document.invoice_payment_updated';
    v_title := 'Invoice ' || new.document_number::text || ' payment updated';
    v_body := case new.status
      when 'partially_paid' then 'A payment was recorded against your invoice.'
      when 'paid' then 'Your invoice is now fully paid.'
      when 'partially_refunded' then 'A partial refund was recorded against your invoice.'
      when 'refunded' then 'Your invoice has been fully refunded.'
      else 'Your invoice payment status changed.'
    end;
  else
    return new;
  end if;

  insert into public.notifications (
    recipient_user_id, type, title, body, related_entity_type, related_entity_id
  ) values (
    new.customer_id, v_type, v_title, v_body, 'business_document', new.id
  );

  return new;
end;
$function$;

drop trigger if exists notify_business_document_customer_trigger on public.business_documents;
create trigger notify_business_document_customer_trigger
after insert or update of status on public.business_documents
for each row execute function public.notify_business_document_customer();

revoke all on function public.notify_business_document_customer() from public, anon, authenticated;

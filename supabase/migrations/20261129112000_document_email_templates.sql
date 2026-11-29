insert into public.site_settings (key, value, is_public)
values (
  'document_email_templates',
  '{
    "quotation_subject": "Quotation {document_number} from Classic Computers",
    "quotation_body": "Your quotation {document_number} is attached as a PDF. Please review the document and contact our team if you need clarification.",
    "invoice_subject": "Invoice {document_number} from Classic Computers",
    "invoice_body": "Your invoice {document_number} is attached as a PDF. Please review the document and contact our team if you need clarification.",
    "signature_name": "Classic Computers",
    "signature_email": "info@classiccomputers.mw",
    "signature_phone": "+265 (0) 995837735 / 0 880287483"
  }'::jsonb,
  false
)
on conflict (key) do nothing;

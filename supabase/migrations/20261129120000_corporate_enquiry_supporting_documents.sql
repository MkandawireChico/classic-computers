alter table public.corporate_enquiries
  add column if not exists supporting_document_path text,
  add column if not exists supporting_document_name text,
  add column if not exists supporting_document_type text,
  add column if not exists supporting_document_size bigint
    check (supporting_document_size is null or supporting_document_size between 1 and 10485760);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'corporate-enquiry-files',
  'corporate-enquiry-files',
  false,
  10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

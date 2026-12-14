drop policy if exists "supplier document managers can upload private files" on storage.objects;

create policy "supplier document managers can upload private files"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'supplier-documents'
  and public.has_permission(auth.uid(), 'suppliers.documents.manage')
  and split_part(storage.objects.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  and exists (
    select 1
    from public.suppliers s
    where s.id = split_part(storage.objects.name, '/', 1)::uuid
  )
);

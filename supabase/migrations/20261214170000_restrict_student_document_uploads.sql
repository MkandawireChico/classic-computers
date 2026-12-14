-- Restrict student verification uploads at the Storage API boundary.
-- Mirrors the validation in lib/services/student-verification.ts.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf']::text[]
where id = 'student-documents';

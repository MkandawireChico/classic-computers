-- Site Media and scheduled promotions schema/security contract.
-- Run only against the local disposable database after applying the development
-- branch migrations. The Supabase CLI wraps each pgTAP file in a rollback transaction.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT extensions.plan(12);

SELECT extensions.ok(
  (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'public.site_media'::regclass),
  'Site Media remains protected by row-level security'
);

SELECT extensions.ok(
  (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'public.site_promotions'::regclass),
  'Promotions are protected by row-level security'
);

SELECT extensions.ok((
  SELECT count(*) = 3
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'site_media'
    AND column_name IN ('media_type', 'mime_type', 'file_size_bytes')
), 'Site Media stores media type, MIME type and file size metadata');

SELECT extensions.ok((
  SELECT array_agg(e.enumlabel::text ORDER BY e.enumlabel::text) @> ARRAY['repair_promo', 'location', 'promotions']::text[]
  FROM pg_catalog.pg_enum e
  JOIN pg_catalog.pg_type t ON t.oid = e.enumtypid
  WHERE t.typname = 'site_media_placement_enum'
), 'Site Media includes repair, location and promotions placements');

SELECT extensions.ok((
  SELECT count(*) = 2
  FROM pg_catalog.pg_constraint c
  WHERE c.conrelid = 'public.site_media'::regclass
    AND c.conname IN ('site_media_media_type_check', 'site_media_file_size_nonnegative_check')
), 'Site Media enforces supported media types and nonnegative file sizes');

SELECT extensions.ok((
  SELECT file_size_limit = 104857600
    AND allowed_mime_types @> ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']::text[]
  FROM storage.buckets
  WHERE id = 'site-media'
), 'The public media bucket accepts approved image and video formats up to 100MB');

SELECT extensions.ok((
  SELECT c.contype = 'f' AND c.confdeltype = 'c'
  FROM pg_catalog.pg_constraint c
  WHERE c.conrelid = 'public.site_promotions'::regclass
    AND c.conname = 'site_promotions_media_id_fkey'
), 'Deleting a promotion asset removes its dependent campaign record');

SELECT extensions.ok(EXISTS (
  SELECT 1
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'site_promotions'
    AND p.policyname = 'active scheduled promotions readable by everyone'
    AND p.cmd = 'SELECT'
    AND p.roles @> ARRAY['anon']::name[]
    AND p.qual ILIKE '%is_active%'
    AND p.qual ILIKE '%starts_at%'
    AND p.qual ILIKE '%ends_at%'
), 'Public promotion reads require active status and a valid schedule');

SELECT extensions.ok(EXISTS (
  SELECT 1
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'site_promotions'
    AND p.policyname = 'settings.write can read all promotions'
    AND p.cmd = 'SELECT'
    AND p.qual ILIKE '%has_permission%'
    AND p.qual ILIKE '%settings.write%'
), 'Staff promotion reads require settings.write');

SELECT extensions.ok(EXISTS (
  SELECT 1
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'site_promotions'
    AND p.policyname = 'settings.write manages promotions'
    AND p.cmd = 'INSERT'
    AND p.with_check ILIKE '%has_permission%'
    AND p.with_check ILIKE '%settings.write%'
), 'Promotion creation requires settings.write');

SELECT extensions.ok(EXISTS (
  SELECT 1
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'site_promotions'
    AND p.policyname = 'settings.write updates promotions'
    AND p.cmd = 'UPDATE'
    AND p.qual ILIKE '%has_permission%'
    AND p.with_check ILIKE '%has_permission%'
), 'Promotion updates require settings.write for both old and new rows');

SELECT extensions.ok(
  has_table_privilege('anon', 'public.site_promotions', 'SELECT')
  AND has_table_privilege('authenticated', 'public.site_promotions', 'SELECT')
  AND has_table_privilege('authenticated', 'public.site_promotions', 'INSERT')
  AND has_table_privilege('authenticated', 'public.site_promotions', 'UPDATE')
  AND has_table_privilege('authenticated', 'public.site_promotions', 'DELETE')
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'site_promotions'
      AND p.policyname = 'settings.write deletes promotions'
      AND p.cmd = 'DELETE'
      AND p.qual ILIKE '%has_permission%'
  )
  AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'storage'
      AND p.tablename = 'objects'
      AND p.policyname = 'site-media write requires settings.write'
      AND p.cmd = 'INSERT'
      AND p.with_check ILIKE '%has_permission%'
  ),
  'Promotion and media upload grants are constrained by settings.write RLS policies'
);

SELECT * FROM extensions.finish();

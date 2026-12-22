-- NESTRA Migration 009: Supabase Storage Buckets & RLS Policies
-- Public buckets hold approved public images only (5 MB max).
-- private-documents is strictly private; access requires authenticated ownership + short-lived signed URLs.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('listing-images', 'listing-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('property-images', 'property-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('provider-images', 'provider-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('private-documents', 'private-documents', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read only on approved public buckets
DROP POLICY IF EXISTS nestra_public_images_read ON storage.objects;
CREATE POLICY nestra_public_images_read ON storage.objects
  FOR SELECT
  USING (bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars'));

-- Authenticated users may upload/update/delete ONLY inside their own folder prefix (<auth.uid()>/...)
DROP POLICY IF EXISTS nestra_public_images_write ON storage.objects;
CREATE POLICY nestra_public_images_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS nestra_public_images_update ON storage.objects;
CREATE POLICY nestra_public_images_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS nestra_public_images_delete ON storage.objects;
CREATE POLICY nestra_public_images_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Private documents: owner-scoped read/write/delete ONLY (never public!)
DROP POLICY IF EXISTS nestra_private_docs_select ON storage.objects;
CREATE POLICY nestra_private_docs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.nestra_is_platform_admin()
    )
  );

DROP POLICY IF EXISTS nestra_private_docs_insert ON storage.objects;
CREATE POLICY nestra_private_docs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS nestra_private_docs_delete ON storage.objects;
CREATE POLICY nestra_private_docs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

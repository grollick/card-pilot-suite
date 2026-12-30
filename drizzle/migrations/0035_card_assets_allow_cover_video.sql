DROP POLICY IF EXISTS "Users can upload own card assets" ON storage.objects;
CREATE POLICY "Users can upload own card assets" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'card-assets'
  AND (storage.foldername(name))[1] = (auth.uid())::text
  AND lower(storage.extension(name)) = ANY (ARRAY['jpg','jpeg','png','gif','webp','svg','ico','mp4','webm'])
);
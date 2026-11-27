DROP POLICY "Public can view card assets" ON storage.objects;
CREATE POLICY "Users can view own card assets" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'card-assets' AND (storage.foldername(name))[1] = auth.uid()::text);
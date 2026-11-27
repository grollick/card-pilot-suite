DROP POLICY IF EXISTS "Signed-in users can view app reviews" ON public.app_reviews;
CREATE POLICY "Signed-in users can view reviews of published apps" ON public.app_reviews
FOR SELECT TO authenticated
USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.marketplace_apps m WHERE m.id = app_reviews.app_id AND m.is_published = true));
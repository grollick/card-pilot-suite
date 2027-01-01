DROP FUNCTION public.get_card_share_list();
CREATE FUNCTION public.get_card_share_list()
RETURNS TABLE(handle text, slug text, name text, company text, job_title text, city text, tagline text,
              photo_url text, cover_url text, listed boolean, updated_at timestamptz, logo_url text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.handle,
         CASE WHEN c.is_primary THEN NULL ELSE c.slug END,
         p.name,
         COALESCE(NULLIF(btrim(c.company), ''), p.company),
         COALESCE(NULLIF(btrim(c.theme_json->>'job_title'), ''), pr.name),
         p.city,
         NULLIF(btrim(c.theme_json->>'tagline'), ''),
         p.avatar_url,
         NULLIF(btrim(c.theme_json->>'cover_url'), ''),
         p.email_confirmed_at IS NOT NULL,
         c.updated_at,
         -- The logo as uploaded (it keeps its own background, which a preview picture needs); a card's own logo when it has one.
         CASE WHEN COALESCE(c.theme_json->>'logo_own', 'false') = 'true' THEN NULLIF(btrim(c.theme_json->>'logo_url'), '') ELSE bl.original_url END
    FROM public.cards c
    JOIN public.profiles p ON p.id = c.user_id
    LEFT JOIN public.professions pr ON pr.id = COALESCE(c.profession_id, p.profession_id)
    LEFT JOIN public.brand_logos bl ON bl.user_id = c.user_id
   WHERE c.status = 'published'::card_status
     AND (c.is_primary OR (c.slug IS NOT NULL AND public.account_card_limit(c.user_id) <> 1))
     AND p.handle IS NOT NULL
     AND NOT p.is_demo
     AND NOT COALESCE(p.is_suspended, false)
   ORDER BY c.updated_at DESC
   LIMIT 5000;
$$;
REVOKE EXECUTE ON FUNCTION public.get_card_share_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_card_share_list() TO anon, authenticated, service_role;

DROP POLICY "Pros read their own brand logo" ON public.brand_logos;
DROP POLICY "Pros add their own brand logo" ON public.brand_logos;
DROP POLICY "Pros change their own brand logo" ON public.brand_logos;
DROP POLICY "Pros remove their own brand logo" ON public.brand_logos;
CREATE POLICY "Pros read their own brand logo" ON public.brand_logos FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Pros add their own brand logo" ON public.brand_logos FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Pros change their own brand logo" ON public.brand_logos FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Pros remove their own brand logo" ON public.brand_logos FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
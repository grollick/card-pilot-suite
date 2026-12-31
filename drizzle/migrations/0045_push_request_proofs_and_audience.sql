CREATE TABLE public.push_request_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_kind text NOT NULL CHECK (request_kind IN ('lead','booking')),
 request_id uuid NOT NULL,
 token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL DEFAULT now() + interval '90 days',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_request_tokens_request_idx ON public.push_request_tokens(request_kind, request_id);
GRANT ALL ON public.push_request_tokens TO service_role;
ALTER TABLE public.push_request_tokens ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.push_pro_audience(p_plan text DEFAULT NULL, p_city text DEFAULT NULL, p_region text DEFAULT NULL, p_trade text DEFAULT NULL)
RETURNS TABLE(user_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT p.id FROM public.profiles p JOIN public.push_preferences pref ON pref.user_id = p.id
 WHERE pref.news AND NOT p.is_suspended AND NOT p.is_demo
 AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role='client')
 AND EXISTS (SELECT 1 FROM public.push_subscriptions s WHERE s.user_id=p.id)
 AND (p_plan IS NULL OR p_plan = CASE public.get_effective_plan(p.id)->>'plan' WHEN 'growth' THEN 'pro' WHEN 'pro' THEN 'ultra' WHEN 'pro_plus' THEN 'ultra' WHEN 'business' THEN 'ultra' WHEN 'agency' THEN 'agency' ELSE 'free' END)
 AND (p_city IS NULL OR lower(btrim(p.city))=lower(btrim(p_city)) OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.owner_user_id=p.id AND lower(btrim(b.location_city))=lower(btrim(p_city))))
 AND (p_region IS NULL OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.owner_user_id=p.id AND lower(btrim(b.location_region))=lower(btrim(p_region))) OR lower(COALESCE(p.service_area,'')) LIKE '%' || lower(p_region) || '%')
 AND (p_trade IS NULL OR EXISTS (SELECT 1 FROM public.professions pr WHERE pr.id=p.profession_id AND lower(pr.name)=lower(btrim(p_trade))) OR EXISTS (SELECT 1 FROM unnest(p.marketplace_categories) cat WHERE lower(cat)=lower(btrim(p_trade))))
 ORDER BY p.id;
$$;
REVOKE EXECUTE ON FUNCTION public.push_pro_audience(text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.push_pro_audience(text,text,text,text) TO service_role;
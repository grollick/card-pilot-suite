-- 1. Confirmed-email marker -------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_confirmed_at timestamp with time zone;

-- Accounts that already confirmed their address under the old sign-in rule stay confirmed.
UPDATE public.profiles p SET email_confirmed_at = u.email_confirmed_at
FROM auth.users u
WHERE u.id = p.id AND p.email_confirmed_at IS NULL AND u.email_confirmed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_email_unconfirmed_idx ON public.profiles (id) WHERE email_confirmed_at IS NULL;

-- New email sign-ups start unconfirmed; Google and other provider sign-ins are confirmed by the provider.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  referral_text text := NULLIF(NEW.raw_user_meta_data->>'referred_by', '');
  referral_id uuid;
  provider text := COALESCE(NEW.raw_app_meta_data->>'provider', 'email');
BEGIN
  IF referral_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT id INTO referral_id FROM auth.users WHERE id = referral_text::uuid;
  END IF;
  INSERT INTO public.profiles (id, email, name, referred_by, signup_source, signup_utm_campaign, signup_utm_medium, email_confirmed_at)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', ''), referral_id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'signup_source', ''), 'direct'),
    COALESCE(NEW.raw_user_meta_data->>'signup_utm_campaign', ''),
    COALESCE(NEW.raw_user_meta_data->>'signup_utm_medium', ''),
    CASE WHEN provider IN ('email', 'phone') THEN NULL ELSE now() END)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

-- Only the server can mark an address confirmed.
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user IN ('authenticated','anon')
     AND NOT public.has_role(auth.uid(),'admin') AND NOT public.has_role(auth.uid(),'founder') THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.plan := OLD.plan; NEW.verification_level := OLD.verification_level;
      NEW.trust_level := OLD.trust_level; NEW.trust_score := OLD.trust_score;
      NEW.trust_signals := OLD.trust_signals; NEW.abuse_flags := OLD.abuse_flags;
      NEW.is_suspended := OLD.is_suspended; NEW.suspended_reason := OLD.suspended_reason;
      NEW.featured := OLD.featured; NEW.featured_until := OLD.featured_until;
      NEW.is_demo := OLD.is_demo;
      NEW.email_confirmed_at := OLD.email_confirmed_at;
    ELSE
      NEW.plan := 'free'; NEW.verification_level := 'basic'; NEW.trust_level := 'new';
      NEW.trust_score := 10; NEW.trust_signals := NULL; NEW.abuse_flags := NULL;
      NEW.is_suspended := false; NEW.suspended_reason := NULL; NEW.featured := false; NEW.featured_until := NULL;
      NEW.is_demo := false;
      NEW.email_confirmed_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.is_email_unconfirmed_account(p_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE((SELECT p.email_confirmed_at IS NULL FROM public.profiles p WHERE p.id = p_user_id), false);
$function$;
REVOKE EXECUTE ON FUNCTION public.is_email_unconfirmed_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_email_unconfirmed_account(uuid) TO service_role;

-- 2. One-time confirmation links (server only) --------------------------------------
CREATE TABLE public.email_confirmation_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL,
  used_at timestamp with time zone
);
CREATE INDEX email_confirmation_tokens_user_idx ON public.email_confirmation_tokens (user_id, created_at DESC);
GRANT ALL ON public.email_confirmation_tokens TO service_role;
ALTER TABLE public.email_confirmation_tokens ENABLE ROW LEVEL SECURITY;

-- 3. Lists leave out pros who have not confirmed their email; a card still opens by its own link.
CREATE OR REPLACE FUNCTION public.get_public_profiles(p_handle text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, name text, handle text, company text, avatar_url text, bio text, city text, service_area text, available_for_work boolean, marketplace_enabled boolean, avg_response_minutes numeric, verification_level text, featured boolean, featured_until timestamp with time zone, profession_id uuid, primary_cta text, style_pack text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.name, p.handle, p.company, p.avatar_url, p.bio,
         p.city, p.service_area, p.available_for_work, p.marketplace_enabled,
         p.avg_response_minutes, p.verification_level::text, p.featured,
         p.featured_until, p.profession_id, p.primary_cta, p.style_pack
  FROM profiles p
  WHERE p.handle IS NOT NULL
    AND NOT COALESCE(p.is_suspended, false)
    AND (p_handle IS NULL OR p.handle = lower(trim(p_handle)))
    -- Lists never include demo accounts; a demo card still opens by its own link.
    AND (p_handle IS NOT NULL OR (NOT p.is_demo AND p.email_confirmed_at IS NOT NULL))
    AND (
      COALESCE(p.marketplace_enabled, false)
      OR (p_handle IS NOT NULL AND EXISTS (
        SELECT 1 FROM cards c WHERE c.user_id = p.id AND c.status = 'published'::card_status))
    );
$function$;

CREATE OR REPLACE FUNCTION public.get_on_duty_providers(p_city text DEFAULT NULL::text, p_limit integer DEFAULT 8)
 RETURNS TABLE(id uuid, name text, avatar_url text, city text, handle text, company text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.name, p.avatar_url, p.city, p.handle, p.company
  FROM public.profiles p
  JOIN public.estimate_duty_status d ON d.user_id = p.id AND d.is_on_duty = true
  WHERE p.handle IS NOT NULL
    AND NOT p.is_demo
    AND p.email_confirmed_at IS NOT NULL
    AND COALESCE(p.is_suspended, false) = false
    AND EXISTS (SELECT 1 FROM public.cards c WHERE c.user_id = p.id AND c.status = 'published')
    AND (p_city IS NULL OR p_city = '' OR p.city ILIKE '%' || p_city || '%')
  ORDER BY p.updated_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 8), 1), 50);
$function$;

CREATE OR REPLACE FUNCTION public.search_marketplace(p_city text DEFAULT NULL::text, p_keyword text DEFAULT NULL::text, p_category text DEFAULT NULL::text, p_min_rating numeric DEFAULT 0, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(business_id uuid, slug text, business_name text, description text, logo_url text, cover_image_url text, location_city text, location_region text, phone text, email text, avg_rating numeric, review_count integer, marketplace_score numeric, is_featured boolean, is_boosted boolean, has_premium_badge boolean, categories text[], total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH matched AS (
    SELECT DISTINCT b.id
    FROM businesses b
    LEFT JOIN service_areas sa ON sa.business_id = b.id
    LEFT JOIN business_categories bc ON bc.business_id = b.id
    LEFT JOIN marketplace_metrics mm ON mm.business_id = b.id
    WHERE b.is_active = true
      AND b.is_marketplace_visible = true
      AND NOT COALESCE(b.is_demo, false)
      AND NOT public.is_demo_account(b.owner_user_id)
      AND NOT public.is_email_unconfirmed_account(b.owner_user_id)
      AND (p_city IS NULL OR lower(b.location_city) = lower(p_city) OR lower(sa.city) = lower(p_city))
      AND (p_category IS NULL OR bc.category_key = p_category)
      AND (p_keyword IS NULL OR
        b.business_name ILIKE '%' || p_keyword || '%' OR
        b.description ILIKE '%' || p_keyword || '%')
      AND (COALESCE(mm.avg_rating, 0) >= p_min_rating)
  ),
  total AS (SELECT COUNT(*) AS cnt FROM matched)
  SELECT
    b.id AS business_id,
    b.slug,
    b.business_name,
    b.description,
    b.logo_url,
    b.cover_image_url,
    b.location_city,
    b.location_region,
    b.phone,
    b.email,
    COALESCE(mm.avg_rating, 0)::numeric AS avg_rating,
    COALESCE(mm.review_count, 0)::int AS review_count,
    COALESCE(mm.marketplace_score, 0)::numeric AS marketplace_score,
    COALESCE(pl.featured_enabled, false) AS is_featured,
    EXISTS(
      SELECT 1 FROM neighborhood_boosts nb
      WHERE nb.user_id = b.owner_user_id AND nb.status = 'active' AND nb.expires_at > now()
    ) AS is_boosted,
    COALESCE(sp.name = 'growth', false) AS has_premium_badge,
    ARRAY(SELECT bc2.category_key FROM business_categories bc2 WHERE bc2.business_id = b.id) AS categories,
    t.cnt AS total_count
  FROM matched m
  JOIN businesses b ON b.id = m.id
  CROSS JOIN total t
  LEFT JOIN marketplace_metrics mm ON mm.business_id = b.id
  LEFT JOIN business_subscriptions bs ON bs.business_id = b.id AND bs.status = 'active'
  LEFT JOIN subscription_plans sp ON sp.id = bs.plan_id
  LEFT JOIN plan_limits pl ON pl.plan_id = sp.id
  ORDER BY
    COALESCE(pl.featured_enabled, false) DESC,
    COALESCE(mm.marketplace_score, 0) DESC,
    b.business_name ASC
  LIMIT p_limit OFFSET p_offset;
$function$;

CREATE OR REPLACE FUNCTION public.search_marketplace(p_city text DEFAULT NULL::text, p_keyword text DEFAULT NULL::text, p_category text DEFAULT NULL::text, p_min_rating numeric DEFAULT 0, p_lat numeric DEFAULT NULL::numeric, p_lon numeric DEFAULT NULL::numeric, p_radius_km numeric DEFAULT 50, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(business_id uuid, slug text, business_name text, description text, logo_url text, cover_image_url text, location_city text, location_region text, phone text, email text, avg_rating numeric, review_count integer, marketplace_score numeric, is_featured boolean, is_boosted boolean, has_premium_badge boolean, categories text[], distance_km numeric, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH matched AS (
    SELECT DISTINCT b.id,
      CASE
        WHEN p_lat IS NOT NULL AND p_lon IS NOT NULL AND (b.latitude IS NOT NULL OR sa.latitude IS NOT NULL) THEN
          (extensions.ST_DistanceSphere(
            extensions.ST_MakePoint(p_lon, p_lat),
            extensions.ST_MakePoint(
              COALESCE(sa.longitude, b.longitude),
              COALESCE(sa.latitude, b.latitude)
            )
          ) / 1000.0)
        ELSE NULL
      END AS dist_km
    FROM businesses b
    LEFT JOIN service_areas sa ON sa.business_id = b.id
    LEFT JOIN business_categories bc ON bc.business_id = b.id
    LEFT JOIN marketplace_metrics mm ON mm.business_id = b.id
    WHERE b.is_active = true
      AND b.is_marketplace_visible = true
      AND NOT COALESCE(b.is_demo, false)
      AND NOT public.is_demo_account(b.owner_user_id)
      AND NOT public.is_email_unconfirmed_account(b.owner_user_id)
      AND (p_city IS NULL OR lower(b.location_city) = lower(p_city) OR lower(sa.city) = lower(p_city))
      AND (p_category IS NULL OR bc.category_key = p_category)
      AND (p_keyword IS NULL OR
        b.business_name ILIKE '%' || p_keyword || '%' OR
        b.description ILIKE '%' || p_keyword || '%')
      AND (COALESCE(mm.avg_rating, 0) >= p_min_rating)
  ),
  -- Keep closest distance per business
  deduped AS (
    SELECT id, MIN(dist_km) AS dist_km
    FROM matched
    GROUP BY id
  ),
  -- Filter by radius when lat/lon provided
  filtered AS (
    SELECT * FROM deduped
    WHERE p_lat IS NULL OR dist_km IS NULL OR dist_km <= p_radius_km
  ),
  total AS (SELECT COUNT(*) AS cnt FROM filtered)
  SELECT
    b.id AS business_id,
    b.slug,
    b.business_name,
    b.description,
    b.logo_url,
    b.cover_image_url,
    b.location_city,
    b.location_region,
    b.phone,
    b.email,
    COALESCE(mm.avg_rating, 0)::numeric AS avg_rating,
    COALESCE(mm.review_count, 0)::int AS review_count,
    COALESCE(mm.marketplace_score, 0)::numeric AS marketplace_score,
    COALESCE(pl.featured_enabled, false) AS is_featured,
    EXISTS(
      SELECT 1 FROM neighborhood_boosts nb
      WHERE nb.user_id = b.owner_user_id AND nb.status = 'active' AND nb.expires_at > now()
    ) AS is_boosted,
    COALESCE(sp.name = 'growth', false) AS has_premium_badge,
    ARRAY(SELECT bc2.category_key FROM business_categories bc2 WHERE bc2.business_id = b.id) AS categories,
    ROUND(f.dist_km::numeric, 1) AS distance_km,
    t.cnt AS total_count
  FROM filtered f
  JOIN businesses b ON b.id = f.id
  CROSS JOIN total t
  LEFT JOIN marketplace_metrics mm ON mm.business_id = b.id
  LEFT JOIN business_subscriptions bs ON bs.business_id = b.id AND bs.status = 'active'
  LEFT JOIN subscription_plans sp ON sp.id = bs.plan_id
  LEFT JOIN plan_limits pl ON pl.plan_id = sp.id
  ORDER BY
    COALESCE(pl.featured_enabled, false) DESC,
    CASE WHEN f.dist_km IS NOT NULL THEN f.dist_km ELSE 9999 END ASC,
    COALESCE(mm.marketplace_score, 0) DESC
  LIMIT p_limit OFFSET p_offset;
$function$;


CREATE OR REPLACE FUNCTION public.get_on_duty_locations()
 RETURNS TABLE(user_id uuid, went_on_duty_at timestamp with time zone, approx_lat numeric, approx_lng numeric, city text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT d.user_id, d.went_on_duty_at,
         round(d.lat::numeric, 2), round(d.lng::numeric, 2), p.city
  FROM public.estimate_duty_status d
  JOIN public.profiles p ON p.id = d.user_id
  WHERE d.is_on_duty = true
    AND NOT p.is_demo
    AND p.email_confirmed_at IS NOT NULL
    AND NOT COALESCE(p.is_suspended, false)
    AND EXISTS (SELECT 1 FROM public.cards c WHERE c.user_id = p.id AND c.status = 'published');
$function$;

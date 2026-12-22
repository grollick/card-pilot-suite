-- 1. Demo marker -------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

UPDATE public.profiles p SET is_demo = true
FROM auth.users u
WHERE u.id = p.id
  AND (u.email ILIKE '%@demo.cardpilot.app' OR u.email = 'parked-old-shaw-account@guzzl.invalid');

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
    ELSE
      NEW.plan := 'free'; NEW.verification_level := 'basic'; NEW.trust_level := 'new';
      NEW.trust_score := 10; NEW.trust_signals := NULL; NEW.abuse_flags := NULL;
      NEW.is_suspended := false; NEW.suspended_reason := NULL; NEW.featured := false; NEW.featured_until := NULL;
      NEW.is_demo := false;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.is_demo_account(p_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE((SELECT p.is_demo FROM public.profiles p WHERE p.id = p_user_id), false);
$function$;

CREATE OR REPLACE FUNCTION public.is_demo_handle(p_handle text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE((SELECT p.is_demo FROM public.profiles p WHERE p.handle = lower(trim(p_handle)) LIMIT 1), false);
$function$;

CREATE OR REPLACE FUNCTION public.is_demo_business(p_business_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE((
    SELECT COALESCE(b.is_demo, false) OR public.is_demo_account(b.owner_user_id)
    FROM public.businesses b WHERE b.id = p_business_id), false);
$function$;

REVOKE EXECUTE ON FUNCTION public.is_demo_account(uuid), public.is_demo_handle(text), public.is_demo_business(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_demo_account(uuid), public.is_demo_handle(text), public.is_demo_business(uuid) TO anon, authenticated, service_role;

-- 2. Demo accounts never receive leads, bookings, quotes or job matches ----------
CREATE OR REPLACE FUNCTION public.block_demo_account_rows()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_demo_account(NEW.user_id) THEN
    RAISE EXCEPTION 'This is an example card' USING ERRCODE = 'P0001', HINT = 'example_card';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.block_demo_business_rows()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_demo_business(NEW.business_id) THEN
    RAISE EXCEPTION 'This is an example card' USING ERRCODE = 'P0001', HINT = 'example_card';
  END IF;
  RETURN NEW;
END $function$;

CREATE TRIGGER trg_block_demo_leads BEFORE INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION public.block_demo_account_rows();
CREATE TRIGGER trg_block_demo_bookings BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.block_demo_account_rows();
CREATE TRIGGER trg_block_demo_quote_requests BEFORE INSERT ON public.quote_requests FOR EACH ROW EXECUTE FUNCTION public.block_demo_account_rows();
CREATE TRIGGER trg_block_demo_estimate_matches BEFORE INSERT ON public.estimate_matches FOR EACH ROW EXECUTE FUNCTION public.block_demo_account_rows();
CREATE TRIGGER trg_block_demo_business_leads BEFORE INSERT ON public.business_leads FOR EACH ROW EXECUTE FUNCTION public.block_demo_business_rows();
CREATE TRIGGER trg_block_demo_business_bookings BEFORE INSERT ON public.business_bookings FOR EACH ROW EXECUTE FUNCTION public.block_demo_business_rows();

-- 3. Discovery leaves demo accounts out ------------------------------------------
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
    AND (p_handle IS NOT NULL OR NOT p.is_demo)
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

-- 4. Location privacy -------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view on-duty status" ON public.estimate_duty_status;
DROP POLICY IF EXISTS "Users manage own duty status" ON public.estimate_duty_status;

CREATE POLICY "Owner or admin can view duty status" ON public.estimate_duty_status
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'founder'::app_role)));
CREATE POLICY "Users add own duty status" ON public.estimate_duty_status
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own duty status" ON public.estimate_duty_status
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own duty status" ON public.estimate_duty_status
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

REVOKE ALL ON public.estimate_duty_status FROM anon;

DROP POLICY IF EXISTS "Public can view on-duty services" ON public.estimate_duty_services;
REVOKE ALL ON public.estimate_duty_services FROM anon;

-- Approximate position (2 decimals, about 1 km) and city only, for real pros who are on duty with a published card.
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
    AND NOT COALESCE(p.is_suspended, false)
    AND EXISTS (SELECT 1 FROM public.cards c WHERE c.user_id = p.id AND c.status = 'published');
$function$;
REVOKE EXECUTE ON FUNCTION public.get_on_duty_locations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_on_duty_locations() TO anon, authenticated, service_role;

-- 5. Customer waitlist ------------------------------------------------------------
CREATE TABLE public.customer_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  trade text NOT NULL,
  area text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customer_waitlist_once_idx ON public.customer_waitlist (lower(email), lower(trade), lower(area));
CREATE INDEX customer_waitlist_created_idx ON public.customer_waitlist (created_at DESC, id);

GRANT SELECT ON public.customer_waitlist TO authenticated;
GRANT ALL ON public.customer_waitlist TO service_role;
ALTER TABLE public.customer_waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read the waitlist" ON public.customer_waitlist
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'founder'::app_role)));

CREATE OR REPLACE FUNCTION public.join_customer_waitlist(p_email text, p_trade text, p_area text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := lower(trim(COALESCE(p_email, '')));
  v_trade text := regexp_replace(trim(COALESCE(p_trade, '')), '\s+', ' ', 'g');
  v_area text := regexp_replace(trim(COALESCE(p_area, '')), '\s+', ' ', 'g');
BEGIN
  IF length(v_email) > 255 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = '22023';
  END IF;
  IF length(v_trade) < 2 OR length(v_trade) > 80 THEN
    RAISE EXCEPTION 'Tell us the trade you need' USING ERRCODE = '22023';
  END IF;
  IF length(v_area) < 2 OR length(v_area) > 80 THEN
    RAISE EXCEPTION 'Tell us your town or postal code' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.customer_waitlist (email, trade, area)
  VALUES (v_email, v_trade, v_area)
  ON CONFLICT DO NOTHING;
  RETURN true;
END $function$;
REVOKE EXECUTE ON FUNCTION public.join_customer_waitlist(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_customer_waitlist(text, text, text) TO anon, authenticated, service_role;
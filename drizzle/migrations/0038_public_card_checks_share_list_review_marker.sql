-- 1. One definition of "this account has a card the public can actually see":
--    a published main card, or a published extra card while the plan includes extra cards.
CREATE OR REPLACE FUNCTION public.account_has_public_card(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cards c
     WHERE c.user_id = p_user_id
       AND c.status = 'published'::card_status
       AND (c.is_primary OR public.account_card_limit(p_user_id) <> 1));
$$;
REVOKE EXECUTE ON FUNCTION public.account_has_public_card(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.account_has_public_card(uuid) TO anon, authenticated, service_role;

-- 2. Every listing, booking and badge rule that asked "any published card?" now asks the question above.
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
      OR (p_handle IS NOT NULL AND public.account_has_public_card(p.id))
    );
$function$;

CREATE OR REPLACE FUNCTION public.get_on_duty_locations()
 RETURNS TABLE(user_id uuid, went_on_duty_at timestamp with time zone, approx_lat numeric, approx_lng numeric, city text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT d.user_id, d.went_on_duty_at,
         round(d.lat::numeric, 2), round(d.lng::numeric, 2), p.city
  FROM public.estimate_duty_status d
  JOIN public.profiles p ON p.id = d.user_id
  WHERE d.is_on_duty = true
    AND NOT p.is_demo
    AND p.email_confirmed_at IS NOT NULL
    AND NOT COALESCE(p.is_suspended, false)
    AND public.account_has_public_card(p.id);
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
    AND public.account_has_public_card(p.id)
    AND (p_city IS NULL OR p_city = '' OR p.city ILIKE '%' || p_city || '%')
  ORDER BY p.updated_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 8), 1), 50);
$function$;

CREATE OR REPLACE FUNCTION public.get_services_by_handle(p_handle text)
 RETURNS TABLE(id uuid, name text, description text, duration_min integer, price numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT bs.id, bs.name, bs.description, bs.duration_min, bs.price
  FROM booking_services bs
  JOIN profiles p ON p.id = bs.user_id
  WHERE p.handle = lower(trim(p_handle))
    AND bs.active = true
    AND (p.id = (SELECT auth.uid())
      OR public.account_has_public_card(p.id))
  ORDER BY bs.name;
$function$;

CREATE OR REPLACE FUNCTION public.get_availability_by_user(p_user_id uuid)
 RETURNS TABLE(day_of_week integer, start_time time without time zone, end_time time without time zone, buffer_min integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.day_of_week::integer, a.start_time::time, a.end_time::time, a.buffer_min::integer
  FROM availability_rules a
  WHERE a.user_id = p_user_id
    AND (p_user_id = (select auth.uid())
      OR public.account_has_public_card(p_user_id))
  ORDER BY a.day_of_week;
$function$;

CREATE OR REPLACE FUNCTION public.get_busy_times_by_user(p_user_id uuid)
 RETURNS TABLE(start_datetime timestamp with time zone, end_datetime timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT b.start_datetime, b.end_datetime
  FROM public.bookings b
  WHERE b.user_id = p_user_id
    AND (p_user_id = (select auth.uid())
      OR public.account_has_public_card(p_user_id))
    AND b.status::text IN ('requested','pending','confirmed')
    AND b.end_datetime >= now()
    AND b.start_datetime <= now() + interval '90 days'
$function$;

CREATE OR REPLACE FUNCTION public.get_public_card_profile(p_handle text)
 RETURNS TABLE(id uuid, name text, handle text, email text, phone text, company text, city text, avatar_url text, primary_cta text, style_pack text, profession_id uuid, verification_level text, available_for_work boolean, avg_response_minutes integer, profession_name text, profession_category text, is_on_duty boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.name, p.handle,
         CASE WHEN pub.has_card THEN p.email END,
         CASE WHEN pub.has_card THEN p.phone END,
         p.company, p.city, p.avatar_url, p.primary_cta, p.style_pack, p.profession_id,
         p.verification_level::text, p.available_for_work, p.avg_response_minutes,
         pr.name, pr.category,
         COALESCE(d.is_on_duty, false)
  FROM public.profiles p
  LEFT JOIN public.professions pr ON pr.id = p.profession_id
  LEFT JOIN public.estimate_duty_status d ON d.user_id = p.id
  CROSS JOIN LATERAL (
    SELECT public.account_has_public_card(p.id) AS has_card
  ) pub
  WHERE p_handle IS NOT NULL
    AND p.handle = p_handle
    AND COALESCE(p.is_suspended, false) = false
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.check_referral_activation(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_referrer_code text;
  v_referral_id uuid;
  v_referrer_id uuid;
  v_confirmed boolean;
  v_has_card boolean;
  v_has_lead boolean;
  v_has_estimate boolean;
  v_activated boolean;
  v_reward_days integer := 14;
BEGIN
  SELECT referred_by, email_confirmed_at IS NOT NULL INTO v_referrer_code, v_confirmed
  FROM profiles WHERE id = p_user_id;

  IF v_referrer_code IS NULL THEN
    RETURN jsonb_build_object('status', 'no_referrer');
  END IF;

  SELECT id INTO v_referrer_id
  FROM profiles WHERE referral_code = v_referrer_code;

  IF v_referrer_id IS NULL THEN
    RETURN jsonb_build_object('status', 'referrer_not_found');
  END IF;

  SELECT id INTO v_referral_id
  FROM referrals
  WHERE referrer_id = v_referrer_id
    AND referred_user_id = p_user_id
    AND status = 'pending';

  IF v_referral_id IS NULL THEN
    RETURN jsonb_build_object('status', 'no_pending_referral');
  END IF;

  SELECT public.account_has_public_card(p_user_id) INTO v_has_card;

  -- Only a contact that came from a customer counts; the account's own work does not.
  v_has_lead := public.customer_lead_count(p_user_id, false) >= 1;

  SELECT EXISTS (
    SELECT 1 FROM estimates WHERE user_id = p_user_id LIMIT 1
  ) INTO v_has_estimate;

  v_activated := COALESCE(v_confirmed, false) AND v_has_card AND v_has_lead;

  IF NOT v_activated THEN
    RETURN jsonb_build_object(
      'status', 'not_activated',
      'email_confirmed', COALESCE(v_confirmed, false),
      'has_card', v_has_card,
      'has_lead', v_has_lead,
      'has_estimate', v_has_estimate
    );
  END IF;

  UPDATE referrals
  SET status = 'completed', activated_at = now(),
      rewarded = true, reward_days = v_reward_days, reward_type = 'pro_time'
  WHERE id = v_referral_id;

  INSERT INTO beta_access (user_id, granted_plan, start_date, expiry_date, notes)
  VALUES (p_user_id, 'growth', now(), now() + interval '14 days', 'Referral reward - referred user')
  ON CONFLICT DO NOTHING;

  INSERT INTO beta_access (user_id, granted_plan, start_date, expiry_date, notes)
  VALUES (v_referrer_id, 'growth', now(), now() + interval '14 days', 'Referral reward - referrer')
  ON CONFLICT DO NOTHING;

  RETURN jsonb_build_object(
    'status', 'activated',
    'referral_id', v_referral_id,
    'reward_days', v_reward_days,
    'both_rewarded', true
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalculate_trust_score(p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_score integer := 10;
  v_signals jsonb := '{}';
  v_profile record;
  v_has_card boolean;
  v_lead_count integer;
  v_booking_count integer;
  v_abuse_count integer;
  v_disposable_flag boolean;
  v_ip_dupes integer;
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated')
     AND (auth.uid() IS NULL OR (auth.uid() <> p_user_id
       AND NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'founder'))) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN 0; END IF;

  IF v_profile.email_confirmed_at IS NOT NULL THEN
    v_score := v_score + 15;
    v_signals := v_signals || '{"email_verified": true}'::jsonb;
  END IF;

  IF v_profile.name IS NOT NULL AND v_profile.name <> '' THEN
    v_score := v_score + 5;
    v_signals := v_signals || '{"has_name": true}'::jsonb;
  END IF;
  IF v_profile.profession IS NOT NULL AND v_profile.profession <> '' THEN
    v_score := v_score + 5;
    v_signals := v_signals || '{"has_profession": true}'::jsonb;
  END IF;
  IF v_profile.phone IS NOT NULL AND v_profile.phone <> '' THEN
    v_score := v_score + 10;
    v_signals := v_signals || '{"has_phone": true}'::jsonb;
  END IF;

  SELECT public.account_has_public_card(p_user_id) INTO v_has_card;
  IF v_has_card THEN
    v_score := v_score + 15;
    v_signals := v_signals || '{"has_published_card": true}'::jsonb;
  END IF;

  -- Activity counts only contacts that came from customers.
  v_lead_count := public.customer_lead_count(p_user_id, false);
  IF v_lead_count >= 1 THEN v_score := v_score + 5; END IF;
  IF v_lead_count >= 5 THEN v_score := v_score + 5; END IF;
  IF v_lead_count >= 20 THEN v_score := v_score + 5; END IF;
  v_signals := v_signals || jsonb_build_object('lead_count', v_lead_count);

  v_booking_count := public.customer_lead_count(p_user_id, true);
  IF v_booking_count >= 1 THEN v_score := v_score + 5; END IF;
  IF v_booking_count >= 10 THEN v_score := v_score + 5; END IF;
  v_signals := v_signals || jsonb_build_object('booking_count', v_booking_count);

  v_disposable_flag := 'disposable_email' = ANY(v_profile.abuse_flags);
  IF v_disposable_flag THEN
    v_score := v_score - 20;
    v_signals := v_signals || '{"disposable_email": true}'::jsonb;
  END IF;

  SELECT COUNT(*) INTO v_abuse_count
  FROM signup_abuse_log
  WHERE (email = v_profile.email OR user_id = p_user_id)
    AND risk_level IN ('medium', 'high');
  IF v_abuse_count >= 1 THEN v_score := v_score - 5; END IF;
  IF v_abuse_count >= 3 THEN v_score := v_score - 10; END IF;
  v_signals := v_signals || jsonb_build_object('abuse_log_count', v_abuse_count);

  SELECT COUNT(DISTINCT fingerprint_hash) INTO v_ip_dupes
  FROM signup_abuse_log
  WHERE email = v_profile.email AND fingerprint_hash IS NOT NULL;
  IF v_ip_dupes >= 3 THEN
    v_score := v_score - 10;
    v_signals := v_signals || '{"multi_device_signup": true}'::jsonb;
  END IF;

  IF v_profile.is_suspended THEN
    v_score := 0;
    v_signals := v_signals || '{"suspended": true}'::jsonb;
  END IF;

  v_score := GREATEST(0, LEAST(100, v_score));

  UPDATE profiles
  SET trust_score = v_score,
      trust_signals = v_signals,
      trust_level = CASE
        WHEN v_score >= 60 THEN 'trusted'
        WHEN v_score >= 30 THEN 'verified'
        ELSE 'new'
      END
  WHERE id = p_user_id;

  RETURN v_score;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalculate_verification_level(p_user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_profile record;
  v_has_card boolean;
  v_trust_score integer;
  v_lead_count integer;
  v_booking_count integer;
  v_level text;
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated')
     AND (auth.uid() IS NULL OR (auth.uid() <> p_user_id
       AND NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'founder'))) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN 'basic'; END IF;

  SELECT public.account_has_public_card(p_user_id) INTO v_has_card;

  v_lead_count := public.customer_lead_count(p_user_id, false);
  v_booking_count := public.customer_lead_count(p_user_id, true);
  v_trust_score := COALESCE(v_profile.trust_score, 0);

  IF v_profile.email_confirmed_at IS NOT NULL
     AND v_trust_score >= 60
     AND v_profile.name IS NOT NULL AND v_profile.name <> ''
     AND v_profile.profession_id IS NOT NULL
     AND v_profile.phone IS NOT NULL AND v_profile.phone <> ''
     AND v_profile.avatar_url IS NOT NULL
     AND (v_lead_count >= 5 OR v_booking_count >= 3)
     AND v_has_card
  THEN
    v_level := 'pro_verified';
  ELSIF v_profile.email_confirmed_at IS NOT NULL
     AND v_profile.name IS NOT NULL AND v_profile.name <> ''
     AND v_profile.profession_id IS NOT NULL
     AND v_lead_count >= 1
  THEN
    v_level := 'verified';
  ELSE
    v_level := 'basic';
  END IF;

  UPDATE profiles SET verification_level = v_level::verification_level WHERE id = p_user_id;

  RETURN v_level;
END;
$function$;

-- 3. The cards the public can see, for link previews and the sitemap. No contact details.
CREATE OR REPLACE FUNCTION public.get_card_share_list()
RETURNS TABLE(handle text, slug text, name text, company text, job_title text, city text, tagline text,
              photo_url text, cover_url text, listed boolean, updated_at timestamptz)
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
         c.updated_at
    FROM public.cards c
    JOIN public.profiles p ON p.id = c.user_id
    LEFT JOIN public.professions pr ON pr.id = COALESCE(c.profession_id, p.profession_id)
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

-- 4. Reviews: a marker only the server sets, for reviews a customer left through the review form.
ALTER TABLE public.reviews ADD COLUMN from_customer boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.reviews.from_customer IS
  'True only for a review a customer submitted through the review form (set by the server). Reviews a pro typed in are shown as testimonials.';

CREATE OR REPLACE FUNCTION public.guard_review_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.from_customer := false;
    ELSE
      NEW.from_customer := OLD.from_customer;
      IF OLD.from_customer THEN
        -- A customer's own words and stars cannot be rewritten by the pro.
        NEW.reviewer_name := OLD.reviewer_name;
        NEW.rating := OLD.rating;
        NEW.review_text := OLD.review_text;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_reviews_provenance
BEFORE INSERT OR UPDATE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.guard_review_provenance();

-- The public reviews of one pro, each marked with whether a customer left it.
-- (get_public_reviews stays as it is; a view depends on it.)
CREATE OR REPLACE FUNCTION public.get_card_reviews(p_user_id uuid)
RETURNS TABLE(id uuid, user_id uuid, lead_id uuid, reviewer_name text, rating integer, review_text text,
              is_public boolean, source text, owner_response text, owner_response_at timestamptz,
              created_at timestamptz, from_customer boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.id, r.user_id, r.lead_id, r.reviewer_name, r.rating, r.review_text,
         r.is_public, r.source, r.owner_response, r.owner_response_at, r.created_at, r.from_customer
  FROM public.reviews r
  WHERE r.is_public = true
    AND r.user_id = p_user_id;
$$;
REVOKE EXECUTE ON FUNCTION public.get_card_reviews(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_card_reviews(uuid) TO anon, authenticated, service_role;

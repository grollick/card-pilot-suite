-- 1. Marketplace metrics: owners read only; the server writes scores.
DROP POLICY IF EXISTS "Owners view marketplace metrics" ON public.marketplace_metrics;
CREATE POLICY "Owners view marketplace metrics" ON public.marketplace_metrics
  FOR SELECT TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));

-- 2. Marketplace bookings: owners cannot add rows that feed their own ranking.
DROP POLICY IF EXISTS "Owners manage business bookings" ON public.business_bookings;
CREATE POLICY "Owners view business bookings" ON public.business_bookings
  FOR SELECT TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));
CREATE POLICY "Owners update business bookings" ON public.business_bookings
  FOR UPDATE TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())))
  WITH CHECK (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));
CREATE POLICY "Owners delete business bookings" ON public.business_bookings
  FOR DELETE TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.guard_business_booking_update()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  -- Browser callers cannot move a booking or make it look recent.
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.business_id := OLD.business_id;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_business_booking_update ON public.business_bookings;
CREATE TRIGGER trg_guard_business_booking_update BEFORE UPDATE ON public.business_bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_booking_update();

-- 3. Lead provenance: only the server can say a contact came from a customer.
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS from_customer boolean;
COMMENT ON COLUMN public.leads.from_customer IS
  'Server-set: true when the contact came in through the card form, a booking or the marketplace. NULL on rows older than this column (read as the source rule).';

CREATE OR REPLACE FUNCTION public.guard_lead_provenance()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  v_browser boolean := COALESCE(auth.role(), '') IN ('anon', 'authenticated');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_browser THEN
      NEW.from_customer := false;
    ELSE
      NEW.from_customer := COALESCE(NEW.from_customer,
        COALESCE(NEW.source IN ('card_form', 'booking', 'marketplace'), false)
        AND COALESCE(NEW.custom_fields_json->>'self_submitted', '') <> 'true');
    END IF;
    RETURN NEW;
  END IF;
  IF v_browser THEN
    -- Frozen on the first browser edit, from the source the row had before it.
    NEW.from_customer := COALESCE(OLD.from_customer,
      COALESCE(OLD.source IN ('card_form', 'booking', 'marketplace'), false));
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_lead_provenance ON public.leads;
CREATE TRIGGER trg_guard_lead_provenance BEFORE INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_provenance();

CREATE OR REPLACE FUNCTION public.customer_lead_count(p_user_id uuid, p_bookings_only boolean DEFAULT false)
RETURNS integer LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT COUNT(DISTINCT COALESCE(NULLIF(lower(l.email), ''), NULLIF(l.phone, ''), l.id::text))::int
  FROM public.leads l
  JOIN public.profiles p ON p.id = l.user_id
  WHERE l.user_id = p_user_id
    AND COALESCE(l.from_customer, COALESCE(l.source IN ('card_form', 'booking', 'marketplace'), false))
    AND (NOT p_bookings_only OR l.source = 'booking')
    AND (l.email IS NULL OR p.email IS NULL OR lower(l.email) <> lower(p.email))
    AND (l.phone IS NULL OR p.phone IS NULL OR l.phone <> p.phone);
$$;
REVOKE ALL ON FUNCTION public.customer_lead_count(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_lead_count(uuid, boolean) TO service_role;

-- 4. Trust score: own account only (admins any), customer contacts only, confirmed email.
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

  SELECT EXISTS(SELECT 1 FROM cards WHERE user_id = p_user_id AND status = 'published') INTO v_has_card;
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
REVOKE ALL ON FUNCTION public.recalculate_trust_score(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recalculate_trust_score(uuid) TO authenticated, service_role;

-- 5. Verification level: same rules.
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

  SELECT EXISTS(SELECT 1 FROM cards WHERE user_id = p_user_id AND status = 'published') INTO v_has_card;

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

-- 6. Referral reward: confirmed email, published card and a contact from a customer.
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

  SELECT EXISTS (
    SELECT 1 FROM cards WHERE user_id = p_user_id AND status = 'published'
  ) INTO v_has_card;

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

-- 7. Automatic campaigns: the plan's active-campaign limit, checked on save.
CREATE OR REPLACE FUNCTION public.check_campaign_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_plan text;
  v_max int;
BEGIN
  IF NEW.status IS DISTINCT FROM 'active' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'active' THEN RETURN NEW; END IF;
  -- Only the signed-in owner switching a campaign on is checked.
  IF auth.uid() IS NULL OR auth.uid() <> NEW.user_id THEN RETURN NEW; END IF;

  v_plan := COALESCE(
    (SELECT ba.granted_plan FROM beta_access ba
      WHERE ba.user_id = NEW.user_id AND ba.is_active AND ba.expiry_date > now() AND ba.start_date <= now()
      ORDER BY ba.expiry_date DESC LIMIT 1),
    (SELECT p.plan FROM profiles p WHERE p.id = NEW.user_id),
    'free');
  v_max := CASE
    WHEN v_plan = 'growth' THEN 1
    WHEN v_plan IN ('pro', 'pro_plus', 'business', 'agency') THEN 5
    ELSE 0 END;

  IF v_max = 0 THEN
    RAISE EXCEPTION 'Automatic campaigns are not part of your plan. Upgrade to switch one on.' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT COUNT(*) FROM auto_campaigns c
       WHERE c.user_id = NEW.user_id AND c.status = 'active' AND c.id <> NEW.id) >= v_max THEN
    RAISE EXCEPTION 'Your plan allows % active campaign%', v_max, CASE WHEN v_max > 1 THEN 's' ELSE '' END
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_check_campaign_limit ON public.auto_campaigns;
CREATE TRIGGER trg_check_campaign_limit BEFORE INSERT OR UPDATE ON public.auto_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.check_campaign_limit();
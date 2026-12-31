-- The trust score could not be worked out at all: it read a profile field that does not exist
-- (the trade is stored as profession_id). Same points as before, now from the real field.
CREATE OR REPLACE FUNCTION public.recalculate_trust_score(p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn2$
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
  IF v_profile.profession_id IS NOT NULL THEN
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

  -- Activity counts only customers backed by a confirmed booking or a customer review.
  v_lead_count := public.proven_customer_count(p_user_id);
  IF v_lead_count >= 1 THEN v_score := v_score + 5; END IF;
  IF v_lead_count >= 5 THEN v_score := v_score + 5; END IF;
  IF v_lead_count >= 20 THEN v_score := v_score + 5; END IF;
  v_signals := v_signals || jsonb_build_object('lead_count', v_lead_count);

  v_booking_count := v_lead_count;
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
$fn2$;

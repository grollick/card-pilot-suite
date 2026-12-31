-- Cross-account and fakeable-number fixes (security review, medium items).
-- Nothing is deleted or rewritten; existing rows keep their values.

-- 1. A record that points at a contact must belong to the same account as that contact.
CREATE OR REPLACE FUNCTION public.guard_lead_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_col text := COALESCE(TG_ARGV[0], 'lead_id');
  v_lead uuid := NULLIF(to_jsonb(NEW) ->> v_col, '')::uuid;
  v_owner uuid := NULLIF(to_jsonb(NEW) ->> 'user_id', '')::uuid;
BEGIN
  IF v_lead IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE'
     AND (to_jsonb(OLD) ->> v_col) IS NOT DISTINCT FROM (to_jsonb(NEW) ->> v_col)
     AND (to_jsonb(OLD) ->> 'user_id') IS NOT DISTINCT FROM (to_jsonb(NEW) ->> 'user_id') THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.leads WHERE id = v_lead AND user_id = v_owner) THEN
    RAISE EXCEPTION 'That contact belongs to another account' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.guard_lead_owner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.contact_activities;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.contact_activities
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.scheduled_followups;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.scheduled_followups
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.tasks;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.recurring_plans;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.recurring_plans
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
-- Bookings: a new booking with someone else's contact already has it cleared (on_booking_created);
-- this closes the edit path, so a booking can never be re-pointed at another account's customer.
DROP TRIGGER IF EXISTS trg_a_guard_booking_lead ON public.bookings;
CREATE TRIGGER trg_a_guard_booking_lead BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');

-- The "last activity" stamp only ever lands on the account's own contact.
CREATE OR REPLACE FUNCTION public.update_contact_last_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  UPDATE public.leads
  SET last_activity_at = COALESCE(NEW.occurred_at, NEW.created_at),
      updated_at = now()
  WHERE id = NEW.lead_id AND user_id = NEW.user_id;
  RETURN NEW;
END;
$fn$;

-- 2. Automation runs: written by the server only, and every record a run names is the run's own account's.
CREATE OR REPLACE FUNCTION public.guard_automation_run()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NEW.automation_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.automation_rules WHERE id = NEW.automation_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That automation belongs to another account' USING ERRCODE = '42501';
  END IF;
  IF NEW.contact_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.leads WHERE id = NEW.contact_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That contact belongs to another account' USING ERRCODE = '42501';
  END IF;
  IF NEW.booking_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = NEW.booking_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That booking belongs to another account' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.guard_automation_run() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_automation_run ON public.automation_runs;
CREATE TRIGGER trg_guard_automation_run BEFORE INSERT OR UPDATE ON public.automation_runs
  FOR EACH ROW EXECUTE FUNCTION public.guard_automation_run();

DROP POLICY IF EXISTS "users_manage_own_automation_runs" ON public.automation_runs;
CREATE POLICY "Users view own automation runs" ON public.automation_runs
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
REVOKE INSERT, UPDATE, DELETE ON public.automation_runs FROM anon, authenticated;

-- Scheduled follow-up emails: created by the server only. The owner may cancel or re-queue one,
-- never change who it goes to, which contact it is for or which wording it uses.
DROP POLICY IF EXISTS "Auth users can insert own followups" ON public.scheduled_followups;
REVOKE INSERT, DELETE ON public.scheduled_followups FROM anon, authenticated;
CREATE OR REPLACE FUNCTION public.guard_followup_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF (to_jsonb(NEW) - 'status' - 'send_at' - 'replied_at')
       IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'send_at' - 'replied_at') THEN
      RAISE EXCEPTION 'A follow-up can only be cancelled or re-queued' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('cancelled', 'pending') THEN
      RAISE EXCEPTION 'A follow-up can only be cancelled or re-queued' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_followup_update ON public.scheduled_followups;
CREATE TRIGGER trg_guard_followup_update BEFORE UPDATE ON public.scheduled_followups
  FOR EACH ROW EXECUTE FUNCTION public.guard_followup_update();

-- AI suggestions, scores and reply logs: the business must be the caller's own,
-- and any lead or booking they name must belong to that same business.
ALTER POLICY "Users manage own suggestions" ON public.ai_assistant_suggestions
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (business_id IS NULL OR business_id IN (
      SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())))
  );

CREATE OR REPLACE FUNCTION public.guard_business_children()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_business uuid := NULLIF(v_row ->> 'business_id', '')::uuid;
  v_lead uuid := NULLIF(v_row ->> 'lead_id', '')::uuid;
  v_booking uuid := NULLIF(v_row ->> 'booking_id', '')::uuid;
BEGIN
  IF v_lead IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.business_leads WHERE id = v_lead AND business_id = v_business) THEN
    RAISE EXCEPTION 'That lead belongs to another business' USING ERRCODE = '42501';
  END IF;
  IF v_booking IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.business_bookings WHERE id = v_booking AND business_id = v_business) THEN
    RAISE EXCEPTION 'That booking belongs to another business' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.guard_business_children() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.ai_assistant_suggestions;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.ai_assistant_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.ai_message_events;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.ai_message_events
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.ai_lead_scores;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.ai_lead_scores
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.copilot_reply_log;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.copilot_reply_log
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.lead_scores;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.lead_scores
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.business_bookings;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.business_bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.sms_messages;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.sms_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();
DROP TRIGGER IF EXISTS trg_a_guard_business_children ON public.sms_message_events;
CREATE TRIGGER trg_a_guard_business_children BEFORE INSERT OR UPDATE ON public.sms_message_events
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_children();

-- 3. Numbers the app shows as history are written by the server only.
-- Autopilot history: read-only for the account.
DROP POLICY IF EXISTS "System can insert autopilot log" ON public.autopilot_log;
REVOKE INSERT, UPDATE, DELETE ON public.autopilot_log FROM anon, authenticated;

-- Daily totals (views, leads, bookings, revenue): read-only for the account.
DROP POLICY IF EXISTS "Users insert own daily metrics" ON public.daily_metrics;
DROP POLICY IF EXISTS "Users update own daily metrics" ON public.daily_metrics;
REVOKE INSERT, UPDATE, DELETE ON public.daily_metrics FROM anon, authenticated;

-- Recurring plans: the visit count and last visit date move only when the server records a visit.
CREATE OR REPLACE FUNCTION public.guard_recurring_plan_counters()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.visits_completed := 0;
      NEW.last_completed_at := NULL;
    ELSE
      NEW.visits_completed := OLD.visits_completed;
      NEW.last_completed_at := OLD.last_completed_at;
      NEW.user_id := OLD.user_id;
      NEW.created_at := OLD.created_at;
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_recurring_plan_counters ON public.recurring_plans;
CREATE TRIGGER trg_guard_recurring_plan_counters BEFORE INSERT OR UPDATE ON public.recurring_plans
  FOR EACH ROW EXECUTE FUNCTION public.guard_recurring_plan_counters();

-- 4. Badges and rank read only signals the pro cannot write alone.
-- A customer counts once there is a confirmed or completed booking with them, or a review they left
-- through the review form. A bare form fill, or anything the pro typed in, does not count.
CREATE OR REPLACE FUNCTION public.proven_customer_count(p_user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $fn$
  SELECT COUNT(DISTINCT s.k)::int FROM (
    SELECT COALESCE(NULLIF(lower(l.email), ''), NULLIF(l.phone, ''), l.id::text) AS k
    FROM public.leads l
    JOIN public.profiles p ON p.id = l.user_id
    WHERE l.user_id = p_user_id
      AND COALESCE(l.from_customer, COALESCE(l.source IN ('card_form', 'booking', 'marketplace'), false))
      AND (l.email IS NULL OR p.email IS NULL OR lower(l.email) <> lower(p.email))
      AND (l.phone IS NULL OR p.phone IS NULL OR l.phone <> p.phone)
      AND EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.lead_id = l.id AND b.user_id = l.user_id AND b.status IN ('confirmed', 'completed'))
    UNION
    SELECT COALESCE(NULLIF(lower(r.reviewer_email), ''), r.id::text)
    FROM public.reviews r
    JOIN public.profiles p ON p.id = r.user_id
    WHERE r.user_id = p_user_id
      AND r.from_customer
      AND (r.reviewer_email IS NULL OR p.email IS NULL OR lower(r.reviewer_email) <> lower(p.email))
  ) s;
$fn$;
REVOKE EXECUTE ON FUNCTION public.proven_customer_count(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.recalculate_verification_level(p_user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn2$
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

  -- Only customers backed by a confirmed booking or a customer review count; a bare form fill does not.
  v_lead_count := public.proven_customer_count(p_user_id);
  v_booking_count := v_lead_count;
  v_trust_score := COALESCE(v_profile.trust_score, 0);

  IF v_profile.email_confirmed_at IS NOT NULL
     AND v_trust_score >= 60
     AND v_profile.name IS NOT NULL AND v_profile.name <> ''
     AND v_profile.profession_id IS NOT NULL
     AND v_profile.phone IS NOT NULL AND v_profile.phone <> ''
     AND v_profile.avatar_url IS NOT NULL
     AND v_booking_count >= 3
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
$fn2$;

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

CREATE OR REPLACE FUNCTION public.refresh_marketplace_scores(p_business_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn2$
DECLARE
  r record;
  v_avg_rating numeric;
  v_review_count int;
  v_booking_30d int;
  v_lead_30d int;
  v_profile_score numeric;
  v_score numeric;
BEGIN
  FOR r IN
    SELECT b.id, b.business_name, b.description, b.logo_url, b.cover_image_url,
           b.phone, b.email, b.website, b.location_city
    FROM businesses b
    WHERE b.is_active = true
      AND b.is_marketplace_visible = true
      AND (p_business_id IS NULL OR b.id = p_business_id)
  LOOP
    SELECT COALESCE(AVG(br.rating), 0), COUNT(*)
    INTO v_avg_rating, v_review_count
    FROM business_reviews br
    WHERE br.business_id = r.id AND br.is_approved = true;

    -- Bookings count once per customer, and only once the booking is confirmed or completed.
    SELECT COUNT(DISTINCT COALESCE(NULLIF(lower(bb.customer_email), ''), NULLIF(bb.customer_phone, ''), bb.id::text))
    INTO v_booking_30d
    FROM business_bookings bb
    WHERE bb.business_id = r.id AND bb.created_at >= now() - interval '30 days'
      AND bb.status IN ('confirmed', 'completed')
      AND (bb.customer_email IS NULL OR r.email IS NULL OR lower(bb.customer_email) <> lower(r.email))
      AND (bb.customer_phone IS NULL OR r.phone IS NULL OR bb.customer_phone <> r.phone);

    -- Enquiries count once per person, never the business's own details.
    SELECT COUNT(DISTINCT COALESCE(NULLIF(lower(bl.email), ''), NULLIF(bl.phone, ''), bl.id::text))
    INTO v_lead_30d
    FROM business_leads bl
    WHERE bl.business_id = r.id AND bl.created_at >= now() - interval '30 days'
      AND (bl.email IS NULL OR r.email IS NULL OR lower(bl.email) <> lower(r.email))
      AND (bl.phone IS NULL OR r.phone IS NULL OR bl.phone <> r.phone);

    v_profile_score := 0;
    IF r.description IS NOT NULL AND r.description <> '' THEN v_profile_score := v_profile_score + 20; END IF;
    IF r.logo_url IS NOT NULL THEN v_profile_score := v_profile_score + 20; END IF;
    IF r.cover_image_url IS NOT NULL THEN v_profile_score := v_profile_score + 15; END IF;
    IF r.phone IS NOT NULL THEN v_profile_score := v_profile_score + 15; END IF;
    IF r.email IS NOT NULL THEN v_profile_score := v_profile_score + 15; END IF;
    IF r.website IS NOT NULL AND r.website <> '' THEN v_profile_score := v_profile_score + 15; END IF;

    -- Weighted score: rating 40%, bookings 30%, reviews 10%, leads 10%, profile 10%
    v_score := (
      (LEAST(v_avg_rating, 5) / 5.0) * 40 +
      LEAST(v_review_count::numeric / 50.0, 1) * 10 +
      LEAST(v_booking_30d::numeric / 20.0, 1) * 30 +
      LEAST(v_lead_30d::numeric / 30.0, 1) * 10 +
      (v_profile_score / 100.0) * 10
    );

    INSERT INTO marketplace_metrics (business_id, avg_rating, review_count, booking_count_30d, lead_count_30d, profile_completeness_score, marketplace_score, updated_at)
    VALUES (r.id, v_avg_rating, v_review_count, v_booking_30d, v_lead_30d, v_profile_score, v_score, now())
    ON CONFLICT (business_id) DO UPDATE SET
      avg_rating = EXCLUDED.avg_rating,
      review_count = EXCLUDED.review_count,
      booking_count_30d = EXCLUDED.booking_count_30d,
      lead_count_30d = EXCLUDED.lead_count_30d,
      profile_completeness_score = EXCLUDED.profile_completeness_score,
      marketplace_score = EXCLUDED.marketplace_score,
      updated_at = now();
  END LOOP;
END;
$fn2$;

-- Marketplace enquiries: a signed-in owner can read, update and remove their enquiries, not add their own,
-- and cannot move one to another business or make an old one look recent.
DROP POLICY IF EXISTS "Owners manage business leads" ON public.business_leads;
CREATE POLICY "Owners view business leads" ON public.business_leads
  FOR SELECT TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));
CREATE POLICY "Owners update business leads" ON public.business_leads
  FOR UPDATE TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())))
  WITH CHECK (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));
CREATE POLICY "Owners delete business leads" ON public.business_leads
  FOR DELETE TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.guard_business_lead_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.business_id := OLD.business_id;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_business_lead_update ON public.business_leads;
CREATE TRIGGER trg_guard_business_lead_update BEFORE UPDATE ON public.business_leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_lead_update();

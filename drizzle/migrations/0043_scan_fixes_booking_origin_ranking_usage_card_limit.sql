-- 1. Bookings: no open insert; record where a booking came from.
DROP POLICY IF EXISTS "Public can create bookings" ON public.bookings;

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS from_customer boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.bookings.from_customer IS 'True only when the booking came through the public booking form (set by the create-booking function).';

-- Existing bookings that came in through the booking flow keep counting.
UPDATE public.bookings b SET from_customer = true
  FROM public.leads l
 WHERE l.id = b.lead_id AND l.source = 'booking'::lead_source;

CREATE OR REPLACE FUNCTION public.guard_booking_provenance()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Browser callers can never mark a booking as coming from a customer.
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.from_customer := false;
    ELSE
      NEW.from_customer := OLD.from_customer;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_a_booking_provenance ON public.bookings;
CREATE TRIGGER trg_a_booking_provenance BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking_provenance();

-- 2. Badges and trust score: only a booking the customer made through the booking form is proof.
CREATE OR REPLACE FUNCTION public.proven_customer_count(p_user_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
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
        WHERE b.lead_id = l.id AND b.user_id = l.user_id AND b.from_customer
          AND b.status IN ('confirmed', 'completed'))
    UNION
    SELECT COALESCE(NULLIF(lower(r.reviewer_email), ''), r.id::text)
    FROM public.reviews r
    JOIN public.profiles p ON p.id = r.user_id
    WHERE r.user_id = p_user_id
      AND r.from_customer
      AND (r.reviewer_email IS NULL OR p.email IS NULL OR lower(r.reviewer_email) <> lower(p.email))
  ) s;
$function$;

-- 3. Marketplace: a browser cannot change a booking's status, and dates are the real ones.
CREATE OR REPLACE FUNCTION public.guard_business_booking_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Browser callers cannot move a booking, make it look recent or change its status.
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.business_id := OLD.business_id;
    NEW.created_at := OLD.created_at;
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.pin_created_at_on_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Browser callers cannot choose when a row was created.
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_pin_business_lead_created_at ON public.business_leads;
CREATE TRIGGER trg_pin_business_lead_created_at BEFORE INSERT ON public.business_leads
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at_on_insert();

DROP TRIGGER IF EXISTS trg_pin_beta_feedback_created_at ON public.beta_feedback;
CREATE TRIGGER trg_pin_beta_feedback_created_at BEFORE INSERT ON public.beta_feedback
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at_on_insert();

-- Enquiries anyone can send are still counted for display, but no longer move the rank.
CREATE OR REPLACE FUNCTION public.refresh_marketplace_scores(p_business_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      AND bb.created_at <= now()
      AND bb.status IN ('confirmed', 'completed')
      AND (bb.customer_email IS NULL OR r.email IS NULL OR lower(bb.customer_email) <> lower(r.email))
      AND (bb.customer_phone IS NULL OR r.phone IS NULL OR bb.customer_phone <> r.phone);

    -- Enquiries count once per person, never the business's own details, never a future date.
    SELECT COUNT(DISTINCT COALESCE(NULLIF(lower(bl.email), ''), NULLIF(bl.phone, ''), bl.id::text))
    INTO v_lead_30d
    FROM business_leads bl
    WHERE bl.business_id = r.id AND bl.created_at >= now() - interval '30 days'
      AND bl.created_at <= now()
      AND (bl.email IS NULL OR r.email IS NULL OR lower(bl.email) <> lower(r.email))
      AND (bl.phone IS NULL OR r.phone IS NULL OR bl.phone <> r.phone);

    v_profile_score := 0;
    IF r.description IS NOT NULL AND r.description <> '' THEN v_profile_score := v_profile_score + 20; END IF;
    IF r.logo_url IS NOT NULL THEN v_profile_score := v_profile_score + 20; END IF;
    IF r.cover_image_url IS NOT NULL THEN v_profile_score := v_profile_score + 15; END IF;
    IF r.phone IS NOT NULL THEN v_profile_score := v_profile_score + 15; END IF;
    IF r.email IS NOT NULL THEN v_profile_score := v_profile_score + 15; END IF;
    IF r.website IS NOT NULL AND r.website <> '' THEN v_profile_score := v_profile_score + 15; END IF;

    -- Weighted score: rating 40%, bookings 30%, reviews 10%, profile 10%.
    -- Enquiries are open to anyone, so they are shown but never ranked on.
    v_score := (
      (LEAST(v_avg_rating, 5) / 5.0) * 40 +
      LEAST(v_review_count::numeric / 50.0, 1) * 10 +
      LEAST(v_booking_30d::numeric / 20.0, 1) * 30 +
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
$function$;

-- 4. AI usage can only be recorded against the caller's own business.
ALTER POLICY "Users can record own usage events" ON public.ai_usage_events
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (business_id IS NULL OR business_id IN (
      SELECT b.id FROM public.businesses b WHERE b.owner_user_id = (SELECT auth.uid())))
  );

-- 5. A suspended owner cannot read customer portal messages.
ALTER POLICY "Owner and token-authenticated can read messages" ON public.client_portal_messages
  USING (((SELECT auth.uid()) = user_id) AND (NOT public.is_account_suspended((SELECT auth.uid()))));

-- 6. Card allowance is not a public lookup; the public rule asks about one card instead.
CREATE OR REPLACE FUNCTION public.extra_card_is_public(p_card_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.cards c
     WHERE c.id = p_card_id
       AND c.status = 'published'::card_status
       AND public.account_card_limit(c.user_id) <> 1);
$function$;

GRANT EXECUTE ON FUNCTION public.extra_card_is_public(uuid) TO anon, authenticated, service_role;

ALTER POLICY "Public can view published cards" ON public.cards
  USING (status = 'published'::card_status AND (is_primary OR public.extra_card_is_public(id)));

REVOKE EXECUTE ON FUNCTION public.account_card_limit(uuid) FROM PUBLIC, anon, authenticated;
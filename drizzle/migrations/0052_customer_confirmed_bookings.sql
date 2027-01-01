-- A booking made through a public card proves nothing about who typed it in. It counts toward the
-- badge, "Jobs booked" and the referral reward only after the person at that email address taps the
-- link in the booking email. Only the hash of that link's token is stored.
ALTER TABLE public.bookings
  ADD COLUMN customer_confirmed_at timestamptz,
  ADD COLUMN customer_confirm_hash text;

COMMENT ON COLUMN public.bookings.customer_confirmed_at IS 'Set only by confirm_booking_customer when the customer taps the link in their booking email.';
COMMENT ON COLUMN public.bookings.customer_confirm_hash IS 'SHA-256 of the confirmation link token. Server-set; the token itself is never stored.';

CREATE UNIQUE INDEX bookings_customer_confirm_hash_key
  ON public.bookings (customer_confirm_hash) WHERE customer_confirm_hash IS NOT NULL;

-- Bookings that already counted before this rule keep counting.
UPDATE public.bookings SET customer_confirmed_at = created_at
WHERE from_customer AND status IN ('confirmed', 'completed');

CREATE OR REPLACE FUNCTION public.guard_booking_provenance()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Browser callers can never mark a booking as coming from a customer, or as confirmed by one.
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.from_customer := false;
      NEW.customer_confirmed_at := NULL;
      NEW.customer_confirm_hash := NULL;
    ELSE
      NEW.from_customer := OLD.from_customer;
      NEW.customer_confirmed_at := OLD.customer_confirmed_at;
      NEW.customer_confirm_hash := OLD.customer_confirm_hash;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.confirm_booking_customer(p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v record;
BEGIN
  IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  SELECT id, user_id, lead_id, customer_email, customer_confirmed_at, created_at, from_customer
  INTO v FROM bookings WHERE customer_confirm_hash = p_hash FOR UPDATE;

  IF NOT FOUND OR NOT COALESCE(v.from_customer, false) THEN
    RETURN jsonb_build_object('ok', false);
  END IF;
  IF v.customer_confirmed_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'already', true);
  END IF;
  IF v.created_at < now() - interval '30 days' THEN
    RETURN jsonb_build_object('ok', false, 'expired', true);
  END IF;

  UPDATE bookings SET customer_confirmed_at = now() WHERE id = v.id;

  -- The contact's history is touched only when the confirmed address is that contact's own.
  IF v.lead_id IS NOT NULL AND COALESCE(v.customer_email, '') <> '' THEN
    UPDATE leads SET last_activity_at = now(), updated_at = now()
    WHERE id = v.lead_id AND user_id = v.user_id AND lower(email) = lower(v.customer_email);
    IF FOUND THEN
      INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at)
      VALUES (v.user_id, v.lead_id, 'booking_created', 'Customer confirmed their booking request by email', NULL, now());
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', true, 'already', false);
END $function$;

REVOKE EXECUTE ON FUNCTION public.confirm_booking_customer(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking_customer(text) TO service_role;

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
          AND b.customer_confirmed_at IS NOT NULL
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

CREATE OR REPLACE FUNCTION public.customer_lead_count(p_user_id uuid, p_bookings_only boolean DEFAULT false)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT COUNT(DISTINCT COALESCE(NULLIF(lower(l.email), ''), NULLIF(l.phone, ''), l.id::text))::int
  FROM public.leads l
  JOIN public.profiles p ON p.id = l.user_id
  WHERE l.user_id = p_user_id
    AND COALESCE(l.from_customer, COALESCE(l.source IN ('card_form', 'booking', 'marketplace'), false))
    AND (NOT p_bookings_only OR l.source = 'booking')
    AND (l.email IS NULL OR p.email IS NULL OR lower(l.email) <> lower(p.email))
    AND (l.phone IS NULL OR p.phone IS NULL OR l.phone <> p.phone)
    -- A typed-in name and email is not a customer until that person confirms a booking by email.
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.lead_id = l.id AND b.user_id = l.user_id AND b.from_customer
        AND b.customer_confirmed_at IS NOT NULL);
$function$;

CREATE OR REPLACE FUNCTION public.get_card_trust(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN p_user_id IS NULL
      OR public.account_is_free_tier(p_user_id)
      OR public.is_account_suspended(p_user_id) THEN NULL
  ELSE jsonb_strip_nulls(jsonb_build_object(
    'licence', (SELECT jsonb_build_object('issuer', t.issuer, 'region', t.region,
        'last3', CASE WHEN t.show_last3 AND length(t.reference_number) >= 3 THEN right(t.reference_number, 3) END)
      FROM public.trust_items t
      WHERE t.user_id = p_user_id AND t.kind = 'licence' AND t.status = 'checked'
        AND (t.expires_on IS NULL OR t.expires_on > public.trust_today())),
    'insurance', (SELECT jsonb_build_object('valid_through', t.expires_on)
      FROM public.trust_items t
      WHERE t.user_id = p_user_id AND t.kind = 'insurance' AND t.status = 'checked'
        AND t.expires_on > public.trust_today()),
    'reviews', (SELECT CASE WHEN count(*) >= 3
        THEN jsonb_build_object('count', count(*), 'average', round(avg(r.rating)::numeric, 1)) END
      FROM public.reviews r
      WHERE r.user_id = p_user_id AND r.from_customer AND r.is_public),
    'jobs', (SELECT CASE WHEN count(*) >= 5 THEN count(*) END
      FROM public.bookings b
      JOIN public.profiles p ON p.id = b.user_id
      WHERE b.user_id = p_user_id AND b.from_customer AND b.status IN ('confirmed', 'completed')
        AND b.customer_confirmed_at IS NOT NULL
        AND (b.customer_email IS NULL OR p.email IS NULL OR lower(b.customer_email) <> lower(p.email))
        AND (b.customer_phone IS NULL OR p.phone IS NULL OR b.customer_phone <> p.phone))
  )) END;
$function$;

CREATE OR REPLACE FUNCTION public.capture_lead(p_owner_id uuid, p_name text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_source text DEFAULT 'card_form'::text, p_activity_type text DEFAULT 'form_submitted'::text, p_activity_title text DEFAULT 'Contact form submitted'::text, p_activity_description text DEFAULT NULL::text, p_meta_json jsonb DEFAULT '{}'::jsonb, p_handle text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_lead_id uuid;
  v_is_existing boolean := false;
  v_stage_id uuid;
  v_today date := CURRENT_DATE;
  v_description text := p_activity_description;
  v_title text := p_activity_title;
  -- Set only by the server when the signed-in account owner adds the contact themselves.
  v_by_owner boolean := COALESCE(p_meta_json->>'by_owner', '') = 'true';
  v_meta jsonb := COALESCE(p_meta_json, '{}'::jsonb) - 'by_owner';
BEGIN
  IF p_email IS NOT NULL AND p_email <> '' THEN
    SELECT id INTO v_lead_id
    FROM leads WHERE user_id = p_owner_id AND email = p_email LIMIT 1;
  END IF;

  IF v_lead_id IS NULL AND p_phone IS NOT NULL AND p_phone <> '' THEN
    SELECT id INTO v_lead_id
    FROM leads WHERE user_id = p_owner_id AND phone = p_phone LIMIT 1;
  END IF;

  SELECT id INTO v_stage_id
  FROM pipeline_stages
  WHERE user_id = p_owner_id
  ORDER BY sort_order ASC LIMIT 1;

  IF v_lead_id IS NOT NULL THEN
    v_is_existing := true;
    -- Existing contact: keep the saved name, phone, email and custom fields untouched.
    IF v_by_owner THEN
      UPDATE leads SET last_activity_at = now(), updated_at = now()
      WHERE id = v_lead_id;
    ELSE
      -- Anyone can type a known email or phone into a public form. The contact itself is left
      -- alone, and the note is titled by the server and marked as not confirmed.
      v_title := CASE p_activity_type
        WHEN 'quote_requested' THEN 'Quote request through your card (sender not confirmed)'
        WHEN 'form_submitted' THEN 'Message through your card (sender not confirmed)'
        ELSE 'New request (sender not confirmed)' END;
    END IF;
    v_description := concat_ws(E'\n', NULLIF(p_activity_description, ''),
      'Submitted as: ' || concat_ws(', ', NULLIF(left(p_name, 200), ''), NULLIF(left(p_email, 255), ''), NULLIF(left(p_phone, 40), '')));
  ELSE
    INSERT INTO leads (user_id, name, email, phone, source, stage_id, custom_fields_json)
    VALUES (
      p_owner_id,
      p_name,
      NULLIF(p_email, ''),
      NULLIF(p_phone, ''),
      p_source::lead_source,
      v_stage_id,
      v_meta
    )
    RETURNING id INTO v_lead_id;
  END IF;

  IF v_lead_id IS NOT NULL THEN
    INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at)
    VALUES (p_owner_id, v_lead_id, p_activity_type, v_title, v_description, now());
  END IF;

  IF p_handle IS NOT NULL AND p_handle <> '' THEN
    INSERT INTO analytics_events (user_id, handle, event_type, lead_id, meta_json)
    VALUES (p_owner_id, p_handle, 'form_submit', v_lead_id,
      jsonb_build_object('type', p_source, 'lead_id', v_lead_id, 'duplicate', v_is_existing) || v_meta);
  END IF;

  INSERT INTO daily_metrics (user_id, metric_date, leads_count)
  VALUES (p_owner_id, v_today, CASE WHEN v_is_existing THEN 0 ELSE 1 END)
  ON CONFLICT (user_id, metric_date)
  DO UPDATE SET
    leads_count = daily_metrics.leads_count + CASE WHEN v_is_existing THEN 0 ELSE 1 END,
    updated_at = now();

  RETURN jsonb_build_object(
    'lead_id', v_lead_id,
    'is_existing', v_is_existing,
    'stage_id', v_stage_id
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.on_booking_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_lead_id uuid;
  v_is_existing boolean := false;
  v_stage_id uuid;
  v_service_price numeric := 0;
  -- A booking typed into the public form: who sent it is not proven yet.
  v_unproven boolean := COALESCE(NEW.from_customer, false);
BEGIN
  IF NEW.lead_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM leads WHERE id = NEW.lead_id AND user_id = NEW.user_id) THEN
    NEW.lead_id := NULL;
  END IF;
  IF NEW.service_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM booking_services WHERE id = NEW.service_id AND user_id = NEW.user_id) THEN
    NEW.service_id := NULL;
  END IF;

  IF NEW.lead_id IS NOT NULL THEN
    INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at)
    VALUES (NEW.user_id, NEW.lead_id, 'booking_created',
      'Booking created: ' || NEW.customer_name,
      'Scheduled: ' || NEW.start_datetime::text,
      now());

    IF NEW.service_id IS NOT NULL THEN
      SELECT COALESCE(price, 0) INTO v_service_price FROM booking_services WHERE id = NEW.service_id;
    END IF;

    INSERT INTO daily_metrics (user_id, metric_date, bookings_count, revenue)
    VALUES (NEW.user_id, CURRENT_DATE, 1, v_service_price)
    ON CONFLICT (user_id, metric_date)
    DO UPDATE SET
      bookings_count = daily_metrics.bookings_count + 1,
      revenue = daily_metrics.revenue + v_service_price,
      updated_at = now();

    RETURN NEW;
  END IF;

  IF NEW.customer_email IS NOT NULL AND NEW.customer_email <> '' THEN
    SELECT id INTO v_lead_id
    FROM leads WHERE user_id = NEW.user_id AND email = NEW.customer_email LIMIT 1;
  END IF;

  IF v_lead_id IS NULL AND NEW.customer_phone IS NOT NULL AND NEW.customer_phone <> '' THEN
    SELECT id INTO v_lead_id
    FROM leads WHERE user_id = NEW.user_id AND phone = NEW.customer_phone LIMIT 1;
  END IF;

  SELECT id INTO v_stage_id
  FROM pipeline_stages WHERE user_id = NEW.user_id ORDER BY sort_order ASC LIMIT 1;

  IF v_lead_id IS NOT NULL THEN
    v_is_existing := true;
    -- The contact is left alone until the customer confirms by email (confirm_booking_customer).
    IF NOT v_unproven THEN
      UPDATE leads SET
        last_activity_at = now(),
        updated_at = now()
      WHERE id = v_lead_id;
    END IF;
  ELSE
    INSERT INTO leads (user_id, name, email, phone, source, stage_id)
    VALUES (
      NEW.user_id,
      NEW.customer_name,
      NULLIF(NEW.customer_email, ''),
      NULLIF(NEW.customer_phone, ''),
      'booking'::lead_source,
      v_stage_id
    )
    RETURNING id INTO v_lead_id;
  END IF;

  NEW.lead_id := v_lead_id;

  IF v_lead_id IS NOT NULL THEN
    INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at)
    VALUES (NEW.user_id, v_lead_id, 'booking_created',
      CASE WHEN v_is_existing AND v_unproven THEN 'Booking request through your card (sender not confirmed)'
           WHEN v_is_existing THEN 'Returning customer booked'
           ELSE 'New booking created' END || ': ' || NEW.customer_name,
      'Scheduled: ' || NEW.start_datetime::text,
      now());
  END IF;

  IF NEW.service_id IS NOT NULL THEN
    SELECT COALESCE(price, 0) INTO v_service_price FROM booking_services WHERE id = NEW.service_id;
  END IF;

  INSERT INTO daily_metrics (user_id, metric_date, bookings_count, leads_count, revenue)
  VALUES (NEW.user_id, CURRENT_DATE,
    1,
    CASE WHEN v_is_existing THEN 0 ELSE 1 END,
    v_service_price)
  ON CONFLICT (user_id, metric_date)
  DO UPDATE SET
    bookings_count = daily_metrics.bookings_count + 1,
    leads_count = daily_metrics.leads_count + CASE WHEN v_is_existing THEN 0 ELSE 1 END,
    revenue = daily_metrics.revenue + v_service_price,
    updated_at = now();

  RETURN NEW;
END;
$function$;
-- A note that came from a public form and matched a saved contact: who sent it is not proven.
ALTER TABLE public.contact_activities ADD COLUMN sender_unconfirmed boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.contact_activities.sender_unconfirmed IS 'True when a public form matched this saved contact by email or phone and the sender has not confirmed by email. Such a note never moves the contact''s last activity.';

CREATE OR REPLACE FUNCTION public.update_contact_last_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- An unconfirmed public submission is recorded, but it does not touch the contact itself.
  IF NEW.sender_unconfirmed THEN
    RETURN NEW;
  END IF;
  UPDATE public.leads
  SET last_activity_at = COALESCE(NEW.occurred_at, NEW.created_at),
      updated_at = now()
  WHERE id = NEW.lead_id AND user_id = NEW.user_id;
  RETURN NEW;
END;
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
  v_unconfirmed boolean := false;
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
      v_unconfirmed := true;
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
    INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at, sender_unconfirmed)
    VALUES (p_owner_id, v_lead_id, p_activity_type, v_title, v_description, now(), v_unconfirmed);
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
    INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at, sender_unconfirmed)
    VALUES (NEW.user_id, v_lead_id, 'booking_created',
      CASE WHEN v_is_existing AND v_unproven THEN 'Booking request through your card (sender not confirmed)'
           WHEN v_is_existing THEN 'Returning customer booked'
           ELSE 'New booking created' END || ': ' || NEW.customer_name,
      'Scheduled: ' || NEW.start_datetime::text,
      now(),
      v_is_existing AND v_unproven);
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
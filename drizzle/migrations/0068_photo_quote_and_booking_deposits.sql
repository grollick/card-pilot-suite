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
        WHEN 'photo_quote_lead' THEN 'Photo quote through your card (sender not confirmed)'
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

-- Photo quotes reuse the card's quote request records.
ALTER TABLE public.quote_requests
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'form',
  ADD COLUMN IF NOT EXISTS pro_summary text;
ALTER TABLE public.quote_requests ADD CONSTRAINT quote_requests_kind_check CHECK (kind IN ('form', 'photo_quote'));
CREATE INDEX IF NOT EXISTS quote_requests_lead_idx ON public.quote_requests (lead_id);
CREATE INDEX IF NOT EXISTS quote_requests_user_created_idx ON public.quote_requests (user_id, created_at DESC);

-- Only the server files a photo quote; a browser can never mark a row as one or move it to another account.
CREATE OR REPLACE FUNCTION public.guard_quote_request_kind() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.kind := 'form';
      NEW.pro_summary := NULL;
    ELSE
      NEW.kind := OLD.kind;
      NEW.user_id := OLD.user_id;
      NEW.lead_id := OLD.lead_id;
      NEW.photo_urls := OLD.photo_urls;
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_quote_request_kind ON public.quote_requests;
CREATE TRIGGER trg_guard_quote_request_kind BEFORE INSERT OR UPDATE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_quote_request_kind();

-- A photo quote counts as a customer reaching out, like the other card forms.
CREATE OR REPLACE FUNCTION public.guard_lead_provenance() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
DECLARE
  v_browser boolean := COALESCE(auth.role(), '') IN ('anon', 'authenticated');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_browser THEN
      NEW.from_customer := false;
    ELSE
      NEW.from_customer := COALESCE(NEW.from_customer,
        COALESCE(NEW.source::text IN ('card_form', 'booking', 'marketplace', 'ai_assistant', 'photo_quote'), false)
        AND COALESCE(NEW.custom_fields_json->>'self_submitted', '') <> 'true');
    END IF;
    RETURN NEW;
  END IF;
  IF v_browser THEN
    -- Frozen on the first browser edit, from the source the row had before it.
    NEW.from_customer := COALESCE(OLD.from_customer,
      COALESCE(OLD.source::text IN ('card_form', 'booking', 'marketplace', 'ai_assistant', 'photo_quote'), false));
  END IF;
  RETURN NEW;
END $fn$;

-- Bell and phone alert: "New photo quote from {name}".
CREATE OR REPLACE FUNCTION public.push_on_contact_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE v_name text; v_what text; v_quote boolean; v_ai boolean; v_photo boolean;
BEGIN
  IF NEW.lead_id IS NULL OR NEW.activity_type NOT IN ('form_submitted', 'quote_requested', 'ai_assistant_lead', 'photo_quote_lead') THEN RETURN NEW; END IF;
  -- A note the pro saved themselves is not a customer reaching out.
  IF auth.uid() IS NOT NULL AND auth.uid() = NEW.user_id THEN RETURN NEW; END IF;
  SELECT l.name INTO v_name FROM public.leads l WHERE l.id = NEW.lead_id;
  v_quote := NEW.activity_type = 'quote_requested';
  v_ai := NEW.activity_type = 'ai_assistant_lead';
  v_photo := NEW.activity_type = 'photo_quote_lead';
  v_what := NULLIF(btrim(substring(COALESCE(NEW.description, '') from CASE WHEN v_photo THEN 'Service: ([^\n]+)' ELSE 'Project: ([^\n]+)' END)), '');
  PERFORM public.push_notify_pro(NEW.user_id, 'new_lead',
    CASE WHEN v_photo THEN 'New photo quote from ' WHEN v_ai THEN 'New AI assistant lead from ' WHEN v_quote THEN 'New job request from ' ELSE 'New lead from ' END || public.push_first_name(v_name),
    CASE WHEN v_ai THEN 'They asked your AI assistant. Tap to see the chat.'
         WHEN v_photo THEN COALESCE(left(v_what, 80), 'Tap to see the photos.')
         ELSE COALESCE(left(v_what, 80), 'Tap to see the details.') END,
    '/app/contacts/' || NEW.lead_id, 'lead', NEW.lead_id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_contact_activity failed: %', SQLERRM;
  RETURN NEW;
END $fn$;

-- Customer photos are private: only the pro they were sent to can open or remove them.
CREATE POLICY "Quote photos: the pro reads their own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'quote-photos' AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text);
CREATE POLICY "Quote photos: the pro deletes their own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'quote-photos' AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text);

-- Booking deposits. The pro's settings, a per-service choice, and what each booking asked for.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS deposit_settings jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.booking_services
  ADD COLUMN IF NOT EXISTS deposit_mode text,
  ADD COLUMN IF NOT EXISTS deposit_value numeric;
ALTER TABLE public.booking_services ADD CONSTRAINT booking_services_deposit_mode_check
  CHECK (deposit_mode IS NULL OR deposit_mode IN ('none', 'fixed', 'percent'));
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS deposit_amount numeric,
  ADD COLUMN IF NOT EXISTS deposit_status text,
  ADD COLUMN IF NOT EXISTS deposit_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS deposit_reminded_at timestamptz,
  ADD COLUMN IF NOT EXISTS deposit_invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_deposit_status_check
  CHECK (deposit_status IS NULL OR deposit_status IN ('pending', 'received'));
CREATE INDEX IF NOT EXISTS bookings_deposit_pending_idx ON public.bookings (created_at) WHERE deposit_status = 'pending';
CREATE INDEX IF NOT EXISTS bookings_deposit_invoice_idx ON public.bookings (deposit_invoice_id);

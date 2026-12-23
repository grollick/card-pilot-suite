-- ── Helpers ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_account_suspended(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE((SELECT p.is_suspended FROM public.profiles p WHERE p.id = p_user_id), false);
$$;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_changed_at timestamptz;

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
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
      NEW.email_changed_at := OLD.email_changed_at;
    ELSE
      NEW.plan := 'free'; NEW.verification_level := 'basic'; NEW.trust_level := 'new';
      NEW.trust_score := 10; NEW.trust_signals := NULL; NEW.abuse_flags := NULL;
      NEW.is_suspended := false; NEW.suspended_reason := NULL; NEW.featured := false; NEW.featured_until := NULL;
      NEW.is_demo := false;
      NEW.email_confirmed_at := NULL;
      NEW.email_changed_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

-- A changed sign-in address has not been proven yet: clear the confirmed marker.
CREATE OR REPLACE FUNCTION public.handle_auth_email_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  BEGIN
    UPDATE public.profiles SET email_confirmed_at = NULL, email_changed_at = now() WHERE id = NEW.id;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_auth_email_change failed: %', SQLERRM;
  END;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_auth_email_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_email_changed ON auth.users;
CREATE TRIGGER on_auth_user_email_changed
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW WHEN (lower(OLD.email) IS DISTINCT FROM lower(NEW.email))
  EXECUTE FUNCTION public.handle_auth_email_change();

-- The signed-in customer's address, only once that address has been proven.
CREATE OR REPLACE FUNCTION public.client_confirmed_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT cp.email
  FROM public.client_profiles cp
  JOIN public.profiles p ON p.id = cp.user_id
  WHERE cp.user_id = auth.uid()
    AND cp.email IS NOT NULL
    AND p.email_confirmed_at IS NOT NULL
    AND NOT COALESCE(p.is_suspended, false)
    AND lower(cp.email) = lower(auth.jwt() ->> 'email')
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.client_confirmed_email() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_confirmed_email() TO authenticated, service_role;

-- ── Customer-account rules use the proven address ───────────────────────
ALTER POLICY "Clients can view own bookings" ON public.bookings
  USING (lead_id IN (SELECT l.id FROM public.leads l WHERE l.email = (SELECT public.client_confirmed_email())));
ALTER POLICY "Clients can update own bookings" ON public.bookings
  USING (lead_id IN (SELECT l.id FROM public.leads l WHERE l.email = (SELECT public.client_confirmed_email())))
  WITH CHECK (status = 'cancelled'::booking_status
    AND lead_id IN (SELECT l.id FROM public.leads l WHERE l.email = (SELECT public.client_confirmed_email())));
ALTER POLICY "Clients can view own lead records" ON public.leads
  USING (email = (SELECT public.client_confirmed_email()));
ALTER POLICY "Clients can view linked business services" ON public.booking_services
  USING (active = true AND user_id IN (SELECT l.user_id FROM public.leads l WHERE l.email = (SELECT public.client_confirmed_email())));
ALTER POLICY "Clients can view linked business availability" ON public.availability_rules
  USING (user_id IN (SELECT l.user_id FROM public.leads l WHERE l.email = (SELECT public.client_confirmed_email()))
    AND EXISTS (SELECT 1 FROM public.cards c WHERE c.user_id = availability_rules.user_id AND c.status = 'published'::card_status));
ALTER POLICY "Clients can view linked business profiles" ON public.profiles
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'client'::app_role)
    AND EXISTS (SELECT 1 FROM public.leads l WHERE l.user_id = profiles.id AND l.email = (SELECT public.client_confirmed_email())));

CREATE OR REPLACE FUNCTION public.get_client_business_profiles(p_ids uuid[])
 RETURNS TABLE(id uuid, name text, company text, avatar_url text, city text, phone text, handle text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT p.id, p.name, p.company, p.avatar_url, p.city, p.phone, p.handle
  FROM public.profiles p
  WHERE p.id = ANY(p_ids)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.user_id = p.id AND l.email = public.client_confirmed_email()
    );
$function$;

-- ── Suspended accounts: customer portal ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_portal_business_profile(p_token text)
 RETURNS TABLE(name text, company text, handle text, avatar_url text, city text, bio text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT p.name, p.company, p.handle, p.avatar_url, p.city, p.bio
  FROM public.client_portal_tokens t
  JOIN public.profiles p ON p.id = t.user_id
  WHERE p_token IS NOT NULL AND t.token::text = p_token AND t.expires_at > now()
    AND NOT COALESCE(p.is_suspended, false)
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.get_portal_session(p_token text)
 RETURNS TABLE(lead_id uuid, user_id uuid, expires_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT t.lead_id, t.user_id, t.expires_at FROM client_portal_tokens t
  WHERE p_token IS NOT NULL AND t.token::text = p_token AND t.expires_at > now()
    AND NOT public.is_account_suspended(t.user_id)
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.send_portal_message(p_token text, p_message text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_lead uuid; v_user uuid;
BEGIN
  IF p_message IS NULL OR length(trim(p_message)) = 0 OR length(p_message) > 5000 THEN
    RAISE EXCEPTION 'Invalid message' USING ERRCODE = '22023';
  END IF;
  SELECT t.lead_id, t.user_id INTO v_lead, v_user FROM client_portal_tokens t
  WHERE t.token::text = p_token AND t.expires_at > now()
    AND NOT public.is_account_suspended(t.user_id) LIMIT 1;
  IF v_lead IS NULL THEN RAISE EXCEPTION 'Invalid or expired portal link' USING ERRCODE = '42501'; END IF;
  INSERT INTO client_portal_messages (user_id, lead_id, message, sender) VALUES (v_user, v_lead, trim(p_message), 'client');
END; $function$;

ALTER POLICY "Users manage own portal tokens" ON public.client_portal_tokens
  USING (auth.uid() = user_id AND NOT public.is_account_suspended(auth.uid()))
  WITH CHECK (auth.uid() = user_id AND NOT public.is_account_suspended(auth.uid()));
CREATE POLICY "Users view own portal tokens" ON public.client_portal_tokens
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

ALTER POLICY "Users manage own portal messages" ON public.client_portal_messages
  USING (auth.uid() = user_id AND NOT public.is_account_suspended(auth.uid()))
  WITH CHECK (auth.uid() = user_id AND NOT public.is_account_suspended(auth.uid()));
ALTER POLICY "Owners insert portal messages" ON public.client_portal_messages
  WITH CHECK (auth.uid() = user_id AND NOT public.is_account_suspended(auth.uid()));

-- ── Suspended accounts: teams ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_org_member(_user_id uuid, _org_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id = _user_id AND org_id = _org_id)
    AND NOT public.is_account_suspended(_user_id)
$function$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_user_id uuid, _org_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id = _user_id AND org_id = _org_id AND role IN ('owner', 'admin'))
    AND NOT public.is_account_suspended(_user_id)
$function$;

CREATE OR REPLACE FUNCTION public.is_org_manager_or_above(_user_id uuid, _org_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = _user_id AND org_id = _org_id AND role::text IN ('owner', 'admin', 'manager')
  ) AND NOT public.is_account_suspended(_user_id)
$function$;

CREATE OR REPLACE FUNCTION public.has_org_role(_user_id uuid, _org_id uuid, _role org_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id = _user_id AND org_id = _org_id AND role = _role)
    AND (COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR COALESCE(_user_id = auth.uid(), false))
    AND NOT public.is_account_suspended(_user_id)
$function$;

-- ── Hidden businesses keep their reviews, categories and services private ─
ALTER POLICY "Public can view approved reviews" ON public.business_reviews
  USING (is_approved = true AND business_id IN (SELECT b.id FROM public.businesses b WHERE b.is_active AND b.is_marketplace_visible));
ALTER POLICY "Public can view categories" ON public.business_categories
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.is_active AND b.is_marketplace_visible));
ALTER POLICY "Public can view active services" ON public.services
  USING (is_active = true AND business_id IN (SELECT b.id FROM public.businesses b WHERE b.is_active AND b.is_marketplace_visible));

-- ── AI plan limits: active plans only ───────────────────────────────────
ALTER POLICY "Anyone can read plan limits" ON public.ai_plan_limits
  USING (plan_id IN (SELECT sp.id FROM public.subscription_plans sp WHERE sp.is_active));

-- ── Lead scores must belong to the same business as the lead ────────────
CREATE OR REPLACE FUNCTION public.validate_ai_lead_score()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.score < 1 OR NEW.score > 100 THEN
    RAISE EXCEPTION 'score must be between 1 and 100';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.business_leads bl WHERE bl.id = NEW.lead_id AND bl.business_id = NEW.business_id) THEN
    RAISE EXCEPTION 'lead does not belong to this business' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

-- ── Booking page services: published card or the owner ──────────────────
CREATE OR REPLACE FUNCTION public.get_services_by_handle(p_handle text)
 RETURNS TABLE(id uuid, name text, description text, duration_min integer, price numeric)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT bs.id, bs.name, bs.description, bs.duration_min, bs.price
  FROM booking_services bs
  JOIN profiles p ON p.id = bs.user_id
  WHERE p.handle = lower(trim(p_handle))
    AND bs.active = true
    AND (p.id = (SELECT auth.uid())
      OR EXISTS (SELECT 1 FROM cards c WHERE c.user_id = p.id AND c.status = 'published'))
  ORDER BY bs.name;
$function$;

-- ── Campaign post counter is server-written ─────────────────────────────
CREATE OR REPLACE FUNCTION public.guard_campaign_counters()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN NEW.posts_generated := 0;
    ELSE NEW.posts_generated := OLD.posts_generated; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_campaign_counters ON public.auto_campaigns;
CREATE TRIGGER trg_guard_campaign_counters BEFORE INSERT OR UPDATE ON public.auto_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.guard_campaign_counters();

-- ── A booking may only point at its own pro's contact and service ───────
CREATE OR REPLACE FUNCTION public.on_booking_created()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_lead_id uuid;
  v_is_existing boolean := false;
  v_stage_id uuid;
  v_service_price numeric := 0;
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
    UPDATE leads SET
      last_activity_at = now(),
      updated_at = now()
    WHERE id = v_lead_id;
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
      CASE WHEN v_is_existing THEN 'Returning customer booked' ELSE 'New booking created' END || ': ' || NEW.customer_name,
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
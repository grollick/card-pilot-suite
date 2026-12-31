-- ───────── Alert bell: user-keyed rows and a link ─────────
ALTER TABLE public.business_notifications ALTER COLUMN business_id DROP NOT NULL;
ALTER TABLE public.business_notifications ADD COLUMN IF NOT EXISTS link text;
ALTER TABLE public.business_notifications ADD CONSTRAINT business_notifications_has_owner CHECK (business_id IS NOT NULL OR user_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS business_notifications_user_created_idx ON public.business_notifications (user_id, created_at DESC);

DROP POLICY IF EXISTS owner_access_notifications ON public.business_notifications;
CREATE POLICY "Owners read their notifications" ON public.business_notifications FOR SELECT TO authenticated
  USING ((business_id IS NULL AND user_id = (select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_notifications.business_id AND b.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners mark their notifications" ON public.business_notifications FOR UPDATE TO authenticated
  USING ((business_id IS NULL AND user_id = (select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_notifications.business_id AND b.owner_user_id = (select auth.uid())))
  WITH CHECK ((business_id IS NULL AND user_id = (select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_notifications.business_id AND b.owner_user_id = (select auth.uid())));
CREATE POLICY "Owners delete their notifications" ON public.business_notifications FOR DELETE TO authenticated
  USING ((business_id IS NULL AND user_id = (select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_notifications.business_id AND b.owner_user_id = (select auth.uid())));

-- ───────── Devices ─────────
CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_kind text CHECK (request_kind IN ('lead', 'booking', 'estimate_request')),
  request_id uuid,
  news boolean NOT NULL DEFAULT false,
  device_label text NOT NULL DEFAULT 'This device',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_sent_at timestamptz,
  CONSTRAINT push_subscriptions_one_target CHECK ((user_id IS NOT NULL) <> (request_id IS NOT NULL)),
  CONSTRAINT push_subscriptions_request_pair CHECK ((request_kind IS NULL) = (request_id IS NULL))
);
CREATE UNIQUE INDEX push_subscriptions_endpoint_target_idx ON public.push_subscriptions (endpoint, COALESCE(request_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions (user_id);
CREATE INDEX push_subscriptions_request_idx ON public.push_subscriptions (request_kind, request_id);
GRANT SELECT, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros see their own devices" ON public.push_subscriptions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Pros remove their own devices" ON public.push_subscriptions FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- ───────── Settings ─────────
CREATE TABLE public.push_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  new_lead boolean NOT NULL DEFAULT true,
  new_booking boolean NOT NULL DEFAULT true,
  booking_change boolean NOT NULL DEFAULT true,
  new_review boolean NOT NULL DEFAULT true,
  new_message boolean NOT NULL DEFAULT true,
  news boolean NOT NULL DEFAULT false,
  quiet_enabled boolean NOT NULL DEFAULT false,
  quiet_start smallint NOT NULL DEFAULT 1260 CHECK (quiet_start BETWEEN 0 AND 1439),
  quiet_end smallint NOT NULL DEFAULT 420 CHECK (quiet_end BETWEEN 0 AND 1439),
  timezone text NOT NULL DEFAULT 'America/Toronto',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.push_preferences TO authenticated;
GRANT ALL ON public.push_preferences TO service_role;
ALTER TABLE public.push_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros read their notification settings" ON public.push_preferences FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Pros create their notification settings" ON public.push_preferences FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Pros change their notification settings" ON public.push_preferences FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- ───────── Admin broadcasts and the outgoing queue (server only) ─────────
CREATE TABLE public.push_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  link text NOT NULL DEFAULT '/',
  image_url text,
  audience jsonb NOT NULL,
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('scheduled', 'sending', 'sent', 'cancelled')),
  scheduled_for timestamptz,
  sent_at timestamptz,
  target_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_broadcasts_created_idx ON public.push_broadcasts (created_at DESC);
CREATE INDEX push_broadcasts_due_idx ON public.push_broadcasts (scheduled_for) WHERE status = 'scheduled';
GRANT ALL ON public.push_broadcasts TO service_role;
ALTER TABLE public.push_broadcasts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.push_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  request_kind text,
  request_id uuid,
  subscription_id uuid,
  broadcast_id uuid REFERENCES public.push_broadcasts(id) ON DELETE CASCADE,
  category text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '/',
  image_url text,
  tag text,
  dedupe_key text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'skipped', 'no_device', 'failed')),
  skip_reason text,
  not_before timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  claimed_at timestamptz,
  devices_sent integer NOT NULL DEFAULT 0,
  devices_failed integer NOT NULL DEFAULT 0,
  delivered_at timestamptz,
  clicked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX push_queue_pending_idx ON public.push_queue (created_at) WHERE status IN ('pending', 'sending');
CREATE INDEX push_queue_broadcast_idx ON public.push_queue (broadcast_id);
GRANT ALL ON public.push_queue TO service_role;
ALTER TABLE public.push_queue ENABLE ROW LEVEL SECURITY;

CREATE VIEW public.push_broadcast_stats WITH (security_invoker = true) AS
  SELECT q.broadcast_id,
    count(*)::int AS queued,
    count(*) FILTER (WHERE q.status = 'sent')::int AS sent,
    count(*) FILTER (WHERE q.delivered_at IS NOT NULL)::int AS delivered,
    count(*) FILTER (WHERE q.clicked_at IS NOT NULL)::int AS clicked,
    count(*) FILTER (WHERE q.status IN ('failed', 'no_device'))::int AS failed,
    count(*) FILTER (WHERE q.status = 'skipped')::int AS skipped,
    count(*) FILTER (WHERE q.status IN ('pending', 'sending'))::int AS waiting
  FROM public.push_queue q WHERE q.broadcast_id IS NOT NULL GROUP BY q.broadcast_id;
REVOKE ALL ON public.push_broadcast_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.push_broadcast_stats TO service_role;

-- The server takes a batch of waiting notifications; two runs never take the same one.
CREATE FUNCTION public.claim_push_queue(p_limit integer DEFAULT 50) RETURNS SETOF public.push_queue
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.push_queue q SET status = 'sending', attempts = q.attempts + 1, claimed_at = now()
  WHERE q.id IN (
    SELECT id FROM public.push_queue
    WHERE (status = 'pending' AND (not_before IS NULL OR not_before <= now()))
       OR (status = 'sending' AND claimed_at < now() - interval '10 minutes' AND attempts < 3)
    ORDER BY created_at LIMIT GREATEST(1, LEAST(p_limit, 200)) FOR UPDATE SKIP LOCKED)
  RETURNING q.*;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_push_queue(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_queue(integer) TO service_role;

-- A new queue row wakes the sender. It carries no data and no key; a failure never blocks the event.
CREATE FUNCTION public.kick_push_dispatch() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM net.http_post(
      url := 'https://yxsnqhuilqdvqrmkjxzf.supabase.co/functions/v1/push-dispatch',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := '{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'push dispatch kick failed: %', SQLERRM;
  END;
  RETURN NULL;
END $$;
CREATE TRIGGER trg_kick_push_dispatch AFTER INSERT ON public.push_queue FOR EACH STATEMENT EXECUTE FUNCTION public.kick_push_dispatch();

-- ───────── Helpers ─────────
CREATE FUNCTION public.push_first_name(p_name text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(NULLIF(left(split_part(btrim(COALESCE(p_name, '')), ' ', 1), 40), ''), 'A customer');
$$;

CREATE FUNCTION public.push_business_name(p_user_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT left(COALESCE(NULLIF(btrim(p.company), ''), NULLIF(btrim(p.name), '')), 60) FROM public.profiles p WHERE p.id = p_user_id), 'Your pro');
$$;
REVOKE EXECUTE ON FUNCTION public.push_business_name(uuid) FROM PUBLIC, anon, authenticated;

-- Saves an alert to a pro's bell. The bell trigger below queues the phone notification.
CREATE FUNCTION public.push_notify_pro(p_user uuid, p_type text, p_title text, p_body text, p_link text, p_entity_type text, p_entity_id uuid, p_urgency text DEFAULT 'high')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_user IS NULL OR public.is_demo_account(p_user) THEN RETURN; END IF;
  -- One alert per event, even when two rows are saved for it.
  IF p_entity_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.business_notifications n
      WHERE n.user_id = p_user AND n.business_id IS NULL AND n.type = p_type AND n.entity_id = p_entity_id
        AND n.created_at > now() - interval '2 minutes') THEN RETURN; END IF;
  INSERT INTO public.business_notifications (user_id, type, title, body, urgency, entity_type, entity_id, link)
  VALUES (p_user, p_type, left(p_title, 120), left(p_body, 200), p_urgency, p_entity_type, p_entity_id, p_link);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_notify_pro failed: %', SQLERRM;
END $$;
REVOKE EXECUTE ON FUNCTION public.push_notify_pro(uuid, text, text, text, text, text, uuid, text) FROM PUBLIC, anon, authenticated;

-- Queues an update for the devices that asked to hear about one request.
CREATE FUNCTION public.push_notify_request(p_kind text, p_id uuid, p_title text, p_body text, p_link text, p_tag text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.push_subscriptions s WHERE s.request_kind = p_kind AND s.request_id = p_id) THEN RETURN; END IF;
  INSERT INTO public.push_queue (request_kind, request_id, category, title, body, link, tag, dedupe_key)
  VALUES (p_kind, p_id, 'request_update', left(p_title, 80), left(p_body, 160), p_link, p_tag,
    'req:' || p_kind || ':' || p_id || ':' || p_tag || ':' || to_char(now(), 'YYYYMMDDHH24'))
  ON CONFLICT (dedupe_key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_notify_request failed: %', SQLERRM;
END $$;
REVOKE EXECUTE ON FUNCTION public.push_notify_request(text, uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;

-- Every bell alert of a kind pros can switch on is queued for their phone, once.
CREATE FUNCTION public.enqueue_push_from_bell() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid; v_cat text;
BEGIN
  v_cat := CASE NEW.type
    WHEN 'new_lead' THEN 'new_lead' WHEN 'high_intent_lead' THEN 'new_lead' WHEN 'job_request' THEN 'new_lead'
    WHEN 'booking_pending' THEN 'new_booking' WHEN 'new_booking' THEN 'new_booking'
    WHEN 'booking_changed' THEN 'booking_change'
    WHEN 'new_review' THEN 'new_review'
    WHEN 'new_message' THEN 'new_message'
    ELSE NULL END;
  IF v_cat IS NULL THEN RETURN NEW; END IF;
  -- The owner of the business, never a user id a browser supplied next to it.
  IF NEW.business_id IS NOT NULL THEN
    SELECT b.owner_user_id INTO v_user FROM public.businesses b WHERE b.id = NEW.business_id;
  ELSE
    v_user := NEW.user_id;
  END IF;
  IF v_user IS NULL OR public.is_demo_account(v_user) THEN RETURN NEW; END IF;
  INSERT INTO public.push_queue (user_id, category, title, body, link, tag, dedupe_key)
  VALUES (v_user, v_cat, left(NEW.title, 80), left(COALESCE(NEW.body, ''), 160),
    COALESCE(NEW.link, CASE NEW.entity_type
      WHEN 'lead' THEN '/app/marketplace-hub?lead=' || NEW.entity_id
      WHEN 'booking' THEN '/app/marketplace-hub?booking=' || NEW.entity_id
      ELSE '/app' END),
    NEW.type || ':' || COALESCE(NEW.entity_id::text, NEW.id::text), 'bell:' || NEW.id)
  ON CONFLICT (dedupe_key) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'enqueue_push_from_bell failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_enqueue_push_from_bell AFTER INSERT ON public.business_notifications FOR EACH ROW EXECUTE FUNCTION public.enqueue_push_from_bell();

-- Marketplace alerts already in place: first name only.
CREATE OR REPLACE FUNCTION public.notify_new_business_lead() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  INSERT INTO business_notifications (business_id, type, title, body, urgency, entity_type, entity_id, action_label)
  VALUES (NEW.business_id, 'new_lead', 'New lead received',
    'You received a new lead from ' || public.push_first_name(NEW.full_name), 'high', 'lead', NEW.id, 'Reply Now');
  RETURN NEW;
END;
$function$;
CREATE OR REPLACE FUNCTION public.notify_pending_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.status = 'pending' THEN
    INSERT INTO business_notifications (business_id, type, title, body, urgency, entity_type, entity_id, action_label)
    VALUES (NEW.business_id, 'booking_pending', 'Booking needs confirmation',
      public.push_first_name(NEW.customer_name) || ' booked. Confirm the appointment.', 'high', 'booking', NEW.id, 'Confirm Booking');
  END IF;
  RETURN NEW;
END;
$function$;

-- ───────── Events ─────────
-- A customer sent the contact or quote form on a card.
CREATE FUNCTION public.push_on_contact_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_name text; v_what text; v_quote boolean;
BEGIN
  IF NEW.lead_id IS NULL OR NEW.activity_type NOT IN ('form_submitted', 'quote_requested') THEN RETURN NEW; END IF;
  -- A note the pro saved themselves is not a customer reaching out.
  IF auth.uid() IS NOT NULL AND auth.uid() = NEW.user_id THEN RETURN NEW; END IF;
  SELECT l.name INTO v_name FROM public.leads l WHERE l.id = NEW.lead_id;
  v_quote := NEW.activity_type = 'quote_requested';
  v_what := NULLIF(btrim(substring(COALESCE(NEW.description, '') from 'Project: ([^\n]+)')), '');
  PERFORM public.push_notify_pro(NEW.user_id, 'new_lead',
    CASE WHEN v_quote THEN 'New job request from ' ELSE 'New lead from ' END || public.push_first_name(v_name),
    COALESCE(left(v_what, 80), 'Tap to see the details.'),
    '/app/contacts/' || NEW.lead_id, 'lead', NEW.lead_id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_contact_activity failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_contact_activity AFTER INSERT ON public.contact_activities FOR EACH ROW EXECUTE FUNCTION public.push_on_contact_activity();

-- A marketplace job request was matched to a pro.
CREATE FUNCTION public.push_on_estimate_match() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_service text; v_city text;
BEGIN
  SELECT r.service_needed, r.city INTO v_service, v_city FROM public.estimate_requests r WHERE r.id = NEW.estimate_request_id;
  PERFORM public.push_notify_pro(NEW.user_id, 'job_request', 'New job request',
    concat_ws(' in ', COALESCE(NULLIF(left(btrim(v_service), 60), ''), 'A customer needs a pro'), NULLIF(left(btrim(v_city), 40), '')),
    '/app/job-requests', 'job_request', NEW.estimate_request_id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_estimate_match failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_estimate_match AFTER INSERT ON public.estimate_matches FOR EACH ROW EXECUTE FUNCTION public.push_on_estimate_match();

-- Bookings: a new one for the pro; a cancellation for the pro; a confirmation, cancellation or new time for the customer.
CREATE FUNCTION public.push_on_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_service text; v_when text; v_biz text; v_handle text; v_link text; v_title text; v_body text; v_tag text;
BEGIN
  SELECT s.name INTO v_service FROM public.booking_services s WHERE s.id = NEW.service_id;
  BEGIN
    v_when := to_char(NEW.start_datetime AT TIME ZONE COALESCE(NULLIF(NEW.timezone, ''), 'UTC'), 'Dy Mon FMDD, FMHH12:MI AM');
  EXCEPTION WHEN OTHERS THEN
    v_when := to_char(NEW.start_datetime AT TIME ZONE 'UTC', 'Dy Mon FMDD, FMHH12:MI AM');
  END;

  IF TG_OP = 'INSERT' THEN
    IF NEW.from_customer THEN
      PERFORM public.push_notify_pro(NEW.user_id, 'new_booking', 'New booking from ' || public.push_first_name(NEW.customer_name),
        concat_ws(', ', NULLIF(left(btrim(v_service), 60), ''), v_when), '/app/bookings', 'booking', NEW.id);
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status::text = 'cancelled' AND auth.uid() IS NOT NULL AND auth.uid() <> NEW.user_id THEN
      PERFORM public.push_notify_pro(NEW.user_id, 'booking_changed', public.push_first_name(NEW.customer_name) || ' cancelled a booking',
        concat_ws(', ', NULLIF(left(btrim(v_service), 60), ''), v_when), '/app/bookings', 'booking', NEW.id);
      RETURN NEW;
    END IF;
    IF NEW.status::text = 'confirmed' THEN
      v_title := 'Booking confirmed'; v_tag := 'booking-confirmed';
    ELSIF NEW.status::text = 'cancelled' THEN
      v_title := 'Booking cancelled'; v_tag := 'booking-cancelled';
    ELSE
      RETURN NEW;
    END IF;
  ELSIF NEW.start_datetime IS DISTINCT FROM OLD.start_datetime THEN
    v_title := 'Booking time changed'; v_tag := 'booking-moved';
  ELSE
    RETURN NEW;
  END IF;

  v_biz := public.push_business_name(NEW.user_id);
  SELECT p.handle INTO v_handle FROM public.profiles p WHERE p.id = NEW.user_id;
  v_link := '/' || COALESCE(v_handle, '');
  v_body := CASE v_tag
    WHEN 'booking-confirmed' THEN v_biz || ' confirmed your booking for ' || v_when || '.'
    WHEN 'booking-cancelled' THEN v_biz || ' cancelled your booking for ' || v_when || '.'
    ELSE v_biz || ' moved your booking to ' || v_when || '.' END;
  PERFORM public.push_notify_request('booking', NEW.id, v_title, v_body, v_link, v_tag || ':' || NEW.id);
  PERFORM public.push_notify_request('lead', NEW.lead_id, v_title, v_body, v_link, v_tag || ':' || NEW.id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_booking failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_booking AFTER INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.push_on_booking();

-- A customer left a review.
CREATE FUNCTION public.push_on_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.from_customer THEN
    PERFORM public.push_notify_pro(NEW.user_id, 'new_review',
      'New ' || NEW.rating || '-star review from ' || public.push_first_name(NEW.reviewer_name),
      'Tap to read it.', '/app/reviews', 'review', NEW.id, 'medium');
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_review failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_review AFTER INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.push_on_review();

-- A message in the customer portal: the pro hears about the customer's, the customer about the pro's.
CREATE FUNCTION public.push_on_portal_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_name text; v_handle text;
BEGIN
  IF NEW.sender = 'client' THEN
    SELECT l.name INTO v_name FROM public.leads l WHERE l.id = NEW.lead_id;
    PERFORM public.push_notify_pro(NEW.user_id, 'new_message', 'New message from ' || public.push_first_name(v_name),
      'Tap to read and reply.', '/app/contacts/' || NEW.lead_id, 'message', NEW.id);
  ELSE
    SELECT p.handle INTO v_handle FROM public.profiles p WHERE p.id = NEW.user_id;
    PERFORM public.push_notify_request('lead', NEW.lead_id, 'Your pro replied',
      public.push_business_name(NEW.user_id) || ' sent you a message.', '/' || COALESCE(v_handle, ''), 'reply:' || NEW.lead_id);
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_portal_message failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_portal_message AFTER INSERT ON public.client_portal_messages FOR EACH ROW EXECUTE FUNCTION public.push_on_portal_message();

-- A quote was sent to the customer.
CREATE FUNCTION public.push_on_estimate_sent() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_handle text; v_link text; v_body text;
BEGIN
  IF NEW.status::text <> 'sent' OR OLD.status::text = 'sent' THEN RETURN NEW; END IF;
  SELECT p.handle INTO v_handle FROM public.profiles p WHERE p.id = NEW.user_id;
  v_link := CASE WHEN NEW.share_token IS NOT NULL THEN '/estimate/' || NEW.share_token ELSE '/' || COALESCE(v_handle, '') END;
  v_body := public.push_business_name(NEW.user_id) || ' sent you a quote.';
  PERFORM public.push_notify_request('lead', NEW.lead_id, 'Your quote is ready', v_body, v_link, 'quote:' || NEW.id);
  PERFORM public.push_notify_request('booking', NEW.booking_id, 'Your quote is ready', v_body, v_link, 'quote:' || NEW.id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_estimate_sent failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_estimate_sent AFTER UPDATE OF status ON public.estimates FOR EACH ROW EXECUTE FUNCTION public.push_on_estimate_sent();

-- A pro answered a marketplace request.
CREATE FUNCTION public.push_on_job_response() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token text; v_service text;
BEGIN
  SELECT r.tracking_token, r.service_needed INTO v_token, v_service FROM public.estimate_requests r WHERE r.id = NEW.estimate_request_id;
  PERFORM public.push_notify_request('estimate_request', NEW.estimate_request_id, 'A pro replied to your request',
    public.push_business_name(NEW.user_id) || ' answered your request' || COALESCE(' for ' || NULLIF(left(btrim(v_service), 60), ''), '') || '.',
    '/request-status/' || COALESCE(v_token, ''), 'response:' || NEW.id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_job_response failed: %', SQLERRM;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_push_on_job_response AFTER INSERT ON public.job_request_responses FOR EACH ROW EXECUTE FUNCTION public.push_on_job_response();
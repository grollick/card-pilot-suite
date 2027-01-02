-- 1. Quote requests: saved by the server only.
DROP POLICY IF EXISTS "Public can insert quote requests" ON public.quote_requests;
REVOKE INSERT, UPDATE, DELETE ON public.quote_requests FROM anon;

-- 2. Photo-quote uploads that were never sent (no saved request for their folder).
CREATE OR REPLACE FUNCTION public.photo_quote_unsent_uploads(p_before timestamptz, p_limit integer DEFAULT 500)
RETURNS TABLE(name text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT o.name, o.created_at
  FROM storage.objects o
  WHERE o.bucket_id = 'quote-photos'
    AND o.created_at < p_before
    AND NOT EXISTS (SELECT 1 FROM public.quote_requests q WHERE q.id::text = split_part(o.name, '/', 2))
  ORDER BY o.created_at
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 500), 1), 1000);
$$;
REVOKE ALL ON FUNCTION public.photo_quote_unsent_uploads(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.photo_quote_unsent_uploads(timestamptz, integer) TO service_role;

-- 3. Review booster.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS review_settings jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.scheduled_followups
  ADD COLUMN IF NOT EXISTS booking_id uuid,
  ADD COLUMN IF NOT EXISTS job_id uuid,
  ADD COLUMN IF NOT EXISTS reminder_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS review_clicks jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS scheduled_followups_review_due_idx
  ON public.scheduled_followups (status, send_at) WHERE trigger_type = 'review_request';
CREATE INDEX IF NOT EXISTS scheduled_followups_review_owner_idx
  ON public.scheduled_followups (user_id, sent_at) WHERE trigger_type = 'review_request';
CREATE UNIQUE INDEX IF NOT EXISTS scheduled_followups_review_booking_key
  ON public.scheduled_followups (booking_id) WHERE trigger_type = 'review_request' AND booking_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS scheduled_followups_review_job_key
  ON public.scheduled_followups (job_id) WHERE trigger_type = 'review_request' AND job_id IS NOT NULL;

-- Queues the ask when a booking or job becomes completed. Every customer of the pro is treated the same:
-- nothing about how the job went is read here. The 90-day rule, unsubscribes and the plan are checked again
-- by the server when the message is due.
CREATE OR REPLACE FUNCTION public.queue_review_request()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email text; v_name text; v_lead uuid; v_settings jsonb; v_delay integer;
BEGIN
  IF NEW.status::text <> 'completed' OR OLD.status::text = 'completed' THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'bookings' THEN
    v_email := NEW.customer_email; v_name := NEW.customer_name; v_lead := NEW.lead_id;
  ELSE
    v_lead := NEW.lead_id;
    SELECT l.email, l.name INTO v_email, v_name FROM public.leads l WHERE l.id = NEW.lead_id AND l.user_id = NEW.user_id;
  END IF;
  v_email := lower(btrim(COALESCE(v_email, '')));
  IF v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RETURN NEW; END IF;

  SELECT p.review_settings INTO v_settings FROM public.profiles p
   WHERE p.id = NEW.user_id AND NOT COALESCE(p.is_demo, false) AND NOT COALESCE(p.is_suspended, false);
  IF NOT FOUND OR COALESCE(v_settings->>'enabled', 'true') = 'false' THEN RETURN NEW; END IF;
  IF public.account_is_free_tier(NEW.user_id) THEN RETURN NEW; END IF;

  -- One ask waiting per customer at a time.
  IF EXISTS (SELECT 1 FROM public.scheduled_followups f
              WHERE f.user_id = NEW.user_id AND f.trigger_type = 'review_request'
                AND f.status = 'pending' AND lower(f.recipient_email) = v_email) THEN RETURN NEW; END IF;

  v_delay := CASE WHEN (v_settings->>'delayHours') ~ '^(0|2|24|48)$' THEN (v_settings->>'delayHours')::integer ELSE 2 END;
  INSERT INTO public.scheduled_followups (user_id, lead_id, trigger_type, recipient_name, recipient_email, send_at, status, step_number, booking_id, job_id)
  VALUES (NEW.user_id, v_lead, 'review_request', left(btrim(COALESCE(v_name, '')), 200), v_email,
          now() + make_interval(hours => v_delay), 'pending', 1,
          CASE WHEN TG_TABLE_NAME = 'bookings' THEN NEW.id END,
          CASE WHEN TG_TABLE_NAME = 'jobs' THEN NEW.id END)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- A review request must never stop a booking or job from being saved.
  RAISE WARNING 'queue_review_request failed: %', SQLERRM;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_review_request() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_queue_review_request ON public.bookings;
CREATE TRIGGER trg_queue_review_request AFTER UPDATE OF status ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.queue_review_request();
DROP TRIGGER IF EXISTS trg_queue_review_request ON public.jobs;
CREATE TRIGGER trg_queue_review_request AFTER UPDATE OF status ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.queue_review_request();

-- The pro's own counts for this month. Runs as the signed-in pro, so it only ever counts their rows.
CREATE OR REPLACE FUNCTION public.my_review_booster_stats()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'sent', (SELECT count(*) FROM public.scheduled_followups f WHERE f.user_id = auth.uid() AND f.trigger_type = 'review_request' AND f.status = 'sent' AND f.sent_at >= date_trunc('month', now())),
    'opened', (SELECT count(*) FROM public.scheduled_followups f WHERE f.user_id = auth.uid() AND f.trigger_type = 'review_request' AND f.status = 'sent' AND f.sent_at >= date_trunc('month', now()) AND f.opened_at IS NOT NULL),
    'google', (SELECT count(*) FROM public.scheduled_followups f WHERE f.user_id = auth.uid() AND f.trigger_type = 'review_request' AND f.status = 'sent' AND f.sent_at >= date_trunc('month', now()) AND f.review_clicks ? 'google'),
    'card_reviews', (SELECT count(*) FROM public.reviews r WHERE r.user_id = auth.uid() AND r.from_customer AND r.created_at >= date_trunc('month', now()))
  );
$$;
REVOKE ALL ON FUNCTION public.my_review_booster_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_review_booster_stats() TO authenticated;
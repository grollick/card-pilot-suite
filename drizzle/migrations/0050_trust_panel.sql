CREATE TABLE public.trust_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('licence', 'insurance')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'checked', 'needs_changes')),
  reference_number text,
  issuer text NOT NULL,
  region text,
  policy_type text,
  expires_on date,
  document_path text NOT NULL,
  show_last3 boolean NOT NULL DEFAULT false,
  review_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reminded_30_on date,
  reminded_7_on date,
  expired_notified_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind),
  CONSTRAINT trust_items_insurance_needs_expiry CHECK (kind <> 'insurance' OR expires_on IS NOT NULL)
);
CREATE INDEX trust_items_queue_idx ON public.trust_items (status, submitted_at);
GRANT SELECT ON public.trust_items TO authenticated;
GRANT ALL ON public.trust_items TO service_role;
ALTER TABLE public.trust_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros read their own trust items, admins read all" ON public.trust_items
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'founder'::public.app_role)));

CREATE TABLE public.trust_review_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  action text NOT NULL CHECK (action IN ('submitted', 'approved', 'sent_back', 'removed')),
  reason text,
  actor_id uuid NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trust_review_log_created_idx ON public.trust_review_log (created_at DESC, id);
CREATE INDEX trust_review_log_user_idx ON public.trust_review_log (user_id);
GRANT SELECT ON public.trust_review_log TO authenticated;
GRANT ALL ON public.trust_review_log TO service_role;
ALTER TABLE public.trust_review_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read the trust review log" ON public.trust_review_log
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'founder'::public.app_role)));

-- The date an expiry is judged against: the business's own day, not UTC.
CREATE OR REPLACE FUNCTION public.trust_today() RETURNS date
LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT (now() AT TIME ZONE 'America/Toronto')::date;
$$;

-- True when the signed-in account's plan includes the Trust panel. Used by the document upload rule.
CREATE OR REPLACE FUNCTION public.my_plan_has_trust() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL
     AND NOT public.account_is_free_tier(auth.uid())
     AND NOT public.is_account_suspended(auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.my_plan_has_trust() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_plan_has_trust() TO authenticated, service_role;

-- What a card's Trust panel may show today. Only true things, only for a paid, active account.
CREATE OR REPLACE FUNCTION public.get_card_trust(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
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
      WHERE b.user_id = p_user_id AND b.from_customer AND b.status IN ('confirmed', 'completed'))
  )) END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_card_trust(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_card_trust(uuid) TO anon, authenticated, service_role;

-- An admin's decision: saved, logged with who made it, and the pro is told. Server use only.
CREATE OR REPLACE FUNCTION public.trust_decide(p_item uuid, p_admin uuid, p_approve boolean, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t public.trust_items; v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), ''); v_word text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p_admin AND ur.role IN ('admin', 'founder'))
     OR public.is_account_suspended(p_admin) THEN
    RAISE EXCEPTION 'not allowed' USING errcode = '42501';
  END IF;
  SELECT * INTO t FROM public.trust_items WHERE id = p_item FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF t.status <> 'waiting' THEN RAISE EXCEPTION 'not_waiting'; END IF;
  IF NOT p_approve AND v_reason IS NULL THEN RAISE EXCEPTION 'reason_required'; END IF;
  UPDATE public.trust_items SET status = CASE WHEN p_approve THEN 'checked' ELSE 'needs_changes' END,
    review_reason = CASE WHEN p_approve THEN NULL ELSE left(v_reason, 300) END,
    reviewed_by = p_admin, reviewed_at = now(), updated_at = now(),
    reminded_30_on = NULL, reminded_7_on = NULL, expired_notified_on = NULL
  WHERE id = p_item;
  INSERT INTO public.trust_review_log (item_id, user_id, kind, action, reason, actor_id, details)
  VALUES (t.id, t.user_id, t.kind, CASE WHEN p_approve THEN 'approved' ELSE 'sent_back' END,
    CASE WHEN p_approve THEN NULL ELSE left(v_reason, 300) END, p_admin,
    jsonb_build_object('issuer', t.issuer, 'region', t.region, 'policy_type', t.policy_type, 'expires_on', t.expires_on));
  v_word := CASE t.kind WHEN 'licence' THEN 'licence' ELSE 'insurance' END;
  IF p_approve THEN
    PERFORM public.push_notify_pro(t.user_id, 'trust_checked', 'Your ' || v_word || ' is checked',
      'It now shows on your card.', '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
  ELSE
    PERFORM public.push_notify_pro(t.user_id, 'trust_needs_changes', 'Your ' || v_word || ' needs a change',
      left(v_reason, 180), '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
  END IF;
  RETURN jsonb_build_object('id', t.id, 'status', CASE WHEN p_approve THEN 'checked' ELSE 'needs_changes' END);
END $$;
REVOKE EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text) TO service_role;

-- Reminders 30 and 7 days before a checked item expires, and a note the day it does. Each is sent once.
CREATE OR REPLACE FUNCTION public.send_trust_expiry_reminders() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE t record; v_days integer; v_word text; v_sent integer := 0; v_today date := public.trust_today();
BEGIN
  FOR t IN SELECT * FROM public.trust_items
      WHERE status = 'checked' AND expires_on IS NOT NULL AND expires_on <= v_today + 30
        AND expired_notified_on IS NULL
        AND NOT public.account_is_free_tier(user_id)
      FOR UPDATE SKIP LOCKED LOOP
    v_days := t.expires_on - v_today;
    v_word := CASE t.kind WHEN 'licence' THEN 'licence' ELSE 'insurance' END;
    IF v_days <= 0 THEN
      UPDATE public.trust_items SET expired_notified_on = v_today WHERE id = t.id;
      PERFORM public.push_notify_pro(t.user_id, 'trust_expired', 'Your ' || v_word || ' has expired',
        'It no longer shows on your card. Add the new one in Settings.', '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
      v_sent := v_sent + 1;
    ELSIF v_days <= 7 AND t.reminded_7_on IS NULL THEN
      UPDATE public.trust_items SET reminded_7_on = v_today, reminded_30_on = COALESCE(reminded_30_on, v_today) WHERE id = t.id;
      PERFORM public.push_notify_pro(t.user_id, 'trust_expiring_7', 'Your ' || v_word || ' expires in ' || v_days || CASE WHEN v_days = 1 THEN ' day' ELSE ' days' END,
        'Add the new one in Settings so it stays on your card.', '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
      v_sent := v_sent + 1;
    ELSIF v_days > 7 AND t.reminded_30_on IS NULL THEN
      UPDATE public.trust_items SET reminded_30_on = v_today WHERE id = t.id;
      PERFORM public.push_notify_pro(t.user_id, 'trust_expiring_30', 'Your ' || v_word || ' expires in ' || v_days || ' days',
        'Add the new one in Settings so it stays on your card.', '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
      v_sent := v_sent + 1;
    END IF;
  END LOOP;
  RETURN v_sent;
END $$;
REVOKE EXECUTE ON FUNCTION public.send_trust_expiry_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_trust_expiry_reminders() TO service_role;

-- Trust alerts reach the phone as account notices.
CREATE OR REPLACE FUNCTION public.enqueue_push_from_bell()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_user uuid; v_cat text;
BEGIN
  v_cat := CASE NEW.type
    WHEN 'new_lead' THEN 'new_lead' WHEN 'high_intent_lead' THEN 'new_lead' WHEN 'job_request' THEN 'new_lead'
    WHEN 'booking_pending' THEN 'new_booking' WHEN 'new_booking' THEN 'new_booking'
    WHEN 'booking_changed' THEN 'booking_change'
    WHEN 'new_review' THEN 'new_review'
    WHEN 'new_message' THEN 'new_message'
    WHEN 'trust_checked' THEN 'account' WHEN 'trust_needs_changes' THEN 'account'
    WHEN 'trust_expiring_30' THEN 'account' WHEN 'trust_expiring_7' THEN 'account' WHEN 'trust_expired' THEN 'account'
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
END $function$;

-- Private documents: a paid pro's own folder, and admins. Nothing is public.
CREATE POLICY "Trust documents: owner and admins read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'trust-documents' AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'founder'::public.app_role))));
CREATE POLICY "Trust documents: paid pros upload to their own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'trust-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp', 'pdf')
    AND (SELECT public.my_plan_has_trust()));
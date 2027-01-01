-- 1. A booking can only point at a service of the same account, on update as well as on insert.
CREATE OR REPLACE FUNCTION public.guard_booking_service() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.service_id IS NOT NULL
     AND (NEW.service_id IS DISTINCT FROM OLD.service_id OR NEW.user_id IS DISTINCT FROM OLD.user_id)
     AND NOT EXISTS (SELECT 1 FROM public.booking_services s WHERE s.id = NEW.service_id AND s.user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That service belongs to another account' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_booking_service() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_a_guard_booking_service ON public.bookings;
CREATE TRIGGER trg_a_guard_booking_service BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking_service();

-- 2. The date of an app review is the server's, never the browser's.
CREATE OR REPLACE FUNCTION public.guard_app_review_date() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now();
    ELSE
      NEW.created_at := OLD.created_at;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_app_review_date ON public.app_reviews;
CREATE TRIGGER trg_guard_app_review_date BEFORE INSERT OR UPDATE ON public.app_reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_app_review_date();

-- 3. The creator only sees a brand-new organization (no members yet) and never while suspended.
DROP POLICY IF EXISTS "Members can view their orgs" ON public.organizations;
CREATE POLICY "Members can view their orgs" ON public.organizations FOR SELECT TO authenticated
USING (
  public.is_org_member((SELECT auth.uid()), id)
  OR ((SELECT auth.uid()) = created_by
      AND NOT public.org_has_members(id)
      AND NOT public.is_account_suspended((SELECT auth.uid())))
);

-- 4. Page-test results are for admins. Visitors read only the wording of a running test.
REVOKE SELECT ON public.ab_test_variants FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, test_id, variant_key, headline, subheadline, cta_text, hero_visual_url, weight, created_at)
  ON public.ab_test_variants TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_ab_variant_stats(p_test_id uuid)
RETURNS SETOF public.ab_test_variants
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT v.* FROM public.ab_test_variants v
  WHERE v.test_id = p_test_id
    AND public.has_role(auth.uid(), 'admin')
    AND NOT public.is_account_suspended(auth.uid())
  ORDER BY v.created_at;
$$;
REVOKE ALL ON FUNCTION public.get_ab_variant_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ab_variant_stats(uuid) TO authenticated, service_role;

-- 5. A customer account sees a pro's services only while the pro's card is live.
DROP POLICY IF EXISTS "Clients can view linked business services" ON public.booking_services;
CREATE POLICY "Clients can view linked business services" ON public.booking_services FOR SELECT TO authenticated
USING (
  active = true
  AND public.account_has_public_card(user_id)
  AND NOT public.is_account_suspended(user_id)
  AND user_id IN (
    SELECT l.user_id FROM public.leads l
    WHERE l.email = (SELECT public.client_confirmed_email()))
);

-- 6. Only the database can wake the notification sender. Each queued notification gets a private
--    one-time ticket; the wake-up call carries one, and the sender accepts nothing without it.
ALTER TABLE public.push_queue ADD COLUMN IF NOT EXISTS dispatch_ticket uuid DEFAULT gen_random_uuid();
CREATE INDEX IF NOT EXISTS push_queue_dispatch_ticket_idx ON public.push_queue (dispatch_ticket) WHERE dispatch_ticket IS NOT NULL;
UPDATE public.push_queue SET dispatch_ticket = NULL WHERE dispatch_ticket IS NOT NULL;

CREATE OR REPLACE FUNCTION public.kick_push_dispatch() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_ticket uuid;
BEGIN
  BEGIN
    SELECT n.dispatch_ticket INTO v_ticket FROM new_rows n WHERE n.dispatch_ticket IS NOT NULL LIMIT 1;
    IF v_ticket IS NULL THEN
      RETURN NULL;
    END IF;
    PERFORM net.http_post(
      url := 'https://yxsnqhuilqdvqrmkjxzf.supabase.co/functions/v1/push-dispatch',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-dispatch-ticket', v_ticket::text),
      body := '{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'push dispatch kick failed: %', SQLERRM;
  END;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS trg_kick_push_dispatch ON public.push_queue;
CREATE TRIGGER trg_kick_push_dispatch AFTER INSERT ON public.push_queue
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.kick_push_dispatch();

-- 7. "Jobs booked" never counts a booking made with the pro's own email or phone.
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
        AND (b.customer_email IS NULL OR p.email IS NULL OR lower(b.customer_email) <> lower(p.email))
        AND (b.customer_phone IS NULL OR p.phone IS NULL OR b.customer_phone <> p.phone))
  )) END;
$function$;
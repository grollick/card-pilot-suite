-- 1. Role checks: only about yourself, and never for a suspended account
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND (COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR _user_id = auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.is_suspended)
$function$;

CREATE OR REPLACE FUNCTION public.has_org_role(_user_id uuid, _org_id uuid, _role org_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id = _user_id AND org_id = _org_id AND role = _role)
    AND (COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR _user_id = auth.uid())
$function$;

-- 2. Backend-only maintenance routines
REVOKE EXECUTE ON FUNCTION public.expire_beta_access() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_sms_delivery_status(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.process_sms_webhook(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_marketplace_scores(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_beta_access() TO service_role;
GRANT EXECUTE ON FUNCTION public.update_sms_delivery_status(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.process_sms_webhook(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refresh_marketplace_scores(uuid) TO service_role;

-- 3. Marketplace scores refresh themselves when a review changes
CREATE OR REPLACE FUNCTION public.refresh_scores_after_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.refresh_marketplace_scores(COALESCE(NEW.business_id, OLD.business_id));
  RETURN NULL;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.refresh_scores_after_review() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_refresh_scores_after_review ON public.business_reviews;
CREATE TRIGGER trg_refresh_scores_after_review
  AFTER INSERT OR UPDATE OR DELETE ON public.business_reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_scores_after_review();

-- Nothing in the app creates marketplace business bookings from outside
DROP POLICY IF EXISTS "Anyone can create bookings" ON public.business_bookings;

-- 4. Outside bookings can only start as pending or requested
DROP POLICY IF EXISTS "Public can create bookings" ON public.bookings;
CREATE POLICY "Public can create bookings" ON public.bookings
  FOR INSERT TO public
  WITH CHECK (user_id IS NOT NULL AND customer_name IS NOT NULL AND status IN ('pending'::booking_status, 'requested'::booking_status));

-- 5. Public profile list: listed profiles only, never suspended
CREATE OR REPLACE FUNCTION public.get_public_profiles(p_handle text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, name text, handle text, company text, avatar_url text, bio text, city text, service_area text, available_for_work boolean, marketplace_enabled boolean, avg_response_minutes numeric, verification_level text, featured boolean, featured_until timestamp with time zone, profession_id uuid, primary_cta text, style_pack text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.name, p.handle, p.company, p.avatar_url, p.bio,
         p.city, p.service_area, p.available_for_work, p.marketplace_enabled,
         p.avg_response_minutes, p.verification_level::text, p.featured,
         p.featured_until, p.profession_id, p.primary_cta, p.style_pack
  FROM profiles p
  WHERE p.handle IS NOT NULL
    AND NOT COALESCE(p.is_suspended, false)
    AND (p_handle IS NULL OR p.handle = lower(trim(p_handle)))
    AND (
      COALESCE(p.marketplace_enabled, false)
      OR (p_handle IS NOT NULL AND EXISTS (
        SELECT 1 FROM cards c WHERE c.user_id = p.id AND c.status = 'published'::card_status))
    );
$function$;

-- 6. Free services: switching one back on counts too
CREATE OR REPLACE FUNCTION public.check_service_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_limit int := 3;
  v_before int;
  v_now int;
BEGIN
  -- Only the signed-in owner changing their own list is limited.
  IF auth.uid() IS NULL OR auth.uid() <> NEW.user_id THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Only switching a service back on is checked.
    IF NOT (NEW.active IS TRUE AND OLD.active IS DISTINCT FROM TRUE) THEN
      RETURN NEW;
    END IF;
    IF NOT public.account_is_free_tier(NEW.user_id) THEN
      RETURN NEW;
    END IF;
    IF (SELECT COUNT(*) FROM booking_services
         WHERE user_id = NEW.user_id AND active = true AND id <> NEW.id) >= v_limit THEN
      RAISE EXCEPTION 'Free includes 3 services. Upgrade to add more.'
        USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END IF;

  IF NOT public.account_is_free_tier(NEW.user_id) THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) FILTER (WHERE created_at < transaction_timestamp()), COUNT(*)
    INTO v_before, v_now
  FROM booking_services WHERE user_id = NEW.user_id AND active = true;

  -- Already at the limit before this save: refuse with a plain message.
  IF v_before >= v_limit THEN
    RAISE EXCEPTION 'Free includes 3 services. Upgrade to add more.'
      USING ERRCODE = 'P0001';
  END IF;

  -- A list saved in one go (card setup): keep the first 3 and leave out the rest.
  IF v_now >= v_limit THEN
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_check_service_limit ON public.booking_services;
CREATE TRIGGER trg_check_service_limit
  BEFORE INSERT OR UPDATE ON public.booking_services
  FOR EACH ROW EXECUTE FUNCTION public.check_service_limit();

-- 7. Neighborhood boosts: the backend sets dates, status and counts
CREATE OR REPLACE FUNCTION public.guard_neighborhood_boost()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_plan text;
BEGIN
  -- Backend jobs and view/lead counters are not the owner editing by hand.
  IF auth.uid() IS NULL OR pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.duration_days IS NULL OR NEW.duration_days NOT IN (3, 7, 14, 30)
       OR NEW.radius_km IS NULL OR NEW.radius_km NOT IN (5, 10, 25, 50) THEN
      RAISE EXCEPTION 'That boost option is not available.' USING ERRCODE = 'P0001';
    END IF;

    SELECT COALESCE(
      (SELECT ba.granted_plan FROM beta_access ba
        WHERE ba.user_id = NEW.user_id AND ba.is_active AND ba.expiry_date > now() AND ba.start_date <= now()
        ORDER BY ba.expiry_date DESC LIMIT 1),
      (SELECT p.plan FROM profiles p WHERE p.id = NEW.user_id),
      'free') INTO v_plan;

    IF v_plan NOT IN ('pro', 'pro_plus', 'agency') AND EXISTS (
      SELECT 1 FROM neighborhood_boosts b
       WHERE b.user_id = NEW.user_id AND b.status = 'active' AND b.expires_at > now()) THEN
      RAISE EXCEPTION 'You already have a boost running.' USING ERRCODE = 'P0001';
    END IF;

    NEW.status := 'active';
    NEW.started_at := now();
    NEW.expires_at := now() + make_interval(days => NEW.duration_days);
    NEW.views_count := 0;
    NEW.leads_count := 0;
    NEW.bookings_count := 0;
    RETURN NEW;
  END IF;

  -- UPDATE by a signed-in user: someone else's row is only reached through the counters.
  IF auth.uid() <> OLD.user_id THEN
    RETURN NEW;
  END IF;

  -- The owner can cancel a boost and nothing else.
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'cancelled' THEN
    OLD.status := 'cancelled';
  END IF;
  OLD.updated_at := now();
  RETURN OLD;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.guard_neighborhood_boost() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_neighborhood_boost ON public.neighborhood_boosts;
CREATE TRIGGER trg_guard_neighborhood_boost
  BEFORE INSERT OR UPDATE ON public.neighborhood_boosts
  FOR EACH ROW EXECUTE FUNCTION public.guard_neighborhood_boost();

-- 8. Estimates: only the customer's link records who approved
CREATE OR REPLACE FUNCTION public.protect_estimate_customer_response()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.response_name := NULL;
    NEW.response_note := NULL;
  ELSE
    NEW.response_name := OLD.response_name;
    NEW.response_note := OLD.response_note;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.protect_estimate_customer_response() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_estimate_customer_response ON public.estimates;
CREATE TRIGGER trg_protect_estimate_customer_response
  BEFORE INSERT OR UPDATE ON public.estimates
  FOR EACH ROW EXECUTE FUNCTION public.protect_estimate_customer_response();
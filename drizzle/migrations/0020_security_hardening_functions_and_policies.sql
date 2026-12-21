-- 1. capture_lead: never overwrite an existing contact's identity fields from a public submission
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
    UPDATE leads SET last_activity_at = now(), updated_at = now()
    WHERE id = v_lead_id;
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
      p_meta_json
    )
    RETURNING id INTO v_lead_id;
  END IF;

  IF v_lead_id IS NOT NULL THEN
    INSERT INTO contact_activities (user_id, lead_id, activity_type, title, description, occurred_at)
    VALUES (p_owner_id, v_lead_id, p_activity_type, p_activity_title, v_description, now());
  END IF;

  IF p_handle IS NOT NULL AND p_handle <> '' THEN
    INSERT INTO analytics_events (user_id, handle, event_type, lead_id, meta_json)
    VALUES (p_owner_id, p_handle, 'form_submit', v_lead_id,
      jsonb_build_object('type', p_source, 'lead_id', v_lead_id, 'duplicate', v_is_existing) || p_meta_json);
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

-- 2. Backend-only functions
REVOKE ALL ON FUNCTION public.capture_lead(uuid, text, text, text, text, text, text, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.capture_lead(uuid, text, text, text, text, text, text, text, jsonb, text) TO service_role;

REVOKE ALL ON FUNCTION public.check_and_increment_ai_usage(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_ai_usage(uuid, integer) TO service_role;

REVOKE ALL ON FUNCTION public.check_referral_activation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_referral_activation(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.recalculate_verification_level(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recalculate_verification_level(uuid) TO authenticated, service_role;

-- 3. A/B counters: active tests only
CREATE OR REPLACE FUNCTION public.increment_ab_variant_counter(p_variant_id uuid, p_counter text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ab_test_variants v JOIN ab_tests t ON t.id = v.test_id
    WHERE v.id = p_variant_id AND t.status = 'active'
  ) THEN
    RETURN;
  END IF;
  IF p_counter = 'views' THEN
    UPDATE ab_test_variants SET views = views + 1 WHERE id = p_variant_id;
  ELSIF p_counter = 'clicks' THEN
    UPDATE ab_test_variants SET clicks = clicks + 1 WHERE id = p_variant_id;
  ELSIF p_counter = 'signups' THEN
    UPDATE ab_test_variants SET signups = signups + 1 WHERE id = p_variant_id;
  END IF;
END;
$function$;

-- 4. Working hours and busy times: published providers only (or the provider themselves)
CREATE OR REPLACE FUNCTION public.get_availability_by_user(p_user_id uuid)
 RETURNS TABLE(day_of_week integer, start_time time without time zone, end_time time without time zone, buffer_min integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.day_of_week::integer, a.start_time::time, a.end_time::time, a.buffer_min::integer
  FROM availability_rules a
  WHERE a.user_id = p_user_id
    AND (p_user_id = (select auth.uid())
      OR EXISTS (SELECT 1 FROM cards c WHERE c.user_id = p_user_id AND c.status = 'published'))
  ORDER BY a.day_of_week;
$function$;

CREATE OR REPLACE FUNCTION public.get_busy_times_by_user(p_user_id uuid)
 RETURNS TABLE(start_datetime timestamp with time zone, end_datetime timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT b.start_datetime, b.end_datetime
  FROM public.bookings b
  WHERE b.user_id = p_user_id
    AND (p_user_id = (select auth.uid())
      OR EXISTS (SELECT 1 FROM public.cards c WHERE c.user_id = p_user_id AND c.status = 'published'))
    AND b.status::text IN ('requested','pending','confirmed')
    AND b.end_datetime >= now()
    AND b.start_datetime <= now() + interval '90 days'
$function$;

-- 5. Client portal profile email must match the signed-in email
DROP POLICY IF EXISTS "Clients manage own profile" ON public.client_profiles;
CREATE POLICY "Clients can view own profile" ON public.client_profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Clients can create own profile" ON public.client_profiles
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id AND lower(email) = lower((select auth.jwt() ->> 'email')));
CREATE POLICY "Clients can update own profile" ON public.client_profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id AND lower(email) = lower((select auth.jwt() ->> 'email')));
CREATE POLICY "Clients can delete own profile" ON public.client_profiles
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- 6. Organizations: creator access only until the first member exists
CREATE OR REPLACE FUNCTION public.org_has_members(_org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.organization_members WHERE org_id = _org_id)
$function$;
REVOKE ALL ON FUNCTION public.org_has_members(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.org_has_members(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Members can view their orgs" ON public.organizations;
CREATE POLICY "Members can view their orgs" ON public.organizations
  FOR SELECT TO authenticated
  USING (public.is_org_member((select auth.uid()), id)
    OR ((select auth.uid()) = created_by AND NOT public.org_has_members(id)));
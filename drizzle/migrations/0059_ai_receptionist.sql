CREATE OR REPLACE FUNCTION public.plan_tier_of(p_plan text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE p_plan
    WHEN 'growth' THEN 'pro'
    WHEN 'pro' THEN 'ultra' WHEN 'pro_plus' THEN 'ultra' WHEN 'business' THEN 'ultra'
    WHEN 'agency' THEN 'agency'
    ELSE 'free' END;
$$;

ALTER TABLE public.ai_plan_limits
  ADD COLUMN IF NOT EXISTS plan_tier text,
  ADD COLUMN IF NOT EXISTS receptionist_conversations integer NOT NULL DEFAULT 0;
ALTER TABLE public.ai_plan_limits
  ADD CONSTRAINT ai_plan_limits_plan_tier_key UNIQUE (plan_tier),
  ADD CONSTRAINT ai_plan_limits_plan_tier_check CHECK (plan_tier IS NULL OR plan_tier IN ('free','pro','ultra','agency')),
  ADD CONSTRAINT ai_plan_limits_receptionist_check CHECK (receptionist_conversations >= 0);
COMMENT ON COLUMN public.ai_plan_limits.plan_tier IS 'Account plan this row applies to: free, pro, ultra or agency.';
COMMENT ON COLUMN public.ai_plan_limits.receptionist_conversations IS 'AI receptionist conversations included per month on this plan. 0 = not available.';

-- The older plan list has no Agency entry; add one, switched off, so the allowance has a home.
INSERT INTO public.subscription_plans (name, monthly_price, is_active)
SELECT 'agency', 279, false WHERE NOT EXISTS (SELECT 1 FROM public.subscription_plans WHERE name = 'agency');

UPDATE public.ai_plan_limits l SET plan_tier = 'free', receptionist_conversations = 0
  FROM public.subscription_plans sp WHERE sp.id = l.plan_id AND sp.name = 'free';
UPDATE public.ai_plan_limits l SET plan_tier = 'pro', receptionist_conversations = 100
  FROM public.subscription_plans sp WHERE sp.id = l.plan_id AND sp.name = 'pro';
UPDATE public.ai_plan_limits l SET plan_tier = 'ultra', receptionist_conversations = 500
  FROM public.subscription_plans sp WHERE sp.id = l.plan_id AND sp.name = 'growth';
INSERT INTO public.ai_plan_limits (plan_id, monthly_ai_generations, follow_up_enabled, profile_rewrite_enabled, advanced_growth_enabled, plan_tier, receptionist_conversations)
SELECT sp.id, 500, true, true, true, 'agency', 2000 FROM public.subscription_plans sp
 WHERE sp.name = 'agency' AND NOT EXISTS (SELECT 1 FROM public.ai_plan_limits l WHERE l.plan_tier = 'agency');

CREATE TABLE public.receptionist_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  transcript jsonb NOT NULL DEFAULT '[]'::jsonb,
  visitor_messages integer NOT NULL DEFAULT 0,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.receptionist_chats TO authenticated;
GRANT ALL ON public.receptionist_chats TO service_role;
ALTER TABLE public.receptionist_chats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros read their own assistant chats" ON public.receptionist_chats
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (lead_id IS NOT NULL OR created_at > now() - interval '30 days'));
CREATE INDEX receptionist_chats_user_created_idx ON public.receptionist_chats (user_id, created_at DESC);
CREATE INDEX receptionist_chats_card_idx ON public.receptionist_chats (card_id);
CREATE INDEX receptionist_chats_lead_idx ON public.receptionist_chats (lead_id) WHERE lead_id IS NOT NULL;
CREATE INDEX receptionist_chats_unkept_idx ON public.receptionist_chats (created_at) WHERE lead_id IS NULL;
CREATE INDEX IF NOT EXISTS ai_usage_events_user_feature_idx ON public.ai_usage_events (user_id, feature_key, created_at DESC);

-- The month's allowance for an account, from its plan (beta access included).
CREATE OR REPLACE FUNCTION public.receptionist_cap(p_user_id uuid)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_plan text; v_cap integer;
BEGIN
  IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR auth.uid() <> p_user_id) THEN
    RAISE EXCEPTION 'not allowed' USING errcode = '42501';
  END IF;
  v_plan := COALESCE(
    (SELECT ba.granted_plan FROM public.beta_access ba
      WHERE ba.user_id = p_user_id AND ba.is_active AND ba.expiry_date > now() AND ba.start_date <= now()
      ORDER BY ba.expiry_date DESC LIMIT 1),
    (SELECT p.plan FROM public.profiles p WHERE p.id = p_user_id));
  SELECT l.receptionist_conversations INTO v_cap FROM public.ai_plan_limits l
   WHERE l.plan_tier = public.plan_tier_of(v_plan);
  RETURN COALESCE(v_cap, 0);
END $$;
REVOKE EXECUTE ON FUNCTION public.receptionist_cap(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.receptionist_cap(uuid) TO authenticated, service_role;

-- This month's numbers for the pro's dashboard and for the cap.
CREATE OR REPLACE FUNCTION public.receptionist_month_usage(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_from timestamptz := date_trunc('month', now());
BEGIN
  IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR auth.uid() <> p_user_id) THEN
    RAISE EXCEPTION 'not allowed' USING errcode = '42501';
  END IF;
  RETURN jsonb_build_object(
    'cap', public.receptionist_cap(p_user_id),
    'conversations', (SELECT count(*) FROM public.ai_usage_events e
       WHERE e.user_id = p_user_id AND e.feature_key = 'receptionist_conversation' AND e.created_at >= v_from),
    'leads', (SELECT count(*) FROM public.leads l
       WHERE l.user_id = p_user_id AND l.source = 'ai_assistant'::lead_source AND l.created_at >= v_from));
END $$;
REVOKE EXECUTE ON FUNCTION public.receptionist_month_usage(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.receptionist_month_usage(uuid) TO authenticated, service_role;

-- Opens a chat for a card if the month's allowance has room. Server only. Returns NULL when the cap is reached.
CREATE OR REPLACE FUNCTION public.receptionist_open_chat(p_card_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid; v_cap integer; v_used integer; v_id uuid;
BEGIN
  SELECT c.user_id INTO v_user FROM public.cards c WHERE c.id = p_card_id;
  IF v_user IS NULL THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('receptionist:' || v_user::text));
  v_cap := public.receptionist_cap(v_user);
  SELECT count(*) INTO v_used FROM public.ai_usage_events e
   WHERE e.user_id = v_user AND e.feature_key = 'receptionist_conversation' AND e.created_at >= date_trunc('month', now());
  IF v_used >= v_cap THEN RETURN NULL; END IF;
  INSERT INTO public.receptionist_chats (card_id, user_id) VALUES (p_card_id, v_user) RETURNING id INTO v_id;
  INSERT INTO public.ai_usage_events (user_id, feature_key, entity_type, entity_id, credits_used)
  VALUES (v_user, 'receptionist_conversation', 'receptionist_chat', v_id, 1);
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.receptionist_open_chat(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.receptionist_open_chat(uuid) TO service_role;

-- Chats that never became a lead are not kept past 30 days.
CREATE OR REPLACE FUNCTION public.purge_receptionist_chats()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_n integer;
BEGIN
  DELETE FROM public.receptionist_chats WHERE lead_id IS NULL AND created_at < now() - interval '30 days';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;
REVOKE EXECUTE ON FUNCTION public.purge_receptionist_chats() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_receptionist_chats() TO service_role;
SELECT cron.schedule('purge-receptionist-chats', '17 4 * * *', $cron$SELECT public.purge_receptionist_chats()$cron$);

-- A lead the assistant captured came from a customer.
CREATE OR REPLACE FUNCTION public.guard_lead_provenance()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE
  v_browser boolean := COALESCE(auth.role(), '') IN ('anon', 'authenticated');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_browser THEN
      NEW.from_customer := false;
    ELSE
      NEW.from_customer := COALESCE(NEW.from_customer,
        COALESCE(NEW.source::text IN ('card_form', 'booking', 'marketplace', 'ai_assistant'), false)
        AND COALESCE(NEW.custom_fields_json->>'self_submitted', '') <> 'true');
    END IF;
    RETURN NEW;
  END IF;
  IF v_browser THEN
    -- Frozen on the first browser edit, from the source the row had before it.
    NEW.from_customer := COALESCE(OLD.from_customer,
      COALESCE(OLD.source::text IN ('card_form', 'booking', 'marketplace', 'ai_assistant'), false));
  END IF;
  RETURN NEW;
END $function$;

-- The pro's alert (bell and push) for a lead the assistant captured.
CREATE OR REPLACE FUNCTION public.push_on_contact_activity()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_name text; v_what text; v_quote boolean; v_ai boolean;
BEGIN
  IF NEW.lead_id IS NULL OR NEW.activity_type NOT IN ('form_submitted', 'quote_requested', 'ai_assistant_lead') THEN RETURN NEW; END IF;
  -- A note the pro saved themselves is not a customer reaching out.
  IF auth.uid() IS NOT NULL AND auth.uid() = NEW.user_id THEN RETURN NEW; END IF;
  SELECT l.name INTO v_name FROM public.leads l WHERE l.id = NEW.lead_id;
  v_quote := NEW.activity_type = 'quote_requested';
  v_ai := NEW.activity_type = 'ai_assistant_lead';
  v_what := NULLIF(btrim(substring(COALESCE(NEW.description, '') from 'Project: ([^\n]+)')), '');
  PERFORM public.push_notify_pro(NEW.user_id, 'new_lead',
    CASE WHEN v_ai THEN 'New AI assistant lead from ' WHEN v_quote THEN 'New job request from ' ELSE 'New lead from ' END || public.push_first_name(v_name),
    CASE WHEN v_ai THEN 'They asked your AI assistant. Tap to see the chat.' ELSE COALESCE(left(v_what, 80), 'Tap to see the details.') END,
    '/app/contacts/' || NEW.lead_id, 'lead', NEW.lead_id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_on_contact_activity failed: %', SQLERRM;
  RETURN NEW;
END $function$;
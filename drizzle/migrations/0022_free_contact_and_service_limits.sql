-- Free tier = no paid plan key on the account and no active beta grant of a paid plan.
-- Paid keys mirror planTiers: growth (Pro), pro / pro_plus / business (Ultra), agency (Agency).
CREATE OR REPLACE FUNCTION public.account_is_free_tier(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT ba.granted_plan FROM public.beta_access ba
      WHERE ba.user_id = p_user_id AND ba.is_active AND ba.expiry_date > now() AND ba.start_date <= now()
      ORDER BY ba.expiry_date DESC LIMIT 1),
    (SELECT p.plan FROM public.profiles p WHERE p.id = p_user_id),
    'free'
  ) NOT IN ('growth', 'pro', 'pro_plus', 'business', 'agency');
$$;

REVOKE ALL ON FUNCTION public.account_is_free_tier(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.account_is_free_tier(uuid) TO service_role;

-- Contacts: Free includes 20. Only a contact the signed-in owner adds by hand is limited.
-- Leads from customers (card forms, quote requests, bookings, marketplace) are always saved.
CREATE OR REPLACE FUNCTION public.check_contact_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_limit int := 20;
  v_current_count int;
BEGIN
  -- Not the owner typing it in (server, customer form) or created as part of a booking: always save.
  IF auth.uid() IS NULL OR auth.uid() <> NEW.user_id OR pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF NOT public.account_is_free_tier(NEW.user_id) THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_current_count
  FROM leads WHERE user_id = NEW.user_id;

  IF v_current_count >= v_limit THEN
    RAISE EXCEPTION 'Free includes 20 contacts. Upgrade to add more.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- Services: Free includes 3. Accounts already over keep everything; they just cannot add more.
CREATE OR REPLACE FUNCTION public.check_service_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_limit int := 3;
  v_before int;
  v_now int;
BEGIN
  -- Only the signed-in owner adding to their own list is limited.
  IF auth.uid() IS NULL OR auth.uid() <> NEW.user_id THEN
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
$$;
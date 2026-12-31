-- Several cards per account, one main card, plan limit enforced by the database.

-- 1. Any account whose only card was not marked as its main card gets it marked.
UPDATE public.cards c
   SET is_primary = true
 WHERE NOT c.is_primary
   AND NOT EXISTS (SELECT 1 FROM public.cards o WHERE o.user_id = c.user_id AND o.is_primary)
   AND c.id = (SELECT o.id FROM public.cards o WHERE o.user_id = c.user_id ORDER BY o.created_at, o.id LIMIT 1);

-- 2. One card per account becomes: several cards, exactly one main card.
ALTER TABLE public.cards DROP CONSTRAINT cards_user_id_unique;
CREATE UNIQUE INDEX cards_one_primary_per_user ON public.cards (user_id) WHERE is_primary;
-- (cards_user_slug_unique already keeps each web address unique within an account.)

-- 3. How many cards a saved plan key allows. -1 = unlimited. Mirrors src/lib/cardLimits.ts.
CREATE OR REPLACE FUNCTION public.card_limit_for_plan(p_plan text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE WHEN p_plan IN ('pro', 'pro_plus', 'business', 'agency') THEN -1 ELSE 1 END;
$$;

-- The account's limit from its effective plan: active beta access first, then the saved plan.
CREATE OR REPLACE FUNCTION public.account_card_limit(p_user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.card_limit_for_plan(COALESCE(
    (SELECT ba.granted_plan FROM public.beta_access ba
      WHERE ba.user_id = p_user_id AND ba.is_active AND ba.expiry_date > now() AND ba.start_date <= now()
      ORDER BY ba.expiry_date DESC LIMIT 1),
    (SELECT p.plan FROM public.profiles p WHERE p.id = p_user_id),
    'free'));
$$;

REVOKE EXECUTE ON FUNCTION public.card_limit_for_plan(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.account_card_limit(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.card_limit_for_plan(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.account_card_limit(uuid) TO anon, authenticated, service_role;

-- 4. Rules checked on every new or changed card.
CREATE OR REPLACE FUNCTION public.cards_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
  v_limit integer;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.slug IS DISTINCT FROM OLD.slug THEN
    NEW.slug := NULLIF(lower(btrim(NEW.slug)), '');
    IF NEW.slug IS NOT NULL AND (NEW.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(NEW.slug) > 40) THEN
      RAISE EXCEPTION 'A card address can only use letters, numbers and dashes.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Two cards created at the same moment are counted one after the other.
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text, 0));
    SELECT count(*) INTO v_count FROM public.cards WHERE user_id = NEW.user_id;
    IF v_count = 0 THEN
      NEW.is_primary := true;   -- an account's first card is its main card
    ELSE
      v_limit := public.account_card_limit(NEW.user_id);
      IF v_limit <> -1 AND v_count >= v_limit THEN
        RAISE EXCEPTION 'Extra cards are part of Ultra. Upgrade to add one.' USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  IF NOT NEW.is_primary AND NOT NEW.is_team_card AND NEW.slug IS NULL THEN
    RAISE EXCEPTION 'Give this card a web address first.' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_cards_guard
BEFORE INSERT OR UPDATE ON public.cards
FOR EACH ROW EXECUTE FUNCTION public.cards_guard();

-- 5. Checked when the change is saved: an account with cards always has one main card.
CREATE OR REPLACE FUNCTION public.cards_require_one_primary()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN v_user := OLD.user_id; ELSE v_user := NEW.user_id; END IF;
  IF EXISTS (SELECT 1 FROM public.cards WHERE user_id = v_user)
     AND NOT EXISTS (SELECT 1 FROM public.cards WHERE user_id = v_user AND is_primary) THEN
    RAISE EXCEPTION 'Every account needs one main card. Make another card your main card first.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_cards_one_primary
AFTER INSERT OR UPDATE OR DELETE ON public.cards
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.cards_require_one_primary();

-- 6. "Make this my main card", in one step, for the signed-in owner.
CREATE OR REPLACE FUNCTION public.set_primary_card(p_card_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_old record;
  v_base text;
  v_slug text;
  v_n integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cards WHERE id = p_card_id AND user_id = v_uid) THEN
    RAISE EXCEPTION 'Card not found.' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.cards WHERE id = p_card_id AND is_primary) THEN
    RETURN;
  END IF;
  IF public.account_card_limit(v_uid) = 1 THEN
    RAISE EXCEPTION 'Extra cards are part of Ultra. Upgrade to add one.' USING ERRCODE = 'P0001';
  END IF;

  FOR v_old IN SELECT id, slug, label, company FROM public.cards WHERE user_id = v_uid AND is_primary AND id <> p_card_id LOOP
    v_slug := v_old.slug;
    IF v_slug IS NULL THEN
      -- The old main card moves to its own address.
      v_base := left(btrim(regexp_replace(lower(COALESCE(NULLIF(btrim(v_old.label), ''), NULLIF(btrim(v_old.company), ''), 'main')), '[^a-z0-9]+', '-', 'g'), '-'), 36);
      IF v_base = '' THEN v_base := 'main'; END IF;
      v_slug := v_base;
      v_n := 1;
      WHILE EXISTS (SELECT 1 FROM public.cards WHERE user_id = v_uid AND lower(slug) = v_slug AND id <> v_old.id) LOOP
        v_n := v_n + 1;
        v_slug := v_base || '-' || v_n;
      END LOOP;
    END IF;
    UPDATE public.cards SET is_primary = false, slug = v_slug WHERE id = v_old.id;
  END LOOP;

  UPDATE public.cards SET is_primary = true WHERE id = p_card_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_primary_card(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_primary_card(uuid) TO authenticated, service_role;

-- 7. The public sees a published main card on any plan, and published extra cards
--    only while the account's plan includes them. Nothing is deleted on a downgrade.
ALTER POLICY "Public can view published cards" ON public.cards
  USING (status = 'published'::card_status AND (is_primary OR public.account_card_limit(user_id) <> 1));

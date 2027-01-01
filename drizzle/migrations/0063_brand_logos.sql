CREATE TABLE public.brand_logos (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  original_url text NOT NULL,
  clean_url text,
  white_url text,
  dark_url text,
  use_clean boolean NOT NULL DEFAULT true,
  use_white boolean NOT NULL DEFAULT true,
  use_dark boolean NOT NULL DEFAULT true,
  ink text,
  has_background boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT brand_logos_ink_hex CHECK (ink IS NULL OR ink ~ '^#[0-9a-f]{6}$')
);
COMMENT ON TABLE public.brand_logos IS 'One brand logo per pro: the upload as it was, optional cleaned / white / dark copies (paid plans) and which the pro uses. Read by others only through get_brand_logo().';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.brand_logos TO authenticated;
GRANT ALL ON public.brand_logos TO service_role;
ALTER TABLE public.brand_logos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros read their own brand logo" ON public.brand_logos FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Pros add their own brand logo" ON public.brand_logos FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Pros change their own brand logo" ON public.brand_logos FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Pros remove their own brand logo" ON public.brand_logos FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- A logo address must be a file in the pro's own card folder.
CREATE OR REPLACE FUNCTION public.brand_logo_url_ok(p_user_id uuid, p_url text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_url IS NULL OR p_url ~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/card-assets/' || p_user_id::text || '/[A-Za-z0-9._/-]+(\?t=[0-9]+)?$');
$$;

CREATE OR REPLACE FUNCTION public.guard_brand_logo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.brand_logo_url_ok(NEW.user_id, NEW.original_url) AND public.brand_logo_url_ok(NEW.user_id, NEW.clean_url)
      AND public.brand_logo_url_ok(NEW.user_id, NEW.white_url) AND public.brand_logo_url_ok(NEW.user_id, NEW.dark_url)) THEN
    RAISE EXCEPTION 'A logo must be a picture uploaded to your own account.' USING ERRCODE = 'P0001';
  END IF;
  -- Cleaned, white and dark copies are part of the paid plans. Copies saved before a downgrade are kept as they are.
  IF public.account_is_free_tier(NEW.user_id) AND (
       (NEW.clean_url IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.clean_url IS DISTINCT FROM OLD.clean_url))
    OR (NEW.white_url IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.white_url IS DISTINCT FROM OLD.white_url))
    OR (NEW.dark_url  IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.dark_url  IS DISTINCT FROM OLD.dark_url))) THEN
    RAISE EXCEPTION 'Automatic logo clean-up is part of Pro, Ultra and Agency.' USING ERRCODE = 'P0001';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_guard_brand_logo BEFORE INSERT OR UPDATE ON public.brand_logos FOR EACH ROW EXECUTE FUNCTION public.guard_brand_logo();

-- The logo used where only one picture fits (listings, the card's saved logo): the cleaned copy when the pro uses it on a paid plan, else the upload.
CREATE OR REPLACE FUNCTION public.brand_logo_main(b public.brand_logos)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN b.use_clean AND b.clean_url IS NOT NULL AND NOT public.account_is_free_tier(b.user_id) THEN b.clean_url ELSE b.original_url END;
$$;
REVOKE ALL ON FUNCTION public.brand_logo_main(public.brand_logos) FROM PUBLIC, anon, authenticated;

-- What anyone may read of a pro's logo: picture addresses only.
CREATE OR REPLACE FUNCTION public.get_brand_logo(p_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.is_account_suspended(b.user_id) THEN NULL ELSE jsonb_strip_nulls(jsonb_build_object(
    'original', b.original_url,
    'clean', CASE WHEN paid.yes AND b.use_clean THEN b.clean_url END,
    'white', CASE WHEN paid.yes AND b.use_white THEN b.white_url END,
    'dark',  CASE WHEN paid.yes AND b.use_dark  THEN b.dark_url END,
    'ink', b.ink,
    'has_background', CASE WHEN paid.yes AND b.use_clean AND b.clean_url IS NOT NULL THEN false ELSE b.has_background END)) END
  FROM public.brand_logos b
  CROSS JOIN LATERAL (SELECT NOT public.account_is_free_tier(b.user_id) AS yes) paid
  WHERE b.user_id = p_user_id;
$$;
REVOKE ALL ON FUNCTION public.get_brand_logo(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_brand_logo(uuid) TO anon, authenticated, service_role;

-- Keeps the older logo columns matching the brand logo.
CREATE OR REPLACE FUNCTION public.sync_brand_logo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := COALESCE(NEW.user_id, OLD.user_id);
  v_new text := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE public.brand_logo_main(NEW) END;
  v_old text := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE public.brand_logo_main(OLD) END;
BEGIN
  IF TG_OP = 'UPDATE' AND v_new IS NOT DISTINCT FROM v_old THEN RETURN NULL; END IF;

  -- Cards that do not carry a logo of their own.
  UPDATE public.cards c
     SET theme_json = jsonb_set(COALESCE(c.theme_json, '{}'::jsonb), '{logo_url}', to_jsonb(COALESCE(v_new, '')))
   WHERE c.user_id = v_user
     AND COALESCE(c.theme_json->>'logo_own', 'false') <> 'true'
     AND COALESCE(c.theme_json->>'logo_url', '') IS DISTINCT FROM COALESCE(v_new, '');

  UPDATE public.businesses SET logo_url = v_new
   WHERE owner_user_id = v_user AND logo_url IS DISTINCT FROM v_new
     AND (v_new IS NOT NULL OR logo_url IS NOT DISTINCT FROM v_old);

  UPDATE public.brand_kits SET logo_url = v_new
   WHERE user_id = v_user AND logo_url IS DISTINCT FROM v_new
     AND (v_new IS NOT NULL OR logo_url IS NOT DISTINCT FROM v_old);

  -- A pro's own workspace follows the brand logo; a workspace given a different logo (a client's) is left alone.
  UPDATE public.organizations SET logo_url = v_new
   WHERE created_by = v_user AND logo_url IS DISTINCT FROM v_new
     AND (logo_url IS NULL OR logo_url IS NOT DISTINCT FROM v_old)
     AND (v_new IS NOT NULL OR logo_url IS NOT NULL);
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_sync_brand_logo AFTER INSERT OR UPDATE OR DELETE ON public.brand_logos FOR EACH ROW EXECUTE FUNCTION public.sync_brand_logo();

-- Carry over the logos pros already have: main card first, then brand kit, then marketplace listing.
INSERT INTO public.brand_logos (user_id, original_url)
SELECT DISTINCT ON (src.user_id) src.user_id, src.url
FROM (
  SELECT c.user_id, c.theme_json->>'logo_url' AS url, CASE WHEN c.is_primary THEN 1 ELSE 2 END AS rank, c.created_at AS at FROM public.cards c
  UNION ALL SELECT k.user_id, k.logo_url, 3, k.created_at FROM public.brand_kits k
  UNION ALL SELECT b.owner_user_id, b.logo_url, 4, b.created_at FROM public.businesses b
) src
JOIN public.profiles p ON p.id = src.user_id
WHERE COALESCE(src.url, '') <> '' AND public.brand_logo_url_ok(src.user_id, src.url)
ORDER BY src.user_id, src.rank, src.at
ON CONFLICT (user_id) DO NOTHING;
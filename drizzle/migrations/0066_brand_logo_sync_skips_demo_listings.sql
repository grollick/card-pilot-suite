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

  -- The pro's real marketplace listing. Example (demo) listings are someone else's made-up business and never take it.
  UPDATE public.businesses SET logo_url = v_new
   WHERE owner_user_id = v_user AND NOT COALESCE(is_demo, false) AND logo_url IS DISTINCT FROM v_new
     AND (v_new IS NOT NULL OR logo_url IS NOT DISTINCT FROM v_old);

  UPDATE public.brand_kits SET logo_url = v_new
   WHERE user_id = v_user AND logo_url IS DISTINCT FROM v_new
     AND (v_new IS NOT NULL OR logo_url IS NOT DISTINCT FROM v_old);

  -- A pro's own workspace follows the brand logo. With several workspaces (an agency's clients) each keeps
  -- the logo it was given, and one given a different logo is always left alone.
  UPDATE public.organizations SET logo_url = v_new
   WHERE created_by = v_user AND logo_url IS DISTINCT FROM v_new
     AND (logo_url IS NULL OR logo_url IS NOT DISTINCT FROM v_old)
     AND (v_new IS NOT NULL OR logo_url IS NOT NULL)
     AND (SELECT count(*) FROM public.organizations o WHERE o.created_by = v_user) = 1;
  RETURN NULL;
END;
$$;

-- Put right what carrying the logos over did: example listings that took their owner's logo go back to none.
UPDATE public.businesses b SET logo_url = NULL
  FROM public.brand_logos l
 WHERE l.user_id = b.owner_user_id AND COALESCE(b.is_demo, false) AND b.logo_url = l.original_url;
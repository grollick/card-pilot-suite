ALTER TABLE public.trust_items ADD COLUMN share_document boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.trust_items.share_document IS 'Owner consent to show the current stamped approved copy on a public card. Off by default and reset when resubmitted.';
CREATE OR REPLACE FUNCTION public.get_public_trust_document(p_card_id uuid, p_kind text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT t.approved_document_path FROM public.cards c
  JOIN public.profiles p ON p.id = c.user_id
  JOIN public.trust_items t ON t.user_id = c.user_id AND t.kind = p_kind
  WHERE c.id = p_card_id AND p_kind IN ('licence','insurance')
    AND c.status = 'published'::card_status
    AND (c.is_primary OR public.account_card_limit(c.user_id) <> 1)
    AND NOT public.account_is_free_tier(c.user_id)
    AND NOT public.is_account_suspended(c.user_id)
    AND NOT COALESCE(p.is_demo, false)
    AND t.status = 'checked' AND t.share_document
    AND (t.expires_on IS NULL OR t.expires_on > public.trust_today())
    AND t.approved_document_path IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.get_public_trust_document(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_trust_document(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.get_card_trust(p_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN p_user_id IS NULL
      OR public.account_is_free_tier(p_user_id)
      OR public.is_account_suspended(p_user_id) THEN NULL
  ELSE jsonb_strip_nulls(jsonb_build_object(
    'licence', (SELECT jsonb_build_object('issuer', t.issuer, 'region', t.region,
        'last3', CASE WHEN t.show_last3 AND length(t.reference_number) >= 3 THEN right(t.reference_number, 3) END,
        'document_shared', t.share_document AND t.approved_document_path IS NOT NULL)
      FROM public.trust_items t
      WHERE t.user_id = p_user_id AND t.kind = 'licence' AND t.status = 'checked'
        AND (t.expires_on IS NULL OR t.expires_on > public.trust_today())),
    'insurance', (SELECT jsonb_build_object('valid_through', t.expires_on,
        'document_shared', t.share_document AND t.approved_document_path IS NOT NULL)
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
        AND b.customer_confirmed_at IS NOT NULL
        AND (b.customer_email IS NULL OR p.email IS NULL OR lower(b.customer_email) <> lower(p.email))
        AND (b.customer_phone IS NULL OR p.phone IS NULL OR b.customer_phone <> p.phone))
  )) END;
$$;
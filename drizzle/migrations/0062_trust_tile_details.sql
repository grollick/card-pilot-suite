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
        'last3', CASE WHEN t.show_last3 AND length(t.reference_number) >= 3 THEN right(t.reference_number, 3) END,
        'valid_through', t.expires_on,
        'checked_on', (t.reviewed_at AT TIME ZONE 'America/Toronto')::date,
        'document_shared', t.share_document AND t.approved_document_path IS NOT NULL)
      FROM public.trust_items t
      WHERE t.user_id = p_user_id AND t.kind = 'licence' AND t.status = 'checked'
        AND (t.expires_on IS NULL OR t.expires_on > public.trust_today())),
    'insurance', (SELECT jsonb_build_object('valid_through', t.expires_on,
        'issuer', t.issuer, 'region', t.region, 'policy_type', t.policy_type,
        'last3', CASE WHEN t.show_last3 AND length(t.reference_number) >= 3 THEN right(t.reference_number, 3) END,
        'checked_on', (t.reviewed_at AT TIME ZONE 'America/Toronto')::date,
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
$function$;
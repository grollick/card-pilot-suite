ALTER TABLE public.trust_items
  ADD COLUMN approved_document_path text;

ALTER TABLE public.trust_review_log
  ADD COLUMN registry_url text;

COMMENT ON COLUMN public.trust_items.approved_document_path IS 'Private server-created copy with the guzzl.pro verification stamp; the original document_path is retained.';
COMMENT ON COLUMN public.trust_review_log.registry_url IS 'Public registry lookup URL supplied by the reviewing admin for an approval.';

-- The six-argument function is the only approval path. The old four-argument function remains as a
-- compatibility wrapper, but an approval through it fails because it has no registry or stamped copy.
CREATE OR REPLACE FUNCTION public.trust_decide(
  p_item uuid,
  p_admin uuid,
  p_approve boolean,
  p_reason text,
  p_registry_url text,
  p_approved_document_path text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  t public.trust_items;
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_registry text := NULLIF(btrim(COALESCE(p_registry_url, '')), '');
  v_approved text := NULLIF(btrim(COALESCE(p_approved_document_path, '')), '');
  v_word text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p_admin AND ur.role IN ('admin', 'founder'))
     OR public.is_account_suspended(p_admin) THEN
    RAISE EXCEPTION 'not allowed' USING errcode = '42501';
  END IF;
  SELECT * INTO t FROM public.trust_items WHERE id = p_item FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF t.status <> 'waiting' THEN RAISE EXCEPTION 'not_waiting'; END IF;
  IF NOT p_approve AND v_reason IS NULL THEN RAISE EXCEPTION 'reason_required'; END IF;
  IF p_approve THEN
    IF v_registry IS NULL OR length(v_registry) > 2000 OR v_registry !~* '^https?://[^[:space:]]+$' THEN
      RAISE EXCEPTION 'registry_required';
    END IF;
    IF v_approved IS NULL OR v_approved !~ ('^' || t.user_id::text || '/' || t.kind || '-approved-[0-9a-f-]{36}\\.(jpg|jpeg|png|webp|pdf)$') THEN
      RAISE EXCEPTION 'stamp_required';
    END IF;
  END IF;

  UPDATE public.trust_items SET
    status = CASE WHEN p_approve THEN 'checked' ELSE 'needs_changes' END,
    review_reason = CASE WHEN p_approve THEN NULL ELSE left(v_reason, 300) END,
    approved_document_path = CASE WHEN p_approve THEN v_approved ELSE NULL END,
    reviewed_by = p_admin,
    reviewed_at = now(),
    updated_at = now(),
    reminded_30_on = NULL,
    reminded_7_on = NULL,
    expired_notified_on = NULL
  WHERE id = p_item;

  INSERT INTO public.trust_review_log (item_id, user_id, kind, action, reason, actor_id, registry_url, details)
  VALUES (
    t.id, t.user_id, t.kind,
    CASE WHEN p_approve THEN 'approved' ELSE 'sent_back' END,
    CASE WHEN p_approve THEN NULL ELSE left(v_reason, 300) END,
    p_admin,
    CASE WHEN p_approve THEN v_registry ELSE NULL END,
    jsonb_build_object('issuer', t.issuer, 'region', t.region, 'policy_type', t.policy_type, 'expires_on', t.expires_on)
  );

  v_word := CASE t.kind WHEN 'licence' THEN 'licence' ELSE 'insurance' END;
  IF p_approve THEN
    PERFORM public.push_notify_pro(t.user_id, 'trust_checked', 'Your ' || v_word || ' is checked',
      'It now shows on your card.', '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
  ELSE
    PERFORM public.push_notify_pro(t.user_id, 'trust_needs_changes', 'Your ' || v_word || ' needs a change',
      left(v_reason, 180), '/app/settings?tab=trust', 'trust_item', t.id, 'medium');
  END IF;
  RETURN jsonb_build_object('id', t.id, 'status', CASE WHEN p_approve THEN 'checked' ELSE 'needs_changes' END);
END $$;

CREATE OR REPLACE FUNCTION public.trust_decide(p_item uuid, p_admin uuid, p_approve boolean, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  RETURN public.trust_decide(p_item, p_admin, p_approve, p_reason, NULL, NULL);
END $$;

REVOKE EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text, text, text) TO service_role;
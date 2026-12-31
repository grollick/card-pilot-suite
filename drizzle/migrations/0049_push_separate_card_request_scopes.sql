ALTER TABLE public.push_request_tokens ADD COLUMN lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE;
CREATE INDEX push_request_tokens_lead_created_idx ON public.push_request_tokens(lead_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.push_notify_request(p_kind text, p_id uuid, p_title text, p_body text, p_link text, p_tag text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  v_id:=p_id;
  IF p_kind='lead' THEN
    SELECT t.request_id INTO v_id FROM public.push_request_tokens t WHERE t.request_kind='lead' AND t.lead_id=p_id AND t.expires_at>now() ORDER BY t.created_at DESC LIMIT 1;
  END IF;
  IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.push_subscriptions s WHERE s.request_kind = p_kind AND s.request_id = v_id) THEN RETURN; END IF;
  INSERT INTO public.push_queue (request_kind, request_id, category, title, body, link, tag, dedupe_key)
  VALUES (p_kind, v_id, 'request_update', left(p_title, 80), left(p_body, 160), p_link, p_tag,
    'req:' || p_kind || ':' || v_id || ':' || p_tag || ':' || to_char(now(), 'YYYYMMDDHH24'))
  ON CONFLICT (dedupe_key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'push_notify_request failed: %', SQLERRM;
END $$;
REVOKE EXECUTE ON FUNCTION public.push_notify_request(text,uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.push_on_estimate_sent() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_handle text; v_link text; v_body text;
BEGIN
  IF NEW.status::text <> 'sent' OR OLD.status::text = 'sent' THEN RETURN NEW; END IF;
  SELECT p.handle INTO v_handle FROM public.profiles p WHERE p.id = NEW.user_id;
  v_link := CASE WHEN NEW.share_token IS NOT NULL THEN '/estimate/' || NEW.share_token ELSE '/' || COALESCE(v_handle, '') END;
  v_body := public.push_business_name(NEW.user_id) || ' sent you a quote.';
  -- A card form can name an existing contact's address: never give it that contact's document link.
  PERFORM public.push_notify_request('lead', NEW.lead_id, 'Your quote is ready', v_body, '/' || COALESCE(v_handle,''), 'quote:' || NEW.id);
  PERFORM public.push_notify_request('booking', NEW.booking_id, 'Your quote is ready', v_body, v_link, 'quote:' || NEW.id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'push_on_estimate_sent failed: %', SQLERRM; RETURN NEW;
END $$;
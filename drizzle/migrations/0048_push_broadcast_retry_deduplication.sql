ALTER TABLE public.business_notifications ADD COLUMN source_key text UNIQUE;
CREATE OR REPLACE FUNCTION public.create_push_broadcast(p_user uuid, p_compose jsonb, p_schedule timestamptz DEFAULT NULL)
RETURNS public.push_broadcasts LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.push_broadcasts; v_day date; v_count integer;
BEGIN
 IF NOT (public.has_role(p_user,'admin') OR public.has_role(p_user,'founder')) THEN RAISE EXCEPTION 'Admin only' USING errcode='42501'; END IF;
 IF p_compose->'audience'->>'type' <> 'me' THEN
  v_day := (COALESCE(p_schedule,now()) AT TIME ZONE 'UTC')::date;
  PERFORM pg_advisory_xact_lock(hashtext('guzzl-push-cap'),hashtext(v_day::text));
  SELECT count(*) INTO v_count FROM public.push_broadcasts b WHERE b.status <> 'cancelled'
   AND b.audience->>'type' <> 'me' AND ((COALESCE(b.scheduled_for,b.created_at) AT TIME ZONE 'UTC')::date = v_day
    OR ((b.sent_at AT TIME ZONE 'UTC')::date = v_day AND b.status IN ('sending','sent')));
  IF v_count >= 3 THEN RAISE EXCEPTION 'Three broadcasts are already booked for this UTC day.' USING errcode='P0001'; END IF;
 END IF;
 INSERT INTO public.push_broadcasts(created_by,title,body,link,image_url,audience,status,scheduled_for,sent_at)
 VALUES(p_user,p_compose->>'title',p_compose->>'body',p_compose->>'link',p_compose->>'image_url',p_compose->'audience',CASE WHEN p_schedule IS NULL THEN 'sending' ELSE 'scheduled' END,p_schedule,CASE WHEN p_schedule IS NULL THEN now() ELSE NULL END)
 RETURNING * INTO v_row;
 RETURN v_row;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_push_broadcast(uuid,jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_push_broadcast(uuid,jsonb,timestamptz) TO service_role;
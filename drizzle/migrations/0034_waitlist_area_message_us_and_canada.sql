CREATE OR REPLACE FUNCTION public.join_customer_waitlist(p_email text, p_trade text, p_area text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := lower(trim(COALESCE(p_email, '')));
  v_trade text := regexp_replace(trim(COALESCE(p_trade, '')), '\s+', ' ', 'g');
  v_area text := regexp_replace(trim(COALESCE(p_area, '')), '\s+', ' ', 'g');
BEGIN
  IF length(v_email) > 255 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = '22023';
  END IF;
  IF length(v_trade) < 2 OR length(v_trade) > 80 THEN
    RAISE EXCEPTION 'Tell us the trade you need' USING ERRCODE = '22023';
  END IF;
  IF length(v_area) < 2 OR length(v_area) > 80 THEN
    RAISE EXCEPTION 'Tell us your city, ZIP or postal code' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.customer_waitlist (email, trade, area)
  VALUES (v_email, v_trade, v_area)
  ON CONFLICT DO NOTHING;
  RETURN true;
END $function$;
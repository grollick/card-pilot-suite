CREATE OR REPLACE FUNCTION public.find_user_for_org_invite(p_org_id uuid, p_email text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id FROM public.profiles p
  WHERE public.is_org_admin(auth.uid(), p_org_id)
    AND p_email IS NOT NULL
    AND lower(p.email) = lower(trim(p_email))
    AND p.email_confirmed_at IS NOT NULL
  LIMIT 1;
$function$;

-- Adding someone else to a team requires that their email address was proved.
CREATE OR REPLACE FUNCTION public.guard_org_member_confirmed_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS NOT DISTINCT FROM auth.uid() THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = NEW.user_id AND p.email_confirmed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'This person needs to confirm their email before joining a team' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_org_member_confirmed_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_org_member_confirmed_email ON public.organization_members;
CREATE TRIGGER trg_guard_org_member_confirmed_email
  BEFORE INSERT OR UPDATE OF user_id ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_org_member_confirmed_email();
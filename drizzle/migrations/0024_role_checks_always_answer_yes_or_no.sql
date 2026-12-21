CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND (COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR COALESCE(_user_id = auth.uid(), false))
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.is_suspended)
$function$;

CREATE OR REPLACE FUNCTION public.has_org_role(_user_id uuid, _org_id uuid, _role org_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id = _user_id AND org_id = _org_id AND role = _role)
    AND (COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR COALESCE(_user_id = auth.uid(), false))
$function$;
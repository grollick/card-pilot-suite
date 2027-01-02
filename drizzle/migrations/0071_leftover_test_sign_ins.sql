CREATE OR REPLACE FUNCTION public.leftover_test_sign_ins()
RETURNS TABLE (id uuid, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT u.id, u.email::text
    FROM auth.users u
   WHERE lower(u.email) ~ '^agent-test\+[a-z0-9-]{1,40}@example\.com$'
     AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
   ORDER BY u.created_at
   LIMIT 500
$$;
REVOKE ALL ON FUNCTION public.leftover_test_sign_ins() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leftover_test_sign_ins() TO service_role;
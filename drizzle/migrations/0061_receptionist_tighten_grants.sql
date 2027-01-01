REVOKE ALL ON public.receptionist_chats FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.receptionist_chats FROM authenticated;
REVOKE ALL ON public.receptionist_hits FROM anon, authenticated;
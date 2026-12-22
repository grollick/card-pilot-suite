REVOKE ALL ON public.customer_waitlist FROM anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.customer_waitlist FROM authenticated;
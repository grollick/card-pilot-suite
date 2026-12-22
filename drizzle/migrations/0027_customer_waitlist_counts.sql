CREATE VIEW public.customer_waitlist_counts WITH (security_invoker = true) AS
  SELECT lower(trade) AS trade, lower(area) AS area, count(*)::int AS signups, max(created_at) AS latest
  FROM public.customer_waitlist
  GROUP BY lower(trade), lower(area);
REVOKE ALL ON public.customer_waitlist_counts FROM anon, PUBLIC;
GRANT SELECT ON public.customer_waitlist_counts TO authenticated, service_role;
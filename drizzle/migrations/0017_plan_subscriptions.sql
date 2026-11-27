CREATE TABLE public.plan_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product text NOT NULL CHECK (product IN ('founders','pro','ultra','agency')),
  plan_key text NOT NULL,
  paypal_subscription_id text NOT NULL UNIQUE,
  paypal_plan_id text,
  price_usd numeric,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','cancelled','rejected')),
  verified boolean NOT NULL DEFAULT false,
  previous_plan text,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  ended_at timestamptz
);
CREATE INDEX plan_subscriptions_user_id_idx ON public.plan_subscriptions (user_id, created_at DESC);
CREATE INDEX plan_subscriptions_status_idx ON public.plan_subscriptions (status, created_at DESC);
CREATE UNIQUE INDEX plan_subscriptions_one_open_per_user ON public.plan_subscriptions (user_id) WHERE status IN ('pending','active');

GRANT SELECT ON public.plan_subscriptions TO authenticated;
GRANT ALL ON public.plan_subscriptions TO service_role;
ALTER TABLE public.plan_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own plan subscriptions" ON public.plan_subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins read all plan subscriptions" ON public.plan_subscriptions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'founder'));

CREATE OR REPLACE FUNCTION public.founders_spots_left()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(0, 25 - (SELECT count(*)::int FROM public.plan_subscriptions WHERE product = 'founders' AND status IN ('pending','active')))
$$;
REVOKE ALL ON FUNCTION public.founders_spots_left() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.founders_spots_left() TO anon, authenticated, service_role;
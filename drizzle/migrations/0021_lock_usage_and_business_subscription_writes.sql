DROP POLICY IF EXISTS "Users manage own usage events" ON public.ai_usage_events;
CREATE POLICY "Users can view own usage events" ON public.ai_usage_events
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can record own usage events" ON public.ai_usage_events
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
REVOKE UPDATE, DELETE, TRUNCATE ON public.ai_usage_events FROM authenticated, anon;

DROP POLICY IF EXISTS "Owners can manage their business subscriptions" ON public.business_subscriptions;
CREATE POLICY "Owners can view their business subscriptions" ON public.business_subscriptions
  FOR SELECT TO authenticated
  USING (business_id IN (SELECT b.id FROM public.businesses b WHERE b.owner_user_id = auth.uid()));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.business_subscriptions FROM authenticated, anon;
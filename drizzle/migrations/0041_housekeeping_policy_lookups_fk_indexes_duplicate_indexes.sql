-- Database housekeeping from the performance advisor. No access rule changes meaning:
-- 1. Policies ask "who is signed in" once per query instead of once per row
--    (auth.uid() and friends wrapped in a sub-select; same roles, same commands, same conditions).
-- 2. An index for every foreign key that had none.
-- 3. Exact duplicate indexes removed (the kept twin is named beside each).
ALTER POLICY "Admins read events" ON public.ab_test_events USING (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins manage variants" ON public.ab_test_variants USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins manage tests" ON public.ab_tests USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Business owners manage automation settings" ON public.ai_automation_settings USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = ai_automation_settings.business_id) AND (b.owner_user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = ai_automation_settings.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users view own credit purchases" ON public.ai_credit_purchases USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Business owners manage lead scores" ON public.ai_lead_scores USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = ai_lead_scores.business_id) AND (b.owner_user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = ai_lead_scores.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Business owners manage message events" ON public.ai_message_events USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = ai_message_events.business_id) AND (b.owner_user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = ai_message_events.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users view own AI usage" ON public.ai_usage USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can record own usage events" ON public.ai_usage_events WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users can view own usage events" ON public.ai_usage_events USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users view own analytics" ON public.analytics_events USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can create own developer profile" ON public.app_developer_profiles WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can update own developer profile" ON public.app_developer_profiles USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can view own developer profile" ON public.app_developer_profiles USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Developers can view their app purchases" ON public.app_purchases USING ((developer_id IN ( SELECT app_developer_profiles.id
   FROM app_developer_profiles
  WHERE (app_developer_profiles.user_id = (SELECT auth.uid())))));
ALTER POLICY "Users can view own purchases" ON public.app_purchases USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Signed-in users can view reviews of published apps" ON public.app_reviews USING ((((SELECT auth.uid()) = user_id) OR (EXISTS ( SELECT 1
   FROM marketplace_apps m
  WHERE ((m.id = app_reviews.app_id) AND (m.is_published = true))))));
ALTER POLICY "Users manage own app reviews" ON public.app_reviews USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can manage own campaigns" ON public.auto_campaigns USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own automation rules" ON public.automation_rules USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own autopilot log" ON public.autopilot_log USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own autopilot settings" ON public.autopilot_settings USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own availability" ON public.availability_rules USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins full access on beta_access" ON public.beta_access USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users can view own beta_access" ON public.beta_access USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Admins full access on beta_feedback" ON public.beta_feedback USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users insert own feedback" ON public.beta_feedback WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own feedback" ON public.beta_feedback USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own services" ON public.booking_services USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own bookings" ON public.bookings USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own brand kit" ON public.brand_kits USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins full access on bug_issues" ON public.bug_issues USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Owners manage categories" ON public.business_categories USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid()))))) WITH CHECK ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY owner_access_notifications ON public.business_notifications USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = business_notifications.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Owners manage business profiles" ON public.business_profiles USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid()))))) WITH CHECK ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Owners can approve their business reviews" ON public.business_reviews USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid()))))) WITH CHECK ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Owners can remove their business reviews" ON public.business_reviews USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Owners can view their business reviews" ON public.business_reviews USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Owners can view their business subscriptions" ON public.business_subscriptions USING ((business_id IN ( SELECT b.id
   FROM businesses b
  WHERE (b.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Owners manage their businesses" ON public.businesses USING ((owner_user_id = (SELECT auth.uid()))) WITH CHECK ((owner_user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own campaign emails" ON public.campaign_emails USING ((EXISTS ( SELECT 1
   FROM campaigns
  WHERE ((campaigns.id = campaign_emails.campaign_id) AND (campaigns.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own campaigns" ON public.campaigns USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Owners can view own cards" ON public.cards USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own cards" ON public.cards USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Owner and token-authenticated can read messages" ON public.client_portal_messages USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Owners insert portal messages" ON public.client_portal_messages WITH CHECK ((((SELECT auth.uid()) = user_id) AND (NOT is_account_suspended((SELECT auth.uid())))));
ALTER POLICY "Users manage own portal messages" ON public.client_portal_messages USING ((((SELECT auth.uid()) = user_id) AND (NOT is_account_suspended((SELECT auth.uid()))))) WITH CHECK ((((SELECT auth.uid()) = user_id) AND (NOT is_account_suspended((SELECT auth.uid())))));
ALTER POLICY "Users manage own portal tokens" ON public.client_portal_tokens USING ((((SELECT auth.uid()) = user_id) AND (NOT is_account_suspended((SELECT auth.uid()))))) WITH CHECK ((((SELECT auth.uid()) = user_id) AND (NOT is_account_suspended((SELECT auth.uid())))));
ALTER POLICY "Clients can create own profile" ON public.client_profiles WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND (lower(email) = lower(( SELECT ((SELECT auth.jwt()) ->> 'email'::text))))));
ALTER POLICY "Clients can update own profile" ON public.client_profiles USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND (lower(email) = lower(( SELECT ((SELECT auth.jwt()) ->> 'email'::text))))));
ALTER POLICY "Users manage own contact activities" ON public.contact_activities USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own contact tags" ON public.contact_tags USING (owns_lead((SELECT auth.uid()), lead_id));
ALTER POLICY "Business owners manage auto-reply settings" ON public.copilot_auto_reply_settings USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = copilot_auto_reply_settings.business_id) AND (b.owner_user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = copilot_auto_reply_settings.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Business owners manage their reply logs" ON public.copilot_reply_log USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = copilot_reply_log.business_id) AND (b.owner_user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = copilot_reply_log.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own palettes" ON public.custom_palettes USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own daily metrics" ON public.daily_metrics USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can manage own notes" ON public.daily_notes USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Service role can insert send log" ON public.email_send_log WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Service role can read send log" ON public.email_send_log USING (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Service role can update send log" ON public.email_send_log USING (((SELECT auth.role()) = 'service_role'::text)) WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Service role can manage send state" ON public.email_send_state USING (((SELECT auth.role()) = 'service_role'::text)) WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Admins can manage enrollments" ON public.email_sequence_enrollments USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can manage sequence events" ON public.email_sequence_events USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can manage sequence steps" ON public.email_sequence_steps USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can manage sequences" ON public.email_sequences USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users manage own templates" ON public.email_templates USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Service role can insert tokens" ON public.email_unsubscribe_tokens WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Service role can mark tokens as used" ON public.email_unsubscribe_tokens USING (((SELECT auth.role()) = 'service_role'::text)) WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Service role can read tokens" ON public.email_unsubscribe_tokens USING (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Auth users can insert own duty log" ON public.estimate_duty_log WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own duty log" ON public.estimate_duty_log USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own duty services" ON public.estimate_duty_services USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own estimate line items" ON public.estimate_line_items USING ((EXISTS ( SELECT 1
   FROM estimates
  WHERE ((estimates.id = estimate_line_items.estimate_id) AND (estimates.user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM estimates
  WHERE ((estimates.id = estimate_line_items.estimate_id) AND (estimates.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Service role inserts matches" ON public.estimate_matches WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Users update own estimate matches" ON public.estimate_matches USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own estimate matches" ON public.estimate_matches USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can manage own estimate photos" ON public.estimate_photos USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own estimate presets" ON public.estimate_presets USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins can read all estimate requests" ON public.estimate_requests USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role)));
ALTER POLICY "Users view routed estimate requests" ON public.estimate_requests USING ((EXISTS ( SELECT 1
   FROM estimate_matches em
  WHERE ((em.estimate_request_id = estimate_requests.id) AND (em.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own estimate sections" ON public.estimate_sections USING ((EXISTS ( SELECT 1
   FROM estimates
  WHERE ((estimates.id = estimate_sections.estimate_id) AND (estimates.user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM estimates
  WHERE ((estimates.id = estimate_sections.estimate_id) AND (estimates.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users can create own templates" ON public.estimate_templates WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can delete own templates" ON public.estimate_templates USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can update own templates" ON public.estimate_templates USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can view own templates" ON public.estimate_templates USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own estimates" ON public.estimates USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can manage own expenses" ON public.expenses USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users can view own guarantee" ON public.first_lead_guarantee USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own followup steps" ON public.followup_steps USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own followup variants" ON public.followup_variants USING ((EXISTS ( SELECT 1
   FROM followup_steps
  WHERE ((followup_steps.id = followup_variants.step_id) AND (followup_steps.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users can manage own google sync" ON public.google_business_sync USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Admins can manage automation log" ON public.growth_automation_log USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can manage workflows" ON public.growth_automation_workflows USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users manage own installed apps" ON public.installed_apps USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins can manage insights" ON public.interview_insights USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users manage own invoice line items" ON public.invoice_line_items USING ((EXISTS ( SELECT 1
   FROM invoices
  WHERE ((invoices.id = invoice_line_items.invoice_id) AND (invoices.user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM invoices
  WHERE ((invoices.id = invoice_line_items.invoice_id) AND (invoices.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users can delete own payments" ON public.invoice_payments USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users can insert own payments" ON public.invoice_payments WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users can view own payments" ON public.invoice_payments USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Owner can view own invoices" ON public.invoices USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own invoices" ON public.invoices USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own job materials" ON public.job_materials USING ((EXISTS ( SELECT 1
   FROM jobs
  WHERE ((jobs.id = job_materials.job_id) AND (jobs.user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM jobs
  WHERE ((jobs.id = job_materials.job_id) AND (jobs.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own job photos" ON public.job_photos USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own job request responses" ON public.job_request_responses USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own job tasks" ON public.job_tasks USING ((EXISTS ( SELECT 1
   FROM jobs
  WHERE ((jobs.id = job_tasks.job_id) AND (jobs.user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM jobs
  WHERE ((jobs.id = job_tasks.job_id) AND (jobs.user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own jobs" ON public.jobs USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins manage landing page content" ON public.landing_page_content USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users manage own lead assignment settings" ON public.lead_assignment_settings USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users update own lead assignments" ON public.lead_assignments USING (((assigned_by = (SELECT auth.uid())) OR (assigned_to = (SELECT auth.uid()))));
ALTER POLICY "Users view own lead assignments" ON public.lead_assignments USING (((assigned_to = (SELECT auth.uid())) OR (assigned_by = (SELECT auth.uid()))));
ALTER POLICY "Auth users can insert own routing logs" ON public.lead_routing_log WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users can update their own routed leads" ON public.lead_routing_log USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users can view their own routed leads" ON public.lead_routing_log USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Business owners can manage lead scores" ON public.lead_scores USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = lead_scores.business_id) AND (b.owner_user_id = (SELECT auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = lead_scores.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own leads" ON public.leads USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Authenticated users view own loyalty cards" ON public.loyalty_cards USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own loyalty cards" ON public.loyalty_cards USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own loyalty programs" ON public.loyalty_programs USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own loyalty stamps" ON public.loyalty_stamps USING ((card_id IN ( SELECT loyalty_cards.id
   FROM loyalty_cards
  WHERE (loyalty_cards.user_id = (SELECT auth.uid()))))) WITH CHECK ((card_id IN ( SELECT loyalty_cards.id
   FROM loyalty_cards
  WHERE (loyalty_cards.user_id = (SELECT auth.uid())))));
ALTER POLICY "Users view own lead credits" ON public.marketplace_lead_credits USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Only admins can read quote requests" ON public.marketplace_quote_requests USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role)));
ALTER POLICY "Users manage own boosts" ON public.neighborhood_boosts USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins can manage org members" ON public.organization_members USING (is_org_admin((SELECT auth.uid()), org_id));
ALTER POLICY "Members can view org members" ON public.organization_members USING (is_org_member((SELECT auth.uid()), org_id));
ALTER POLICY "Org admins can insert members" ON public.organization_members WITH CHECK ((is_org_admin((SELECT auth.uid()), org_id) OR (((SELECT auth.uid()) = user_id) AND (role = 'owner'::org_role) AND (NOT (EXISTS ( SELECT 1
   FROM organization_members om
  WHERE (om.org_id = organization_members.org_id)))))));
ALTER POLICY "Admins can update their orgs" ON public.organizations USING (is_org_admin((SELECT auth.uid()), id));
ALTER POLICY "Authenticated users can create orgs" ON public.organizations WITH CHECK (((SELECT auth.uid()) = created_by));
ALTER POLICY "Owners can delete their orgs" ON public.organizations USING (has_org_role((SELECT auth.uid()), id, 'owner'::org_role));
ALTER POLICY "Admins manage outreach contacts" ON public.outreach_contacts USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users manage own stages" ON public.pipeline_stages USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins read all plan subscriptions" ON public.plan_subscriptions USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role)));
ALTER POLICY "Users read own plan subscriptions" ON public.plan_subscriptions USING ((user_id = (SELECT auth.uid())));
ALTER POLICY "Admins can insert professions" ON public.professions WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users can create own custom professions" ON public.professions WITH CHECK (((created_by = (SELECT auth.uid())) AND (category = 'Other'::text) AND (default_card_sections = '[]'::jsonb) AND (default_pipeline_stages = '[]'::jsonb) AND (default_booking_services = '[]'::jsonb) AND (default_email_templates = '[]'::jsonb)));
ALTER POLICY "Admins can update all profiles" ON public.profiles USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role))) WITH CHECK ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role)));
ALTER POLICY "Admins can view all profiles" ON public.profiles USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role)));
ALTER POLICY "Clients can view linked business profiles" ON public.profiles USING (((EXISTS ( SELECT 1
   FROM user_roles ur
  WHERE ((ur.user_id = (SELECT auth.uid())) AND (ur.role = 'client'::app_role)))) AND (EXISTS ( SELECT 1
   FROM leads l
  WHERE ((l.user_id = profiles.id) AND (l.email = ( SELECT client_confirmed_email() AS client_confirmed_email)))))));
ALTER POLICY "Users can insert own profile" ON public.profiles WITH CHECK (((SELECT auth.uid()) = id));
ALTER POLICY "Users can update own profile" ON public.profiles USING (((SELECT auth.uid()) = id));
ALTER POLICY "Users can view own profile" ON public.profiles USING (((SELECT auth.uid()) = id));
ALTER POLICY users_manage_own_profiles ON public.profiles USING ((id = (SELECT auth.uid()))) WITH CHECK ((id = (SELECT auth.uid())));
ALTER POLICY "Users manage own projects" ON public.projects USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY users_manage_own_projects ON public.projects USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own promotions" ON public.promotions USING (((SELECT auth.uid()) = user_id));
ALTER POLICY users_manage_own_promotions ON public.promotions USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Users manage own QR campaigns" ON public.qr_campaigns USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own QR scans" ON public.qr_scans USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own quote requests" ON public.quote_requests USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own recurring plans" ON public.recurring_plans USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Referrers can insert own referrals" ON public.referrals WITH CHECK ((referrer_id = (SELECT auth.uid())));
ALTER POLICY "Referrers can update own referrals" ON public.referrals USING ((referrer_id = (SELECT auth.uid())));
ALTER POLICY "Referrers can view own referrals" ON public.referrals USING (((referrer_id = (SELECT auth.uid())) OR ((referred_user_id IS NOT NULL) AND (referred_user_id = (SELECT auth.uid())))));
ALTER POLICY "Users manage own reviews" ON public.reviews USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own sales crm contacts" ON public.sales_crm_contacts USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own followups" ON public.scheduled_followups USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users view own followups" ON public.scheduled_followups USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Owners manage service areas" ON public.service_areas USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid()))))) WITH CHECK ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Owners manage services" ON public.services USING ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid()))))) WITH CHECK ((business_id IN ( SELECT businesses.id
   FROM businesses
  WHERE (businesses.owner_user_id = (SELECT auth.uid())))));
ALTER POLICY "Admins can read abuse log" ON public.signup_abuse_log USING (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Service role inserts abuse log" ON public.signup_abuse_log WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY sms_owner_access ON public.sms_message_events USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = sms_message_events.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY sms_owner_insert ON public.sms_message_events WITH CHECK ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = sms_message_events.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY sms_owner_select ON public.sms_message_events USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = sms_message_events.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY sms_owner_update ON public.sms_message_events USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = sms_message_events.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY owner_access_sms ON public.sms_messages USING ((EXISTS ( SELECT 1
   FROM businesses b
  WHERE ((b.id = sms_messages.business_id) AND (b.owner_user_id = (SELECT auth.uid()))))));
ALTER POLICY "Users manage own social accounts" ON public.social_accounts USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own social campaigns" ON public.social_campaigns USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own posts" ON public.social_posts USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own queue slots" ON public.social_queue_slots USING (((SELECT auth.uid()) = user_id)) WITH CHECK (((SELECT auth.uid()) = user_id));
ALTER POLICY "Admins can manage success stories" ON public.success_stories USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role))) WITH CHECK ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'founder'::app_role)));
ALTER POLICY "Service role can insert suppressed emails" ON public.suppressed_emails WITH CHECK (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Service role can read suppressed emails" ON public.suppressed_emails USING (((SELECT auth.role()) = 'service_role'::text));
ALTER POLICY "Admins can view system events" ON public.system_events USING (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users manage own tags" ON public.tags USING (((SELECT auth.uid()) = user_id));
ALTER POLICY "Users manage own tasks" ON public.tasks USING (((SELECT auth.uid()) = user_id));
ALTER POLICY users_manage_own_tasks ON public.tasks USING ((user_id = (SELECT auth.uid()))) WITH CHECK ((user_id = (SELECT auth.uid())));
ALTER POLICY "Admins can manage interviews" ON public.user_interviews USING (has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins manage roles" ON public.user_roles USING (has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Users can view own roles" ON public.user_roles USING (((SELECT auth.uid()) = user_id));
CREATE INDEX IF NOT EXISTS idx_ai_assistant_suggestions_booking_id ON public.ai_assistant_suggestions (booking_id);
CREATE INDEX IF NOT EXISTS idx_ai_assistant_suggestions_lead_id ON public.ai_assistant_suggestions (lead_id);
CREATE INDEX IF NOT EXISTS idx_ai_message_events_booking_id ON public.ai_message_events (booking_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_org_id ON public.analytics_events (org_id);
CREATE INDEX IF NOT EXISTS idx_app_purchases_app_id ON public.app_purchases (app_id);
CREATE INDEX IF NOT EXISTS idx_app_purchases_developer_id ON public.app_purchases (developer_id);
CREATE INDEX IF NOT EXISTS idx_app_purchases_user_id ON public.app_purchases (user_id);
CREATE INDEX IF NOT EXISTS idx_auto_campaigns_org_id ON public.auto_campaigns (org_id);
CREATE INDEX IF NOT EXISTS idx_automation_rules_org_id ON public.automation_rules (org_id);
CREATE INDEX IF NOT EXISTS idx_automation_runs_automation_id ON public.automation_runs (automation_id);
CREATE INDEX IF NOT EXISTS idx_automation_runs_booking_id ON public.automation_runs (booking_id);
CREATE INDEX IF NOT EXISTS idx_automation_runs_contact_id ON public.automation_runs (contact_id);
CREATE INDEX IF NOT EXISTS idx_availability_rules_org_id ON public.availability_rules (org_id);
CREATE INDEX IF NOT EXISTS idx_availability_rules_user_id ON public.availability_rules (user_id);
CREATE INDEX IF NOT EXISTS idx_beta_access_created_by_admin ON public.beta_access (created_by_admin);
CREATE INDEX IF NOT EXISTS idx_bookings_service_id ON public.bookings (service_id);
CREATE INDEX IF NOT EXISTS idx_brand_kits_org_id ON public.brand_kits (org_id);
CREATE INDEX IF NOT EXISTS idx_business_subscriptions_business_id ON public.business_subscriptions (business_id);
CREATE INDEX IF NOT EXISTS idx_business_subscriptions_plan_id ON public.business_subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS idx_campaign_emails_lead_id ON public.campaign_emails (lead_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_org_id ON public.campaigns (org_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_template_id ON public.campaigns (template_id);
CREATE INDEX IF NOT EXISTS idx_cards_org_id ON public.cards (org_id);
CREATE INDEX IF NOT EXISTS idx_cards_profession_id ON public.cards (profession_id);
CREATE INDEX IF NOT EXISTS idx_cards_team_member_id ON public.cards (team_member_id);
CREATE INDEX IF NOT EXISTS idx_client_portal_messages_user_id ON public.client_portal_messages (user_id);
CREATE INDEX IF NOT EXISTS idx_client_portal_tokens_user_id ON public.client_portal_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_contact_activities_org_id ON public.contact_activities (org_id);
CREATE INDEX IF NOT EXISTS idx_copilot_reply_log_booking_id ON public.copilot_reply_log (booking_id);
CREATE INDEX IF NOT EXISTS idx_daily_metrics_org_id ON public.daily_metrics (org_id);
CREATE INDEX IF NOT EXISTS idx_email_sequence_events_step_id ON public.email_sequence_events (step_id);
CREATE INDEX IF NOT EXISTS idx_email_templates_org_id ON public.email_templates (org_id);
CREATE INDEX IF NOT EXISTS idx_estimate_duty_services_service_id ON public.estimate_duty_services (service_id);
CREATE INDEX IF NOT EXISTS idx_estimates_booking_id ON public.estimates (booking_id);
CREATE INDEX IF NOT EXISTS idx_estimates_converted_booking_id ON public.estimates (converted_booking_id);
CREATE INDEX IF NOT EXISTS idx_estimates_org_id ON public.estimates (org_id);
CREATE INDEX IF NOT EXISTS idx_expenses_job_id ON public.expenses (job_id);
CREATE INDEX IF NOT EXISTS idx_expenses_org_id ON public.expenses (org_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON public.expenses (user_id);
CREATE INDEX IF NOT EXISTS idx_google_business_sync_org_id ON public.google_business_sync (org_id);
CREATE INDEX IF NOT EXISTS idx_growth_automation_log_target_contact_id ON public.growth_automation_log (target_contact_id);
CREATE INDEX IF NOT EXISTS idx_growth_automation_log_workflow_id ON public.growth_automation_log (workflow_id);
CREATE INDEX IF NOT EXISTS idx_growth_automation_workflows_created_by ON public.growth_automation_workflows (created_by);
CREATE INDEX IF NOT EXISTS idx_installed_apps_app_id ON public.installed_apps (app_id);
CREATE INDEX IF NOT EXISTS idx_installed_apps_org_id ON public.installed_apps (org_id);
CREATE INDEX IF NOT EXISTS idx_interview_insights_interview_id ON public.interview_insights (interview_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice_id ON public.invoice_payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_user_id ON public.invoice_payments (user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_lead_id ON public.invoices (lead_id);
CREATE INDEX IF NOT EXISTS idx_invoices_org_id ON public.invoices (org_id);
CREATE INDEX IF NOT EXISTS idx_jobs_booking_id ON public.jobs (booking_id);
CREATE INDEX IF NOT EXISTS idx_jobs_estimate_id ON public.jobs (estimate_id);
CREATE INDEX IF NOT EXISTS idx_landing_page_content_updated_by ON public.landing_page_content (updated_by);
CREATE INDEX IF NOT EXISTS idx_lead_assignment_settings_org_id ON public.lead_assignment_settings (org_id);
CREATE INDEX IF NOT EXISTS idx_lead_routing_log_lead_id ON public.lead_routing_log (lead_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_cards_lead_id ON public.loyalty_cards (lead_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_cards_program_id ON public.loyalty_cards (program_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_stamps_card_id ON public.loyalty_stamps (card_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_stamps_stamped_by ON public.loyalty_stamps (stamped_by);
CREATE INDEX IF NOT EXISTS idx_marketplace_apps_developer_profile_id ON public.marketplace_apps (developer_profile_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_lead_credits_lead_id ON public.marketplace_lead_credits (lead_id);
CREATE INDEX IF NOT EXISTS idx_neighborhood_boosts_org_id ON public.neighborhood_boosts (org_id);
CREATE INDEX IF NOT EXISTS idx_pipeline_stages_user_id ON public.pipeline_stages (user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_current_org_id ON public.profiles (current_org_id);
CREATE INDEX IF NOT EXISTS idx_profiles_profession_id ON public.profiles (profession_id);
CREATE INDEX IF NOT EXISTS idx_profiles_referred_by ON public.profiles (referred_by);
CREATE INDEX IF NOT EXISTS idx_projects_org_id ON public.projects (org_id);
CREATE INDEX IF NOT EXISTS idx_qr_campaigns_org_id ON public.qr_campaigns (org_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_lead_id ON public.qr_scans (lead_id);
CREATE INDEX IF NOT EXISTS idx_recurring_plans_job_id ON public.recurring_plans (job_id);
CREATE INDEX IF NOT EXISTS idx_recurring_plans_org_id ON public.recurring_plans (org_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred_user_id ON public.referrals (referred_user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_lead_id ON public.reviews (lead_id);
CREATE INDEX IF NOT EXISTS idx_reviews_project_id ON public.reviews (project_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_followups_lead_id ON public.scheduled_followups (lead_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_followups_step_id ON public.scheduled_followups (step_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_org_id ON public.social_accounts (org_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_user_id ON public.social_accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_social_campaigns_org_id ON public.social_campaigns (org_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_campaign_id ON public.social_posts (campaign_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_lead_id ON public.social_posts (lead_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_org_id ON public.social_posts (org_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_user_id ON public.social_posts (user_id);
CREATE INDEX IF NOT EXISTS idx_social_queue_slots_account_id ON public.social_queue_slots (account_id);
CREATE INDEX IF NOT EXISTS idx_tasks_booking_id ON public.tasks (booking_id);
DROP INDEX IF EXISTS public.idx_analytics_handle; -- same as idx_analytics_events_handle
DROP INDEX IF EXISTS public.idx_bookings_lead_id; -- same as idx_bookings_lead
DROP INDEX IF EXISTS public.idx_bookings_start; -- same as idx_bookings_datetime
DROP INDEX IF EXISTS public.idx_bookings_user_id; -- same as idx_bookings_user
DROP INDEX IF EXISTS public.idx_cards_user_id; -- same as cards_user_id_idx
DROP INDEX IF EXISTS public.idx_leads_stage_id; -- same as idx_leads_stage
DROP INDEX IF EXISTS public.idx_leads_user_id; -- same as idx_leads_user
DROP INDEX IF EXISTS public.idx_tasks_due_date; -- same as idx_tasks_due
DROP INDEX IF EXISTS public.idx_tasks_lead_id; -- same as idx_tasks_lead

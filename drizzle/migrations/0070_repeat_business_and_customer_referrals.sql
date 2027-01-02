ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS reminder_consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_consent_source text;

CREATE OR REPLACE FUNCTION public.guard_lead_reminder_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  -- Consent to reminders is the customer's to give: it is recorded by the server from the
  -- customer's own tick. A signed-in pro can switch it off, never on.
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.reminder_consent_at := NULL;
      NEW.reminder_consent_source := NULL;
    ELSIF NEW.reminder_consent_at IS NULL THEN
      NEW.reminder_consent_source := NULL;
    ELSE
      NEW.reminder_consent_at := OLD.reminder_consent_at;
      NEW.reminder_consent_source := OLD.reminder_consent_source;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_lead_reminder_consent ON public.leads;
CREATE TRIGGER trg_guard_lead_reminder_consent
  BEFORE INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_reminder_consent();

CREATE INDEX IF NOT EXISTS leads_reminder_consent_idx ON public.leads (user_id) WHERE reminder_consent_at IS NOT NULL;

ALTER TABLE public.booking_services
  ADD COLUMN IF NOT EXISTS reminder_months integer,
  ADD COLUMN IF NOT EXISTS reminder_message text;
ALTER TABLE public.booking_services
  ADD CONSTRAINT booking_services_reminder_months_range CHECK (reminder_months IS NULL OR (reminder_months BETWEEN 1 AND 36)),
  ADD CONSTRAINT booking_services_reminder_message_length CHECK (reminder_message IS NULL OR char_length(reminder_message) <= 600);

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS reminder_followup_id uuid REFERENCES public.scheduled_followups(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS bookings_reminder_followup_idx ON public.bookings (reminder_followup_id) WHERE reminder_followup_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS scheduled_followups_service_reminder_key
  ON public.scheduled_followups (booking_id) WHERE trigger_type = 'service_reminder' AND booking_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS scheduled_followups_service_reminder_owner_idx
  ON public.scheduled_followups (user_id, sent_at) WHERE trigger_type = 'service_reminder';

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS customer_referral_settings jsonb;

CREATE TABLE public.customer_referral_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lead_id)
);
CREATE INDEX customer_referral_codes_lead_idx ON public.customer_referral_codes (lead_id);
GRANT SELECT ON public.customer_referral_codes TO authenticated;
GRANT ALL ON public.customer_referral_codes TO service_role;
ALTER TABLE public.customer_referral_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros read their own customer referral codes" ON public.customer_referral_codes
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.customer_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_id uuid NOT NULL REFERENCES public.customer_referral_codes(id) ON DELETE CASCADE,
  referrer_lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  referred_lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  reward_text text NOT NULL,
  referrer_rewarded_at timestamptz,
  friend_rewarded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, referred_lead_id)
);
CREATE INDEX customer_referrals_owner_idx ON public.customer_referrals (user_id, created_at DESC);
CREATE INDEX customer_referrals_code_idx ON public.customer_referrals (code_id);
CREATE INDEX customer_referrals_referrer_idx ON public.customer_referrals (referrer_lead_id);
CREATE INDEX customer_referrals_referred_idx ON public.customer_referrals (referred_lead_id);
GRANT SELECT ON public.customer_referrals TO authenticated;
GRANT ALL ON public.customer_referrals TO service_role;
ALTER TABLE public.customer_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pros read their own customer referrals" ON public.customer_referrals
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
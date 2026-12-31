-- Same rule as 0039, applied to the remaining records that point at another record:
-- the record it names must belong to the same account. Existing rows are untouched.

DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.estimates;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.estimates
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.invoices;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.jobs;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.client_portal_tokens;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.client_portal_tokens
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.client_portal_messages;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.client_portal_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.loyalty_cards;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.loyalty_cards
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.reviews;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.social_posts;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.social_posts
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.quote_requests;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');
DROP TRIGGER IF EXISTS trg_a_guard_lead_owner ON public.qr_scans;
CREATE TRIGGER trg_a_guard_lead_owner BEFORE INSERT OR UPDATE ON public.qr_scans
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_owner('lead_id');

-- A payment can only be recorded against the account's own invoice.
CREATE OR REPLACE FUNCTION public.guard_payment_invoice_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.invoices WHERE id = NEW.invoice_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'That invoice belongs to another account' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.guard_payment_invoice_owner() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_a_guard_payment_invoice_owner ON public.invoice_payments;
CREATE TRIGGER trg_a_guard_payment_invoice_owner BEFORE INSERT OR UPDATE ON public.invoice_payments
  FOR EACH ROW EXECUTE FUNCTION public.guard_payment_invoice_owner();

-- A contact can only be handed to a teammate by the account that owns it.
ALTER POLICY "Users insert lead assignments" ON public.lead_assignments
  WITH CHECK (assigned_by = (SELECT auth.uid()) AND public.owns_lead((SELECT auth.uid()), lead_id));

-- 1. Client portal: a customer may only cancel their own booking.
CREATE OR REPLACE FUNCTION public.guard_client_booking_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated')
     AND auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status::text <> 'cancelled' THEN
      RAISE EXCEPTION 'Customers can only cancel a booking' USING ERRCODE = '42501';
    END IF;
    IF (to_jsonb(NEW) - 'status' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'updated_at') THEN
      RAISE EXCEPTION 'Customers can only cancel a booking' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_a_guard_client_booking_update ON public.bookings;
CREATE TRIGGER trg_a_guard_client_booking_update
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_client_booking_update();

DROP POLICY IF EXISTS "Clients can update own bookings" ON public.bookings;
CREATE POLICY "Clients can update own bookings" ON public.bookings
  FOR UPDATE TO authenticated
  USING (lead_id IN (SELECT leads.id FROM leads WHERE leads.email = (SELECT client_profiles.email FROM client_profiles WHERE client_profiles.user_id = (SELECT auth.uid()))))
  WITH CHECK (
    status = 'cancelled'::booking_status
    AND lead_id IN (SELECT leads.id FROM leads WHERE leads.email = (SELECT client_profiles.email FROM client_profiles WHERE client_profiles.user_id = (SELECT auth.uid())))
  );

-- 2. Teams: only an owner can grant, change or remove the owner role.
CREATE OR REPLACE FUNCTION public.guard_org_owner_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org uuid := COALESCE(NEW.org_id, OLD.org_id);
  v_touches_owner boolean;
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.org_id IS DISTINCT FROM OLD.org_id THEN
    RAISE EXCEPTION 'A team member cannot be moved to another team' USING ERRCODE = '42501';
  END IF;

  v_touches_owner :=
    (TG_OP IN ('INSERT', 'UPDATE') AND NEW.role::text = 'owner')
    OR (TG_OP IN ('UPDATE', 'DELETE') AND OLD.role::text = 'owner');

  IF NOT v_touches_owner THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- The team itself is being deleted: let its member rows go with it.
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = v_org) THEN
    RETURN OLD;
  END IF;

  -- A brand-new team: its creator becomes the first owner.
  IF TG_OP = 'INSERT' AND NEW.user_id = auth.uid()
     AND NOT EXISTS (SELECT 1 FROM public.organization_members m WHERE m.org_id = v_org) THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.organization_members m
    WHERE m.org_id = v_org AND m.user_id = auth.uid() AND m.role::text = 'owner'
  ) THEN
    RAISE EXCEPTION 'Only the team owner can change who is an owner' USING ERRCODE = '42501';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_org_owner_role() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_org_owner_role ON public.organization_members;
CREATE TRIGGER trg_guard_org_owner_role
  BEFORE INSERT OR UPDATE OR DELETE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_org_owner_role();

-- 3. Demo marker lookup is internal: only server-side code and other database functions call it.
REVOKE EXECUTE ON FUNCTION public.is_demo_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_demo_account(uuid) TO service_role;
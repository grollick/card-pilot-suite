ALTER TABLE public.business_reviews ALTER COLUMN is_approved SET DEFAULT false;

CREATE OR REPLACE FUNCTION public.guard_business_review_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Only browser callers are restricted; backend jobs keep full control.
  IF COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Forced rather than refused, so the review form published today keeps working.
    NEW.is_approved := false;
    RETURN NEW;
  END IF;

  -- UPDATE: the owner may approve or hide a review, never rewrite it.
  NEW.business_id   := OLD.business_id;
  NEW.booking_id    := OLD.booking_id;
  NEW.reviewer_name := OLD.reviewer_name;
  NEW.rating        := OLD.rating;
  NEW.review_text   := OLD.review_text;
  NEW.source        := OLD.source;
  NEW.created_at    := OLD.created_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_business_review_approval ON public.business_reviews;
CREATE TRIGGER trg_guard_business_review_approval
  BEFORE INSERT OR UPDATE ON public.business_reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_review_approval();

-- Owners read, approve and remove reviews of their own business, but cannot write them.
DROP POLICY IF EXISTS "Owners manage business reviews" ON public.business_reviews;

CREATE POLICY "Owners can view their business reviews" ON public.business_reviews
  FOR SELECT TO authenticated
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_user_id = auth.uid()));

CREATE POLICY "Owners can approve their business reviews" ON public.business_reviews
  FOR UPDATE TO authenticated
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_user_id = auth.uid()));

CREATE POLICY "Owners can remove their business reviews" ON public.business_reviews
  FOR DELETE TO authenticated
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_user_id = auth.uid()));
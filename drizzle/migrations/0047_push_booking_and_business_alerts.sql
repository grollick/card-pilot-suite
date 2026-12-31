CREATE FUNCTION public.guard_notification_update() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF COALESCE(auth.role(),'') IN ('anon','authenticated') AND (to_jsonb(NEW)-'is_read') IS DISTINCT FROM (to_jsonb(OLD)-'is_read') THEN
  RAISE EXCEPTION 'Only the read status can be changed.' USING errcode='42501';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_guard_notification_update BEFORE UPDATE ON public.business_notifications FOR EACH ROW EXECUTE FUNCTION public.guard_notification_update();

-- Pro alerts for status or time changes, regardless of which approved screen made the change.
CREATE FUNCTION public.push_booking_changed_for_pro() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cancel boolean;
BEGIN
 IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.start_datetime IS NOT DISTINCT FROM OLD.start_datetime AND NEW.end_datetime IS NOT DISTINCT FROM OLD.end_datetime THEN RETURN NEW; END IF;
 -- The customer-cancel path already saves this same alert in push_on_booking.
 IF NEW.status::text='cancelled' AND auth.uid() IS NOT NULL AND auth.uid() <> NEW.user_id THEN RETURN NEW; END IF;
 v_cancel := NEW.status::text='cancelled';
 PERFORM public.push_notify_pro(NEW.user_id,'booking_changed',
   CASE WHEN v_cancel THEN 'Booking cancelled' ELSE 'Booking changed' END,
   public.push_first_name(NEW.customer_name) || '. Tap to see the update.', '/app/bookings','booking',NEW.id);
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Booking push failed: %',SQLERRM; RETURN NEW;
END $$;
CREATE TRIGGER trg_push_booking_changed_for_pro AFTER UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.push_booking_changed_for_pro();

CREATE FUNCTION public.push_business_booking_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid;
BEGIN
 IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.booking_date IS NOT DISTINCT FROM OLD.booking_date AND NEW.booking_time IS NOT DISTINCT FROM OLD.booking_time THEN RETURN NEW; END IF;
 SELECT b.owner_user_id INTO v_user FROM public.businesses b WHERE b.id=NEW.business_id;
 PERFORM public.push_notify_pro(v_user,'booking_changed', CASE WHEN NEW.status='cancelled' THEN 'Booking cancelled' ELSE 'Booking changed' END,
  public.push_first_name(NEW.customer_name)||'. Tap to see the update.','/app/marketplace-hub?booking='||NEW.id,'booking',NEW.id);
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Business booking push failed: %',SQLERRM; RETURN NEW;
END $$;
CREATE TRIGGER trg_push_business_booking_changed AFTER UPDATE ON public.business_bookings FOR EACH ROW EXECUTE FUNCTION public.push_business_booking_changed();

CREATE FUNCTION public.push_business_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid;
BEGIN
 SELECT b.owner_user_id INTO v_user FROM public.businesses b WHERE b.id=NEW.business_id;
 PERFORM public.push_notify_pro(v_user,'new_review','New review from '||public.push_first_name(NEW.reviewer_name),
   'Tap to read and review it.','/app/marketplace-hub','review',NEW.id,'medium');
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Business review push failed: %',SQLERRM; RETURN NEW;
END $$;
CREATE TRIGGER trg_push_business_review AFTER INSERT ON public.business_reviews FOR EACH ROW EXECUTE FUNCTION public.push_business_review();
-- The create-booking function owns customer email for status changes and already queues
-- review-request after this update. The older database HTTP hook calls a non-existent
-- extensions.http_post function, which aborts the whole Completed status update.
-- Remove that duplicate hook; its standalone sender remains available for server use.
DROP TRIGGER IF EXISTS trg_booking_completed_review_request ON public.bookings;

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const migration = readFileSync("drizzle/migrations/0054_fix_completed_booking_review_request.sql", "utf8");
const createBooking = readFileSync("supabase/functions/create-booking/index.ts", "utf8");

describe("completed booking review requests", () => {
  it("removes the legacy database hook that aborted the status update", () => {
    expect(migration).toContain("DROP TRIGGER IF EXISTS trg_booking_completed_review_request ON public.bookings");
  });

  it("sends nothing from the status update itself: the database queues the request for the review booster", () => {
    expect(createBooking).not.toContain('status === "completed" ? "review-request"');
    const booster = readFileSync("drizzle/migrations/0069_review_booster_and_quote_cleanups.sql", "utf8");
    expect(booster).toContain("CREATE TRIGGER trg_queue_review_request AFTER UPDATE OF status ON public.bookings");
    // The new rule can never abort the status update the way the old hook did.
    expect(booster).toContain("RAISE WARNING 'queue_review_request failed: %', SQLERRM;");
  });
});

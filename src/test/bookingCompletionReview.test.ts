import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const migration = readFileSync("drizzle/migrations/0054_fix_completed_booking_review_request.sql", "utf8");
const createBooking = readFileSync("supabase/functions/create-booking/index.ts", "utf8");

describe("completed booking review requests", () => {
  it("removes the legacy database hook that aborted the status update", () => {
    expect(migration).toContain("DROP TRIGGER IF EXISTS trg_booking_completed_review_request ON public.bookings");
  });

  it("queues the review request after the booking status is updated", () => {
    // The status update (it may carry "deposit received" with it).
    const updateAt = createBooking.indexOf('const { error: updErr } = await client.from("bookings")');
    const reviewAt = createBooking.indexOf('status === "completed" ? "review-request"');
    const queueAt = createBooking.indexOf("emailQueued = await queueCustomerEmail");
    expect(updateAt).toBeGreaterThan(-1);
    expect(reviewAt).toBeGreaterThan(updateAt);
    expect(queueAt).toBeGreaterThan(reviewAt);
  });
});

import { describe, it, expect } from "vitest";
import { localToday, receiptDate } from "@/lib/receiptDate";
import { cleanReceiptDate, latestToday } from "../../supabase/functions/scan-receipt/logic";

const today = "2026-12-21";

describe("scanned receipt date on the screen", () => {
  it("keeps a clear past date", () => {
    expect(receiptDate("2026-12-18", today)).toBe("2026-12-18");
    expect(receiptDate(today, today)).toBe(today);
  });
  it("uses today when no date was found", () => {
    for (const v of [null, undefined, "", "unknown", "12/31", "2026-13-40", "2026-02-30"]) expect(receiptDate(v, today)).toBe(today);
  });
  it("never fills a future date", () => {
    expect(receiptDate("2026-12-31", today)).toBe(today);
    expect(receiptDate("2027-01-01", today)).toBe(today);
  });
  it("today is the date where the user is, not the UTC date", () => {
    // 9:30 pm on 21 Dec on the device is still 21 Dec, even though UTC may already be 22 Dec.
    expect(localToday(new Date(2026, 11, 21, 21, 30))).toBe("2026-12-21");
  });
});

describe("scanned receipt date on the server", () => {
  it("returns null instead of a guessed or future date", () => {
    expect(cleanReceiptDate("2026-12-31", today)).toBeNull();
    expect(cleanReceiptDate(null, today)).toBeNull();
    expect(cleanReceiptDate("Dec 31", today)).toBeNull();
    expect(cleanReceiptDate("2026-11-30", today)).toBe("2026-11-30");
  });
  it("without the user's date, allows no later than the latest day anywhere", () => {
    expect(latestToday(new Date("2026-12-21T17:00:00Z"))).toBe("2026-12-22");
  });
});

import { describe, it, expect } from "vitest";
import { betaBadge } from "@/lib/betaBadge";

const now = new Date("2026-11-27T20:50:00Z");
describe("beta badge", () => {
  it("has no countdown without an end date", () => expect(betaBadge(null, true, now)).toEqual({ daysLeft: null }));
  it("has no countdown more than one year away", () => expect(betaBadge("2099-12-31T00:00:00Z", true, now)).toEqual({ daysLeft: null }));
  it("keeps a short countdown", () => expect(betaBadge("2026-12-04T20:50:00Z", true, now)).toEqual({ daysLeft: 7 }));
  it("keeps the countdown exactly one year away", () => expect(betaBadge("2027-11-27T20:50:00Z", true, now)).toEqual({ daysLeft: 365 }));
  it("does not show expired or inactive beta", () => {
    expect(betaBadge("2026-11-26T20:50:00Z", true, now)).toBeNull();
    expect(betaBadge(null, false, now)).toBeNull();
  });
});
import { describe, it, expect } from "vitest";
import { shouldShowWelcomePopup } from "@/lib/firstVisitPopup";

const fresh = { onDashboard: true, onboardingCompleted: true, tourCompleted: false, dismissed: false, hasActivity: false, shownThisVisit: false };

describe("welcome pop-ups for a brand-new pro", () => {
  it("shows one on the first dashboard visit", () => {
    expect(shouldShowWelcomePopup(fresh)).toBe(true);
  });
  it("does not show a second one on the same visit", () => {
    expect(shouldShowWelcomePopup({ ...fresh, shownThisVisit: true })).toBe(false);
  });
  it("shows the next one on a later visit, until the tour is done", () => {
    expect(shouldShowWelcomePopup({ ...fresh, shownThisVisit: false })).toBe(true);
    expect(shouldShowWelcomePopup({ ...fresh, tourCompleted: true })).toBe(false);
  });
});

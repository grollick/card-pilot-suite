import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { factualAbout, factualTagline, hasUnsupportedClaim, keepFactual } from "@/lib/factualCopy";
import { enforceFactualSetup } from "../../supabase/functions/ai-onboarding-setup/enforce";
import { PROGRESS_STEPS, STEP_PHOTO, progressFor } from "@/modules/onboarding/lib/progress";
import { hasSharedCard, markCardShared } from "@/lib/cardShared";

describe("card text stays factual", () => {
  it.each([
    "Always on time, every time",
    "Upfront pricing with no surprises",
    "Fast, clean plumbing — guaranteed",
    "We go where others won't go",
    "15 years in business",
    "Licensed and insured",
    "Top-rated plumber",
  ])("flags an invented promise: %s", (text) => {
    expect(hasUnsupportedClaim(text)).toBe(true);
  });

  it("keeps plain facts about trade, services and area", () => {
    expect(hasUnsupportedClaim("Drain cleaning, leak repairs and water heater installs in Dryden.")).toBe(false);
    expect(keepFactual("Plumbing repairs and installs", "x")).toBe("Plumbing repairs and installs");
  });

  it("replaces a promise with trade, services and area only", () => {
    const facts = { profession: "Plumber", company: "Kowalski Plumbing", city: "Dryden", services: ["Leak repair", "Drain cleaning"] };
    expect(keepFactual("Upfront pricing, guaranteed", factualTagline(facts))).toBe("Plumber in Dryden");
    const about = factualAbout(facts);
    expect(about).toBe("Kowalski Plumbing offers plumber services in Dryden, including Leak repair, Drain cleaning. Get in touch to ask about your job.");
    expect(hasUnsupportedClaim(about)).toBe(false);
  });

  it("cleans every written field the AI returns", () => {
    const out = enforceFactualSetup({
      tagline: "On time. Upfront pricing. Guaranteed.",
      bio: "Licensed plumber with 20 years of experience.",
      about: "Leak repairs and drain cleaning for homes.",
      marketplace_summary: "Top-rated plumber.",
      cta_text: "Get a Free Quote",
      services: [{ name: "Leak repair", description: "Same-day fixes" }, { name: "Drain cleaning", description: "Clears blocked drains" }],
    }, { profession: "Plumber", company: "Kowalski Plumbing" });
    expect(out.tagline).toBe("Plumber services");
    expect(out.about).toBe("Leak repairs and drain cleaning for homes.");
    expect(out.cta_text).toBe("Request a quote");
    expect(out.services.map((s: { description: string }) => s.description)).toEqual(["", "Clears blocked drains"]);
    for (const text of [out.tagline, out.bio, out.about, out.marketplace_summary, out.cta_text]) {
      expect(hasUnsupportedClaim(text)).toBe(false);
    }
  });

  it("uses the same rules in the app and on the server", () => {
    expect(readFileSync("supabase/functions/ai-onboarding-setup/factualCopy.ts", "utf8"))
      .toBe(readFileSync("src/lib/factualCopy.ts", "utf8"));
  });
});

describe("setup progress bar", () => {
  it("has one segment per step the pro sees, with the photo step after the name", () => {
    expect(PROGRESS_STEPS).toEqual([1, 2, STEP_PHOTO, 3, 4, 5, 6]);
    expect(progressFor(1)).toEqual({ show: true, index: 0, total: 7 });
    expect(progressFor(STEP_PHOTO)).toEqual({ show: true, index: 2, total: 7 });
    expect(progressFor(6)).toEqual({ show: true, index: 6, total: 7 });
  });
  it("is hidden on the welcome and finished screens", () => {
    expect(progressFor(0).show).toBe(false);
    expect(progressFor(7).show).toBe(false);
  });
});

describe("share step ticks itself off", () => {
  beforeEach(() => window.localStorage.clear());
  it("is not ticked until this pro shares, then stays ticked for them only", () => {
    expect(hasSharedCard("pro-1")).toBe(false);
    markCardShared("pro-1");
    expect(hasSharedCard("pro-1")).toBe(true);
    expect(hasSharedCard("pro-2")).toBe(false);
  });
});

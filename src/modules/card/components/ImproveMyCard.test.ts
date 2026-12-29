import { describe, expect, it } from "vitest";
import { analyzeCard, scoreCard, ISSUE_POINTS } from "./ImproveMyCard";
import { shouldCelebrate, sectionIconFor } from "./editorFx";
import type { CardSection } from "@/hooks/useCard";

const section = (id: string, content: Record<string, unknown>): CardSection => ({ id, label: id, enabled: true, content });
describe("card improvements reflect current content", () => {
  it("flags enabled but empty testimonials and gallery", () => {
    const issues = analyzeCard([section("testimonials", { testimonials: [] }), section("gallery", { images: [] })], {}, "photo", "cover");
    expect(issues.map(i => i.id)).toEqual(expect.arrayContaining(["testimonials-disabled", "gallery-empty"]));
  });
  it("does not count blank entries as completed", () => {
    const issues = analyzeCard([section("testimonials", { testimonials: [{ name: "", text: "" }] }), section("gallery", { images: [{ url: " " }] })], {}, "photo", "cover");
    expect(issues.map(i => i.id)).toEqual(expect.arrayContaining(["testimonials-disabled", "gallery-empty"]));
  });
  it("clears issues only when real content is present", () => {
    const issues = analyzeCard([section("testimonials", { testimonials: [{ name: "Example customer", text: "Example review" }] }), section("gallery", { images: [{ url: "/example.jpg" }] })], {}, "photo", "cover");
    expect(issues.map(i => i.id)).not.toContain("testimonials-disabled");
    expect(issues.map(i => i.id)).not.toContain("gallery-empty");
  });
  it("uses the current avatar rather than an old saved profile photo", () => {
    expect(analyzeCard([], { avatar_url: "old-photo" }, null, "cover").map(i => i.id)).toContain("no-avatar");
  });
});

describe("card score and the points on each tip", () => {
  it("adds exactly a tip's points when that tip is fixed", () => {
    const sections = [section("about", { text: "" }), section("services", { items: [] })];
    const before = analyzeCard(sections, {}, null, null);
    const after = analyzeCard(sections, {}, "photo", null);
    const fixed = before.find((i) => i.id === "no-avatar")!;
    expect(scoreCard(after) - scoreCard(before)).toBe(ISSUE_POINTS[fixed.priority]);
  });
  it("never needs clamping, so the points always add up to 100", () => {
    const worst = analyzeCard([section("hero", {})], {}, null, null);
    const total = worst.reduce((sum, i) => sum + ISSUE_POINTS[i.priority], 0);
    expect(total).toBeLessThanOrEqual(100);
    expect(scoreCard(worst)).toBe(100 - total);
    expect(scoreCard([])).toBe(100);
  });
});

describe("the card-complete celebration", () => {
  it("plays when the pro lifts the score to 100 for the first time", () => {
    expect(shouldCelebrate({ before: 96, score: 100, seen: false, touched: true })).toBe(true);
  });
  it("never plays on page load, even when the card is already at 100", () => {
    expect(shouldCelebrate({ before: null, score: 100, seen: false, touched: false })).toBe(false);
    expect(shouldCelebrate({ before: 85, score: 100, seen: false, touched: false })).toBe(false);
  });
  it("plays only once per card, and only at 100", () => {
    expect(shouldCelebrate({ before: 96, score: 100, seen: true, touched: true })).toBe(false);
    expect(shouldCelebrate({ before: 92, score: 96, seen: false, touched: true })).toBe(false);
  });
});

describe("section icons", () => {
  it("gives a duplicated section its original icon and unknown ones a fallback", () => {
    expect(sectionIconFor("about_copy_1767000000000")).toBe(sectionIconFor("about"));
    expect(sectionIconFor("something_new")).toBeTruthy();
    expect(sectionIconFor("something_new")).not.toBe(sectionIconFor("about"));
  });
});

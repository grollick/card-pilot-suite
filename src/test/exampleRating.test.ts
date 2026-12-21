import { describe, expect, it } from "vitest";
import { starFill } from "@/modules/landing/components/ExampleRating";
import { HERO_PERSONAS } from "@/modules/landing/components/HeroPhoneAnimation";
import { DEMO_CARDS } from "@/lib/demoCards";

describe("example ratings", () => {
  it("fills four stars and part of the fifth for a 4.7", () => {
    expect([0, 1, 2, 3].map((i) => starFill(4.7, i))).toEqual([1, 1, 1, 1]);
    expect(starFill(4.7, 4)).toBeCloseTo(0.7);
  });

  it("every example sits between 4.7 and 4.9, and they are not all the same", () => {
    for (const ratings of [HERO_PERSONAS.map((p) => p.rating), DEMO_CARDS.map((c) => c.rating)]) {
      ratings.forEach((r) => { expect(r).toBeGreaterThanOrEqual(4.7); expect(r).toBeLessThanOrEqual(4.9); });
      expect(new Set(ratings).size).toBeGreaterThan(1);
    }
  });

  it("the same example person has the same rating on the phone and on the demo cards", () => {
    for (const card of DEMO_CARDS) {
      const persona = HERO_PERSONAS.find((p) => p.name === card.name);
      if (persona) expect(card.rating).toBe(persona.rating);
    }
  });
});

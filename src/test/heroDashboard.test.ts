import { describe, expect, it } from "vitest";
import { ESTIMATE_EXAMPLE, HERO_PERSONAS, INVOICE_EXAMPLE } from "@/modules/landing/components/HeroPhoneAnimation";
import { DASHBOARD_EXAMPLES, accentFor, dashboardFor, screenFor, weekFor } from "@/modules/landing/components/HeroDashboardMockup";

const at = (company: string, stage: string) => dashboardFor({ personaIndex: HERO_PERSONAS.findIndex((p) => p.company === company), stage });

describe("hero dashboard follows the phone", () => {
  it("shows the same business as the phone, and reacts to a stage that phone really reaches", () => {
    expect(DASHBOARD_EXAMPLES.map((d) => d.business)).toEqual(HERO_PERSONAS.map((p) => p.company));
    DASHBOARD_EXAMPLES.forEach((d, i) => expect(HERO_PERSONAS[i].stages).toContain(d.resultStage));
  });

  it("does not change before the phone reaches its result", () => {
    HERO_PERSONAS.forEach((p, personaIndex) => {
      const idle = dashboardFor({ personaIndex, stage: "idle" });
      for (const stage of p.stages.filter((s) => s !== DASHBOARD_EXAMPLES[personaIndex].resultStage)) {
        expect(dashboardFor({ personaIndex, stage })).toBe(idle);
      }
    });
  });

  it("a quote request adds a contact to New, one more new lead and an activity row", () => {
    const before = at("Reynolds Construction", "form");
    const after = at("Reynolds Construction", "crm");
    expect(after.stats.leads).toBe(before.stats.leads + 1);
    expect(after.pipeline.New[0].name).toBe("Sarah W.");
    expect(after.activity[0].text).toBe("New lead from your card");
  });

  it("a confirmed booking appears in Today and adds a booked job", () => {
    for (const [company, stage, time] of [["Fresh Cuts Studio", "booked", "10:30 AM"], ["Carter Auto Group", "test-drive-booked", "2:00 PM"]]) {
      const before = at(company, "idle");
      const after = at(company, stage);
      expect(after.stats.jobs).toBe(before.stats.jobs + 1);
      expect(after.today.map((b) => b.time)).toContain(time);
      expect(after.today.length).toBeLessThanOrEqual(3);
    }
  });

  it("a payment raises Paid this month by the invoice amount", () => {
    const after = at("Glow Hair Studio", "paid");
    expect(after.stats.paid).toBe(at("Glow Hair Studio", "invoice").stats.paid + 110);
    expect(INVOICE_EXAMPLE.total).toBe(110);
    expect(after.activity[0].text).toBe("Invoice paid · $110");
  });

  it("an accepted marketplace job appears in Quoted with a Marketplace tag", () => {
    expect(at("Nguyen Landscaping", "job-accepted").pipeline.Quoted[0]).toMatchObject({ tag: "Marketplace" });
  });

  it("an approved estimate moves from Quoted to Won and leaves Estimates out", () => {
    const before = at("Chen Realty Group", "estimate");
    const after = at("Chen Realty Group", "estimate-approved");
    expect(before.pipeline.Quoted.map((c) => c.name)).toContain("Kim L.");
    expect(after.pipeline.Quoted.map((c) => c.name)).not.toContain("Kim L.");
    expect(after.pipeline.Won[0]).toMatchObject({ name: "Kim L.", tag: "Approved" });
    expect(after.stats.estimatesOut).toBe(before.stats.estimatesOut - 1836);
    expect(ESTIMATE_EXAMPLE).toMatchObject({ subtotal: 1700, tax: 136, total: 1836, amount: "$1,836" });
  });

  it("shows the app screen that matches the phone, and the overview otherwise", () => {
    const screen = (stage: string) => screenFor({ personaIndex: 0, stage });
    expect(screenFor(null)).toBe("overview");
    for (const stage of ["idle", "tap", "form", "submitted", "crm"]) expect(screen(stage)).toBe("overview");
    for (const stage of ["booking", "booked", "test-drive-form", "test-drive-booked"]) expect(screen(stage)).toBe("calendar");
    for (const stage of ["job-request", "job-accepted"]) expect(screen(stage)).toBe("marketplace");
    for (const stage of ["estimate", "estimate-approved"]) expect(screen(stage)).toBe("estimate");
    for (const stage of ["invoice", "paid"]) expect(screen(stage)).toBe("invoice");
  });

  it("the calendar week always adds up to the Jobs booked this week tile, before and after a booking", () => {
    for (const [company, stage] of [["Fresh Cuts Studio", "booking"], ["Fresh Cuts Studio", "booked"], ["Carter Auto Group", "test-drive-booked"]]) {
      const view = at(company, stage);
      const week = weekFor(view);
      expect(week.reduce((sum, d) => sum + d.count, 0)).toBe(view.stats.jobs);
      week.forEach((d) => expect(d.blocks.length + d.more).toBe(d.count));
    }
    expect(weekFor(at("Fresh Cuts Studio", "booked")).find((d) => d.isToday)?.blocks.map((b) => b.time)).toContain("10:30 AM");
  });

  it("the tablet takes each business's own colour from the phone, and none of them is green", () => {
    HERO_PERSONAS.forEach((persona, i) => {
      expect(accentFor(i)).toBe(persona.accentHsl);
      const hue = Number(persona.accentHsl.split(",")[0]);
      expect(hue < 70 || hue > 195).toBe(true);
    });
    expect(new Set(HERO_PERSONAS.map((_, i) => accentFor(i))).size).toBeGreaterThanOrEqual(5);
  });
});

import { describe, expect, it } from "vitest";
import { HERO_PERSONAS } from "@/modules/landing/components/HeroPhoneAnimation";
import { DASHBOARD_EXAMPLES, dashboardFor } from "@/modules/landing/components/HeroDashboardMockup";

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
    expect(after.stats.paid).toBe(at("Glow Hair Studio", "invoice").stats.paid + 65);
    expect(after.activity[0].text).toBe("Invoice paid · $65");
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
    expect(after.stats.estimatesOut).toBe(before.stats.estimatesOut - 1850);
  });
});

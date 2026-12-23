import { describe, expect, it } from "vitest";
import { resolveGrowthCoachProfile } from "../../supabase/functions/growth-coach/logic";

describe("Growth Coach profile access", () => {
  it.each([
    ["growth", "Plumber"],
    ["pro", "Electrician"],
    ["agency", "Cleaner"],
  ])("keeps the saved paid plan %s and linked profession", (plan, profession) => {
    expect(resolveGrowthCoachProfile({ plan, professions: { name: profession } }, null)).toEqual({
      planKey: plan,
      profession,
    });
  });

  it("does not turn a failed profile lookup into a Free-plan request", () => {
    expect(resolveGrowthCoachProfile(null, { message: "profile lookup failed" })).toBeNull();
    expect(resolveGrowthCoachProfile(null, null)).toBeNull();
  });
});

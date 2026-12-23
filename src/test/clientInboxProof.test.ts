import { describe, expect, it } from "vitest";
import { inboxProven } from "../../supabase/functions/client-auth/logic";

describe("customer email proof", () => {
  const t = 1_800_000_000; // seconds
  it("an emailed sign-in link proves the address", () => {
    expect(inboxProven([{ method: "otp", timestamp: t }], null)).toBe(true);
    expect(inboxProven([{ method: "magiclink", timestamp: t }], null)).toBe(true);
  });
  it("a password or provider sign-in does not", () => {
    expect(inboxProven([{ method: "password", timestamp: t }], null)).toBe(false);
    expect(inboxProven([{ method: "oauth", timestamp: t }], null)).toBe(false);
    expect(inboxProven(undefined, null)).toBe(false);
    expect(inboxProven([], null)).toBe(false);
  });
  it("an address changed after the sign-in is not proven by it", () => {
    const after = new Date((t + 60) * 1000).toISOString();
    const before = new Date((t - 60) * 1000).toISOString();
    expect(inboxProven([{ method: "otp", timestamp: t }], after)).toBe(false);
    expect(inboxProven([{ method: "otp", timestamp: t }], before)).toBe(true);
    expect(inboxProven([{ method: "otp" }], before)).toBe(false);
    expect(inboxProven([{ method: "otp", timestamp: t }], "not a date")).toBe(false);
  });
});

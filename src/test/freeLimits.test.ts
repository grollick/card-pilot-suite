import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import {
  contactBlocked, serviceBlocked, freeLimitMessage, isByHandSource,
  FREE_CONTACT_LIMIT, FREE_SERVICE_LIMIT, FREE_CONTACT_MESSAGE, FREE_SERVICE_MESSAGE,
} from "@/lib/freeLimits";
import { tierOf } from "@/lib/planTiers";
import { PLAN_CONFIGS } from "@/modules/billing/config/planLimits";

const over = { count: 25 };

describe("Free limits", () => {
  it("are 20 contacts and 3 services, matching the plan table", () => {
    expect(FREE_CONTACT_LIMIT).toBe(20);
    expect(FREE_SERVICE_LIMIT).toBe(3);
    expect(PLAN_CONFIGS.free.limits.contacts).toBe(FREE_CONTACT_LIMIT);
    expect(PLAN_CONFIGS.free.limits.services).toBe(FREE_SERVICE_LIMIT);
    expect(FREE_CONTACT_MESSAGE).toBe("Free includes 20 contacts. Upgrade to add more.");
    expect(FREE_SERVICE_MESSAGE).toBe("Free includes 3 services. Upgrade to add more.");
  });

  it("a customer lead over the limit is always saved", () => {
    for (const source of ["card_form", "booking", "marketplace", "referral", "other", undefined]) {
      // Not added by the owner (customer form, booking page, marketplace)...
      expect(contactBlocked({ tier: "free", addedByOwner: false, source, ...over })).toBe(false);
      // ...and even when the owner is signed in while the form is filled in.
      expect(contactBlocked({ tier: "free", addedByOwner: true, source, ...over })).toBe(false);
    }
    expect(contactBlocked({ tier: "free", addedByOwner: false, source: "business_card", ...over })).toBe(false);
  });

  it("a contact added by hand over the limit is refused", () => {
    for (const source of ["manual", "import", "business_card"]) {
      expect(isByHandSource(source)).toBe(true);
      expect(contactBlocked({ tier: "free", addedByOwner: true, source, count: 20 })).toBe(true);
      expect(contactBlocked({ tier: "free", addedByOwner: true, source, count: 19 })).toBe(false);
    }
    expect(contactBlocked({ tier: tierOf("starter"), addedByOwner: true, source: "manual", ...over })).toBe(true);
    expect(contactBlocked({ tier: tierOf(null), addedByOwner: true, source: "manual", ...over })).toBe(true);
  });

  it("scanning the card of someone already in the list is not refused", () => {
    expect(contactBlocked({ tier: "free", addedByOwner: true, source: "business_card", isExisting: true, ...over })).toBe(false);
  });

  it("a paid plan is not limited", () => {
    for (const key of ["growth", "pro", "pro_plus", "business", "agency"]) {
      expect(contactBlocked({ tier: tierOf(key), addedByOwner: true, source: "manual", count: 5000 })).toBe(false);
      expect(serviceBlocked({ tier: tierOf(key), count: 500 })).toBe(false);
    }
  });

  it("a fourth service on Free is refused", () => {
    expect(serviceBlocked({ tier: "free", count: 2 })).toBe(false);
    expect(serviceBlocked({ tier: "free", count: 3 })).toBe(true);
    expect(serviceBlocked({ tier: "free", count: 4 })).toBe(true);
  });

  it("recognises the server's refusal", () => {
    expect(freeLimitMessage(new Error("Free includes 20 contacts. Upgrade to add more."))).toBe(FREE_CONTACT_MESSAGE);
    expect(freeLimitMessage({ message: "Free includes 3 services. Upgrade to add more." })).toBe(FREE_SERVICE_MESSAGE);
    expect(freeLimitMessage(new Error("duplicate key"))).toBeNull();
  });
});

describe("app and server agree", () => {
  it("the limit rules are the same file on both sides", () => {
    expect(readFileSync("src/lib/freeLimits.ts", "utf8")).toBe(readFileSync("supabase/functions/_shared/freeLimits.ts", "utf8"));
  });

  const dir = "drizzle/migrations";
  const file = readdirSync(dir).find((f) => f.endsWith("_free_contact_and_service_limits.sql"))!;
  const sql = readFileSync(`${dir}/${file}`, "utf8");

  it("the database uses the same numbers and messages", () => {
    expect(sql).toContain(`v_limit int := ${FREE_CONTACT_LIMIT};`);
    expect(sql).toContain(`v_limit int := ${FREE_SERVICE_LIMIT};`);
    expect(sql).toContain(`'${FREE_CONTACT_MESSAGE}'`);
    expect(sql).toContain(`'${FREE_SERVICE_MESSAGE}'`);
  });

  it("the database treats exactly the paid keys as paid (free and starter are Free)", () => {
    const list = sql.match(/NOT IN \(([^)]*)\)/)![1].split(",").map((k) => k.trim().replace(/'/g, ""));
    for (const key of list) expect(tierOf(key), key).not.toBe("free");
    for (const key of ["free", "starter", "", "unknown"]) {
      expect(tierOf(key)).toBe("free");
      expect(list).not.toContain(key);
    }
    expect(list.sort()).toEqual(["agency", "business", "growth", "pro", "pro_plus"]);
  });

  it("customer leads skip the database limit: only the signed-in owner's own direct add is checked", () => {
    const contact = sql.slice(sql.indexOf("FUNCTION public.check_contact_limit"), sql.indexOf("FUNCTION public.check_service_limit"));
    expect(contact).toContain("auth.uid() IS NULL OR auth.uid() <> NEW.user_id OR pg_trigger_depth() > 1");
    expect(sql).not.toContain("check_booking_limit");
  });
});

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import { cleanVisitorMeta } from "../../supabase/functions/track-card-view/meta";
import {
  MIN_BUSINESSES, MIN_BUSINESSES_PER_SERVICE, businessCount, enoughBusinesses, sharedServices,
} from "../../supabase/functions/industry-insights/privacy";
import { AB_VARIANT_PUBLIC_COLUMNS } from "@/hooks/useABTest";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const sql = read("drizzle/migrations/0051_scan_fixes_round_three.sql");
const fn = (p: string) => read(`supabase/functions/${p}`);

describe("card view details", () => {
  it("keeps only the known visitor details and drops anything else a caller sends", () => {
    const out = cleanVisitorMeta({
      referrer: "https://example.com/page", utm_source: "facebook", language: "en-CA", screen: "390x844",
      user_agent: "Mozilla/5.0", city: "Fake City", ip_hash: "abc", device_type: "Spoofed", anything: { nested: true },
    });
    expect(Object.keys(out).sort()).toEqual(
      ["language", "referrer", "screen", "user_agent", "utm_campaign", "utm_medium", "utm_source"]);
    expect(out.utm_source).toBe("facebook");
    expect(out.screen).toBe("390x844");
  });
  it("refuses wrong types, odd links and oversize text", () => {
    const out = cleanVisitorMeta({ referrer: "javascript:alert(1)", screen: "<b>", utm_source: 42, user_agent: "x".repeat(5000) });
    expect(out.referrer).toBeNull();
    expect(out.screen).toBeNull();
    expect(out.utm_source).toBeNull();
    expect(out.user_agent).toHaveLength(400);
  });
  it.each([null, undefined, "text", 7, ["a"]])("treats %s as no details", (meta) => {
    expect(Object.values(cleanVisitorMeta(meta)).every((v) => v === null)).toBe(true);
  });
  it("the function saves the cleaned details, never the raw request", () => {
    const src = fn("track-card-view/index.ts");
    expect(src).toContain("cleanVisitorMeta(body?.meta)");
    expect(src).not.toMatch(/const \{ handle, meta \} = body/);
  });
});

describe("industry numbers need enough different businesses", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ user_id: `u${i}` }));
  it("needs five businesses for prices and rates", () => {
    expect(MIN_BUSINESSES).toBe(5);
    expect(enoughBusinesses(rows(4))).toBe(false);
    expect(enoughBusinesses(rows(5))).toBe(true);
  });
  it("counts a business once however many rows it has", () => {
    const one = Array.from({ length: 40 }, () => ({ user_id: "same" }));
    expect(businessCount(one)).toBe(1);
    expect(enoughBusinesses(one)).toBe(false);
  });
  it("shows a service name only when three businesses offer it", () => {
    expect(MIN_BUSINESSES_PER_SERVICE).toBe(3);
    const list = sharedServices([
      { user_id: "a", name: "Lawn care" }, { user_id: "b", name: "lawn care" }, { user_id: "c", name: "Lawn care " },
      { user_id: "a", name: "Joe's Signature Deck" }, { user_id: "a", name: "Joe's Signature Deck" },
      { user_id: "a", name: "Snow removal" }, { user_id: "b", name: "Snow removal" },
    ]);
    expect(list).toEqual([{ name: "Lawn care", count: 3 }]);
  });
  it("the function checks the businesses behind the numbers and leaves out example and suspended accounts", () => {
    const src = fn("industry-insights/index.ts");
    expect(src).toMatch(/!enoughBusinesses\(pricedEstimates\) \|\| !enoughBusinesses\(leads\) \|\| !enoughBusinesses\(bookings\)/);
    expect(src).toContain('.not("is_demo", "is", true)');
    expect(src).toContain('.not("is_suspended", "is", true)');
    expect(src).toContain("sharedServices(services)");
  });
});

describe("notification sender", () => {
  const src = fn("push-dispatch/index.ts");
  it("refuses any call without a valid one-time ticket before doing any work", () => {
    expect(src).toContain("x-dispatch-ticket");
    expect(src.indexOf("Unauthorized")).toBeLessThan(src.indexOf("dispatch(client)"));
    expect(src).toMatch(/update\(\{ dispatch_ticket: null \}\)/);
  });
  it("the database sends the ticket and only for rows it just queued", () => {
    expect(sql).toMatch(/REFERENCING NEW TABLE AS new_rows/);
    expect(sql).toContain("'x-dispatch-ticket', v_ticket::text");
  });
});

describe("admin and booking checks", () => {
  it("platform invites need an admin who is not suspended", () => {
    const src = fn("platform-invite/index.ts");
    expect(src).toContain("isActiveAdmin(client, authData.user.id, ['admin', 'founder'])");
    expect(src).not.toMatch(/from\('user_roles'\)/);
  });
  it("a pro booking their own card never counts as a customer booking", () => {
    const src = fn("create-booking/index.ts");
    expect(src).toContain("const selfBooked = booker?.user?.id === userId;");
    expect(src).toContain("from_customer: !selfBooked");
    expect(src).not.toMatch(/from_customer: true/);
  });
});

describe("database rules", () => {
  it("a booking's service must belong to the same account when it is changed", () => {
    expect(sql).toMatch(/CREATE TRIGGER trg_a_guard_booking_service BEFORE UPDATE ON public\.bookings/);
    expect(sql).toMatch(/s\.id = NEW\.service_id AND s\.user_id = NEW\.user_id/);
  });
  it("an app review's date is the server's on insert and update", () => {
    expect(sql).toMatch(/BEFORE INSERT OR UPDATE ON public\.app_reviews/);
    expect(sql).toContain("NEW.created_at := now();");
    expect(sql).toContain("NEW.created_at := OLD.created_at;");
  });
  it("a suspended creator cannot read an organization", () => {
    expect(sql).toMatch(/NOT public\.org_has_members\(id\)\s+AND NOT public\.is_account_suspended/);
  });
  it("page-test counts are not readable by visitors, and the browser asks only for the wording", () => {
    expect(sql).toContain("REVOKE SELECT ON public.ab_test_variants FROM PUBLIC, anon, authenticated;");
    const granted = sql.match(/GRANT SELECT \(([^)]+)\)\s+ON public\.ab_test_variants/)![1];
    for (const secret of ["views", "clicks", "signups"]) {
      expect(granted).not.toMatch(new RegExp(`\\b${secret}\\b`));
      expect(AB_VARIANT_PUBLIC_COLUMNS).not.toMatch(new RegExp(`\\b${secret}\\b`));
    }
    for (const col of AB_VARIANT_PUBLIC_COLUMNS.split(",").map((c) => c.trim())) expect(granted).toMatch(new RegExp(`\\b${col}\\b`));
    expect(sql).toMatch(/get_ab_variant_stats[\s\S]+public\.has_role\(auth\.uid\(\), 'admin'\)/);
    const hook = read("src/hooks/useABTest.ts");
    expect(hook).not.toMatch(/from\("ab_test_variants"\)\s*\.select\("\*"\)/);
    expect(hook).toContain('rpc("get_ab_variant_stats"');
  });
  it("a customer account sees services only while the pro's card is live", () => {
    expect(sql).toMatch(/"Clients can view linked business services"[\s\S]+public\.account_has_public_card\(user_id\)\s+AND NOT public\.is_account_suspended\(user_id\)/);
  });
  it("jobs booked leaves out bookings made with the pro's own email or phone", () => {
    expect(sql).toMatch(/lower\(b\.customer_email\) <> lower\(p\.email\)/);
    expect(sql).toMatch(/b\.customer_phone <> p\.phone/);
  });
});

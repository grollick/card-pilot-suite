import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { publicIp } from "../../supabase/functions/track-card-view/ip";
import { clientRedirectBase } from "../../supabase/functions/client-auth/redirect";
import { buildCustomerPayload } from "../../supabase/functions/estimate-share/logic";

const sql = readFileSync(resolve(__dirname, "../../drizzle/migrations/0023_security_fixes_roles_boosts_reviews_bookings.sql"), "utf8");

describe("card view location lookup only ever uses a real public IP address", () => {
  it.each(["8.8.8.8", "203.0.113.7", "2001:4860:4860::8888"])("accepts %s", (ip) => expect(publicIp(ip)).toBe(ip));
  it.each([
    "", "unknown", "127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "999.1.1.1",
    "8.8.8.8/../admin", "evil.com", "8.8.8.8?x=1", "::1", "fe80::1", "fd00::1", "1.2.3", null, 42,
  ])("refuses %s", (ip) => expect(publicIp(ip)).toBeNull());
});

describe("client login links only return to this app's own sites", () => {
  it.each(["https://guzzl.pro", "https://www.guzzl.pro", "https://card-pilot-suite.lovable.app",
    "https://id-preview--8d135371-349f-4cc6-923b-fa087fca0e52.lovable.app"])("keeps %s", (o) => expect(clientRedirectBase(o)).toBe(o));
  it.each(["https://evil.example", "http://guzzl.pro", "https://guzzl.pro.evil.example", "https://other.lovable.app", "", null, undefined])(
    "sends %s to the main site", (o) => expect(clientRedirectBase(o)).toBe("https://guzzl.pro"));
});

describe("an estimate only says the customer approved it when the customer did", () => {
  const base = { estimate_number: "E-1", approved_at: "2026-12-01T00:00:00Z", subtotal: 100, tax_total: 0, grand_total: 100 };
  const build = (est: Record<string, unknown>) => buildCustomerPayload({ ...base, ...est }, [], [], {}, "Sam");
  it("customer typed their name on their link", () => expect(build({ status: "approved", response_name: "Sam Lee" }).approved_by_customer).toBe(true));
  it("the business marked it approved", () => {
    expect(build({ status: "approved", response_name: null }).approved_by_customer).toBe(false);
    expect(build({ status: "approved", response_name: "  " }).approved_by_customer).toBe(false);
  });
  it("the typed name itself is never sent back", () => expect(JSON.stringify(build({ status: "approved", response_name: "Sam Lee" }))).not.toContain("Sam Lee"));
});

describe("backend rules in the security migration", () => {
  it("switching a service back on is checked against the Free limit of 3 with the same message", () => {
    const fn = sql.slice(sql.indexOf("FUNCTION public.check_service_limit"), sql.indexOf("DROP TRIGGER IF EXISTS trg_check_service_limit"));
    expect(fn).toContain("TG_OP = 'UPDATE'");
    expect(fn).toContain("NEW.active IS TRUE AND OLD.active IS DISTINCT FROM TRUE");
    expect(fn.match(/Free includes 3 services\. Upgrade to add more\./g)).toHaveLength(2);
    expect(sql).toContain("BEFORE INSERT OR UPDATE ON public.booking_services");
  });
  it("an outside booking can only start as pending or requested", () => {
    expect(sql).toContain("status IN ('pending'::booking_status, 'requested'::booking_status)");
  });
  it("role checks answer only about the caller and never for a suspended account", () => {
    const fn = sql.slice(sql.indexOf("FUNCTION public.has_role"), sql.indexOf("FUNCTION public.has_org_role"));
    expect(fn).toContain("_user_id = auth.uid()");
    expect(fn).toContain("p.is_suspended");
  });
  it("boost lengths and distances match the options on the Boost page", () => {
    expect(sql).toContain("NOT IN (3, 7, 14, 30)");
    expect(sql).toContain("NOT IN (5, 10, 25, 50)");
    const page = readFileSync(resolve(__dirname, "../modules/marketing/pages/BoostPage.tsx"), "utf8");
    expect([...page.matchAll(/days: (\d+)/g)].map((m) => Number(m[1]))).toEqual([3, 7, 14, 30]);
    expect(page).toContain("const RADIUS_OPTIONS = [5, 10, 25, 50]");
  });
});

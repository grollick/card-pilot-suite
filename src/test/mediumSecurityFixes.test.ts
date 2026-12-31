import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { maySeeSavedDetails } from "../../supabase/functions/client-auth/logic";
import { automationRunProblem, ownedBy, ownIdOrNull } from "../../supabase/functions/_shared/ownership";
import {
  fetchableImageType, fetchPublic, fetchPublicImage, hostResolvesPublic, isPrivateIp,
} from "../../supabase/functions/_shared/safeUrl";

const read = (p: string) => readFileSync(p, "utf8");
const guards = read("drizzle/migrations/0039_cross_account_guards_server_only_history_proven_badges.sql");
const moreGuards = read("drizzle/migrations/0040_same_account_guards_estimates_invoices_portal_payments.sql");
const housekeeping = read("drizzle/migrations/0041_housekeeping_policy_lookups_fk_indexes_duplicate_indexes.sql");

/** A stand-in for the database client: rows are matched on every .eq() the code asks for. */
function fakeClient(tables: Record<string, Record<string, unknown>[]>) {
  return {
    from(table: string) {
      const wanted: Record<string, unknown> = {};
      const q: any = {
        select: () => q,
        eq: (col: string, val: unknown) => { wanted[col] = val; return q; },
        maybeSingle: async () => ({
          data: (tables[table] ?? []).find((r) => Object.entries(wanted).every(([k, v]) => r[k] === v)) ?? null,
          error: null,
        }),
      };
      return q;
    },
  };
}

describe("customer sign-in only shows a customer their own details", () => {
  const magicLink = [{ method: "otp", timestamp: 1_800_000_000 }];
  const password = [{ method: "password", timestamp: 1_800_000_000 }];

  it("shows nothing saved to an account that only typed an address and a password", () => {
    expect(maySeeSavedDetails(null, password, null)).toBe(false);
    expect(maySeeSavedDetails(undefined, undefined, null)).toBe(false);
  });

  it("shows saved details once the address is confirmed, or the session came from an emailed link", () => {
    expect(maySeeSavedDetails("2026-12-01T00:00:00Z", password, null)).toBe(true);
    expect(maySeeSavedDetails(null, magicLink, null)).toBe(true);
  });

  it("does not count an emailed link used before the address was changed", () => {
    expect(maySeeSavedDetails(null, magicLink, "2030-01-01T00:00:00Z")).toBe(false);
  });

  it("checks the proof before reading any contact", () => {
    const src = read("supabase/functions/client-auth/index.ts");
    expect(src.indexOf("maySeeSavedDetails(")).toBeGreaterThan(-1);
    expect(src.indexOf("maySeeSavedDetails(")).toBeLessThan(src.indexOf('.select("name, phone")'));
  });
});

describe("workers only touch the records of the account they act for", () => {
  const db = fakeClient({
    leads: [{ id: "lead-a", user_id: "pro-a" }, { id: "lead-b", user_id: "pro-b" }],
    bookings: [{ id: "book-a", user_id: "pro-a" }, { id: "book-b", user_id: "pro-b" }],
  });

  it("knows whose a record is", async () => {
    expect(await ownedBy(db, "leads", "lead-a", "pro-a")).toBe(true);
    expect(await ownedBy(db, "leads", "lead-b", "pro-a")).toBe(false);
    expect(await ownedBy(db, "leads", null, "pro-a")).toBe(false);
    expect(await ownedBy(db, "leads", "lead-a", undefined)).toBe(false);
  });

  it("carries out a run whose rule, contact and booking are all the account's own", async () => {
    expect(await automationRunProblem(db, {
      user_id: "pro-a", contact_id: "lead-a", booking_id: "book-a", automation_rules: { user_id: "pro-a" },
    })).toBeNull();
  });

  it("refuses a run that names another account's contact, booking or rule", async () => {
    const own = { user_id: "pro-a", automation_rules: { user_id: "pro-a" } };
    expect(await automationRunProblem(db, { ...own, contact_id: "lead-b" })).toMatch(/contact/);
    expect(await automationRunProblem(db, { ...own, booking_id: "book-b" })).toMatch(/booking/);
    expect(await automationRunProblem(db, { user_id: "pro-a", automation_rules: { user_id: "pro-b" } })).toMatch(/rule/);
    expect(await automationRunProblem(db, { user_id: "pro-a", automation_rules: null })).toMatch(/rule/);
  });

  it("drops an id from an AI reply unless it is one of the business's own", () => {
    expect(ownIdOrNull("x", ["x", "y"])).toBe("x");
    expect(ownIdOrNull("z", ["x", "y"])).toBeNull();
    expect(ownIdOrNull(undefined, ["x"])).toBeNull();
  });

  it("scopes every worker lookup by the owning account", () => {
    expect(read("supabase/functions/run-automations/index.ts")).toContain('ownedBy(supabase, "leads", context.contactId, userId)');
    expect(read("supabase/functions/process-revenue-automations/index.ts")).toContain("automationRunProblem(supabase, run)");
    for (const f of ["estimate-share/index.ts", "invoice-share/index.ts", "_shared/invoice-share/report.ts", "run-autopilot/index.ts"]) {
      const src = read(`supabase/functions/${f}`);
      const lookups = src.match(/from\("leads"\)\.select\([^)]*\)\.eq\("id",[^\n]*/g) ?? [];
      expect(lookups.length).toBeGreaterThan(0);
      for (const l of lookups) expect(l).toContain('.eq("user_id"');
    }
  });

  it("the database refuses a record that names another account's contact", () => {
    for (const t of ["contact_activities", "scheduled_followups", "tasks", "recurring_plans", "bookings"]) {
      expect(guards).toMatch(new RegExp(`ON public\\.${t}\\s+FOR EACH ROW EXECUTE FUNCTION public\\.guard_lead_owner`));
    }
    for (const t of ["estimates", "invoices", "jobs", "client_portal_tokens", "client_portal_messages", "reviews", "quote_requests"]) {
      expect(moreGuards).toMatch(new RegExp(`ON public\\.${t}\\s+FOR EACH ROW EXECUTE FUNCTION public\\.guard_lead_owner`));
    }
    expect(guards).toContain("WHERE id = NEW.lead_id AND user_id = NEW.user_id");
    expect(moreGuards).toContain("guard_payment_invoice_owner");
  });
});

describe("history and totals are written by the server only", () => {
  it("accounts can read, not write, autopilot history, daily totals and automation runs", () => {
    expect(guards).toContain('DROP POLICY IF EXISTS "System can insert autopilot log" ON public.autopilot_log');
    expect(guards).toContain('DROP POLICY IF EXISTS "Users insert own daily metrics" ON public.daily_metrics');
    expect(guards).toContain('DROP POLICY IF EXISTS "Users update own daily metrics" ON public.daily_metrics');
    expect(guards).toContain('DROP POLICY IF EXISTS "users_manage_own_automation_runs" ON public.automation_runs');
    expect(guards).toContain('DROP POLICY IF EXISTS "Auth users can insert own followups" ON public.scheduled_followups');
    expect(guards).not.toMatch(/DROP TABLE|DELETE FROM|TRUNCATE/i);
  });

  it("a browser cannot set a recurring plan's visit count or last visit", () => {
    const fn = guards.slice(guards.indexOf("FUNCTION public.guard_recurring_plan_counters"));
    expect(fn).toContain("NEW.visits_completed := 0;");
    expect(fn).toContain("NEW.visits_completed := OLD.visits_completed;");
    expect(fn).toContain("NEW.last_completed_at := OLD.last_completed_at;");
  });

  it("no screen writes those tables", () => {
    for (const f of ["src/hooks/useAutopilot.ts", "src/hooks/useRetentionMetrics.ts", "src/hooks/useRevenueOpportunities.ts"]) {
      const src = read(f);
      for (const t of ["autopilot_log", "daily_metrics", "automation_runs"]) {
        expect(src).not.toMatch(new RegExp(`from\\("${t}"\\)\\s*\\.(insert|update|upsert|delete)`));
      }
    }
  });
});

describe("badges and rank count only customers the pro cannot make up alone", () => {
  const proven = guards.slice(guards.indexOf("FUNCTION public.proven_customer_count"), guards.indexOf("REVOKE EXECUTE ON FUNCTION public.proven_customer_count"));

  it("a customer counts with a confirmed or completed booking, or a review from the review form", () => {
    expect(proven).toContain("b.status IN ('confirmed', 'completed')");
    expect(proven).toContain("AND r.from_customer");
    expect(proven).toContain("lower(l.email) <> lower(p.email)");
  });

  it("badge and trust score read that count, not bare contacts", () => {
    const badge = guards.slice(guards.indexOf("FUNCTION public.recalculate_verification_level"), guards.indexOf("FUNCTION public.recalculate_trust_score"));
    expect(badge).toContain("public.proven_customer_count(p_user_id)");
    expect(badge).not.toContain("customer_lead_count");
    const trust = read("drizzle/migrations/0042_trust_score_reads_real_trade_field.sql");
    expect(trust).toContain("public.proven_customer_count(p_user_id)");
    expect(trust).not.toContain("customer_lead_count");
    expect(trust).not.toMatch(/v_profile\.profession\b(?!_id)/);
  });

  it("marketplace score counts each customer once and only confirmed bookings", () => {
    const score = guards.slice(guards.indexOf("FUNCTION public.refresh_marketplace_scores"));
    expect(score).toContain("bb.status IN ('confirmed', 'completed')");
    expect(score).toMatch(/COUNT\(DISTINCT COALESCE\(NULLIF\(lower\(bl\.email\)/);
    expect(guards).toContain('DROP POLICY IF EXISTS "Owners manage business leads" ON public.business_leads');
    expect(guards).not.toMatch(/CREATE POLICY "[^"]*" ON public\.business_leads\s+FOR (INSERT|ALL)/);
  });
});

describe("the image tools only fetch safe public pictures", () => {
  afterEach(() => vi.unstubAllGlobals());
  const publicDns = async (_h: string, type: "A" | "AAAA") => (type === "A" ? ["93.184.216.34"] : []);

  it("recognises internal and metadata addresses, IPv4 and IPv6", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.9", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
      "::1", "::", "fe80::1", "fd00:ec2::254", "::ffff:169.254.169.254", "::ffff:a9fe:a9fe", "64:ff9b::a9fe:a9fe", "not-an-ip"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
    for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700:4700::1111"]) expect(isPrivateIp(ip), ip).toBe(false);
  });

  it("refuses a public-looking name that points at an internal address, and a name that does not resolve", async () => {
    expect(await hostResolvesPublic("ok.example", publicDns)).toBe(true);
    expect(await hostResolvesPublic("evil.example", async () => ["10.0.0.5"])).toBe(false);
    expect(await hostResolvesPublic("mixed.example", async (_h, t) => (t === "A" ? ["93.184.216.34"] : ["::1"]))).toBe(false);
    expect(await hostResolvesPublic("none.example", async () => { throw new Error("no record"); })).toBe(false);
  });

  it("re-checks every redirect hop", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data/" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchPublic("https://ok.example/a.png", {}, 3, publicDns)).rejects.toThrow("not allowed");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const toInternalName = vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://inside.example/a.png" } }));
    vi.stubGlobal("fetch", toInternalName);
    const dns = async (h: string, t: "A" | "AAAA") => (t === "A" ? [h === "inside.example" ? "10.0.0.7" : "93.184.216.34"] : []);
    await expect(fetchPublic("https://ok.example/a.png", {}, 3, dns)).rejects.toThrow("not allowed");
    expect(toInternalName).toHaveBeenCalledTimes(1);
  });

  it("accepts only picture content types, never SVG or a web page", async () => {
    expect(fetchableImageType("image/jpeg; charset=binary")).toBe("image/jpeg");
    expect(fetchableImageType("image/svg+xml")).toBeNull();
    expect(fetchableImageType("text/html")).toBeNull();
    expect(fetchableImageType(null)).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html></html>", { status: 200, headers: { "content-type": "text/html" } })));
    await expect(fetchPublicImage("https://ok.example/page", { resolve: publicDns })).rejects.toThrow("did not return an image");
  });

  it("stops at the size limit even when the server gives no length", async () => {
    const big = new ReadableStream<Uint8Array>({
      start(c) { for (let i = 0; i < 5; i++) c.enqueue(new Uint8Array(400)); c.close(); },
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(big, { status: 200, headers: { "content-type": "image/png" } })));
    await expect(fetchPublicImage("https://ok.example/a.png", { resolve: publicDns, maxBytes: 1000 })).rejects.toThrow("too large");

    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(300), { status: 200, headers: { "content-type": "image/png" } })));
    const ok = await fetchPublicImage("https://ok.example/a.png", { resolve: publicDns, maxBytes: 1000 });
    expect(ok.contentType).toBe("image/png");
    expect(ok.bytes.byteLength).toBe(300);
  });

  it("the card scanner passes on only an uploaded picture, never an address", () => {
    const src = read("supabase/functions/scan-business-card-public/index.ts");
    expect(src.indexOf("isOwnImageUrl(image)")).toBeGreaterThan(-1);
    expect(src.indexOf("isOwnImageUrl(image)")).toBeLessThan(src.indexOf("ai.gateway.lovable.dev"));
    expect(read("supabase/functions/ai-photo-import/index.ts")).toContain("fetchPublicImage(imageUrl)");
  });
});

describe("database housekeeping keeps every access rule's meaning", () => {
  it("asks who is signed in once per query", () => {
    const rules = housekeeping.split("\n").filter((l) => l.includes("auth."));
    expect(rules.length).toBeGreaterThan(100);
    const sqlOnly = housekeeping.split("\n").filter((l) => !l.startsWith("--")).join("\n");
    expect(sqlOnly).not.toMatch(/(?<!SELECT )auth\.(uid|jwt|role|email)\(\)/);
  });

  it("only alters conditions, adds indexes and drops duplicate indexes", () => {
    const statements = housekeeping.split(";\n").map((s) => s.trim()).filter((s) => s && !s.startsWith("--"));
    for (const s of statements) {
      const body = s.replace(/^(--[^\n]*\n)+/, "");
      expect(body).toMatch(/^(ALTER POLICY|CREATE INDEX IF NOT EXISTS|DROP INDEX IF EXISTS)/);
    }
    expect(housekeeping).not.toMatch(/\b(TO anon|TO authenticated|TO public|DROP POLICY|CREATE POLICY)\b/);
  });
});

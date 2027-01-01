import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isActiveAdmin } from "../../supabase/functions/_shared/adminAccess";
import { reachedOutFirst } from "../../supabase/functions/send-email/limits";

const read = (p: string) => readFileSync(p, "utf8");
const fn = (p: string) => read(`supabase/functions/${p}`);
const sql = read("drizzle/migrations/0043_scan_fixes_booking_origin_ranking_usage_card_limit.sql");
const body = (name: string) => {
  const at = sql.indexOf(`FUNCTION public.${name}(`);
  return sql.slice(at, sql.indexOf("$function$;", at));
};

/** A stand-in for the service client: role rows and the suspended flag per account. */
function fakeDb(roles: Record<string, string[]>, suspended: string[] = []) {
  return {
    from(table: string) {
      let userId = "";
      let wanted: string[] = [];
      const q: any = {
        select: () => q,
        eq: (_col: string, val: string) => { userId = val; return q; },
        in: (_col: string, vals: string[]) => { wanted = vals; return q; },
        limit: async () => ({ data: (roles[userId] ?? []).filter((r) => wanted.includes(r)).map((role) => ({ role })) }),
        maybeSingle: async () => ({ data: table === "profiles" ? { is_suspended: suspended.includes(userId) } : null }),
      };
      return q;
    },
  } as any;
}

describe("a suspended admin loses admin actions", () => {
  it("needs the role and an account that is not suspended", async () => {
    expect(await isActiveAdmin(fakeDb({ a: ["admin"] }), "a")).toBe(true);
    expect(await isActiveAdmin(fakeDb({ a: ["admin"] }, ["a"]), "a")).toBe(false);
    expect(await isActiveAdmin(fakeDb({ a: ["user"] }), "a")).toBe(false);
    expect(await isActiveAdmin(fakeDb({ f: ["founder"] }), "f")).toBe(false);
    expect(await isActiveAdmin(fakeDb({ f: ["founder"] }), "f", ["admin", "founder"])).toBe(true);
    expect(await isActiveAdmin(fakeDb({ f: ["founder"] }, ["f"]), "f", ["admin", "founder"])).toBe(false);
  });

  it.each(["admin-stats", "admin-growth-stats", "admin-funnel-stats", "process-email-sequences", "plan-subscribe"])(
    "%s checks the role through the shared rule", (name) => {
      const src = fn(`${name}/index.ts`);
      expect(src).toContain("isActiveAdmin(");
      // no role check of its own is left beside the shared one
      expect(src).not.toMatch(/from\("user_roles"\)\s*\.select\("role"\)\s*\.eq\("user_id"/);
    });
});

describe("a suspended owner cannot reach customers", () => {
  it("cannot email an invoice", () => {
    const src = fn("invoice-share/index.ts");
    expect(src.indexOf("isAccountSuspended(client, user.id)")).toBeGreaterThan(-1);
    expect(src.indexOf("isAccountSuspended(client, user.id)")).toBeLessThan(src.indexOf("sendManagedTemplateEmail("));
  });

  it("cannot read customer portal messages", () => {
    const policy = sql.split('ALTER POLICY "Owner and token-authenticated can read messages"')[1] ?? "";
    expect(policy.slice(0, 300)).toContain("NOT public.is_account_suspended(");
  });
});

describe("bookings and contacts on a public card", () => {
  const src = fn("create-booking/index.ts");

  it("a visitor is never told whether a contact was already saved", () => {
    expect(src).toContain("return json(callerIsOwner ? result : { lead_id: result.lead_id, notificationRequest });");
    expect(src).not.toContain("JSON.stringify(result)");
  });

  it("only a business with a card the public can see can be booked, checked before the calendar is read", () => {
    const booking = src.slice(src.indexOf("Resolve handle"));
    const gate = booking.indexOf('rpc("account_has_public_card"');
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(booking.indexOf("Refuse overlapping times"));
  });

  it("nobody can add a booking to another account straight through the database", () => {
    expect(sql).toContain('DROP POLICY IF EXISTS "Public can create bookings" ON public.bookings;');
    expect(sql).not.toMatch(/CREATE POLICY[^;]*ON public\.bookings/);
  });
});

describe("badges and ranking count only what the server saw", () => {
  it("a booking is proof only when it came through the booking form", () => {
    expect(body("proven_customer_count")).toMatch(/b\.from_customer\s+AND b\.status IN \('confirmed', 'completed'\)/);
    expect(fn("create-booking/index.ts")).toContain("from_customer: !selfBooked");
    const guard = body("guard_booking_provenance");
    expect(guard).toContain("NEW.from_customer := false;");
    expect(guard).toContain("NEW.from_customer := OLD.from_customer;");
    expect(read("src/hooks/useVerification.ts")).toContain('.eq("from_customer", true).eq("leads.from_customer", true)');
  });

  it("open enquiries never move the marketplace rank, and a browser cannot set a booking's status", () => {
    const score = body("refresh_marketplace_scores");
    const formula = score.slice(score.indexOf("v_score := ("), score.indexOf("INSERT INTO marketplace_metrics"));
    expect(formula).not.toContain("v_lead_30d");
    expect(formula).toContain("v_booking_30d");
    expect(body("guard_business_booking_update")).toContain("NEW.status := OLD.status;");
  });

  it("the date on an enquiry or a feedback report is the real one", () => {
    expect(body("pin_created_at_on_insert")).toContain("NEW.created_at := now();");
    expect(sql).toMatch(/BEFORE INSERT ON public\.business_leads\s+FOR EACH ROW EXECUTE FUNCTION public\.pin_created_at_on_insert\(\)/);
    expect(sql).toMatch(/BEFORE INSERT ON public\.beta_feedback\s+FOR EACH ROW EXECUTE FUNCTION public\.pin_created_at_on_insert\(\)/);
  });

  it("AI usage can only be recorded against the caller's own business", () => {
    const policy = sql.split('ALTER POLICY "Users can record own usage events"')[1] ?? "";
    expect(policy.slice(0, 400)).toMatch(/business_id IS NULL OR business_id IN \(\s*SELECT b\.id FROM public\.businesses b WHERE b\.owner_user_id = \(SELECT auth\.uid\(\)\)/);
  });
});

describe("a pro's own email only goes to someone who got in touch first", () => {
  it("counts only what the server recorded, never a contact typed in by hand", () => {
    expect(reachedOutFirst({ from_customer: true, source: "manual" })).toBe(true);
    expect(reachedOutFirst({ from_customer: false, source: "card_form" })).toBe(false);
    expect(reachedOutFirst({ from_customer: null, source: "booking" })).toBe(true);
    for (const source of ["manual", "import", "business_card", "referral", "other", null]) {
      expect(reachedOutFirst({ from_customer: null, source })).toBe(false);
    }
    expect(reachedOutFirst(null)).toBe(false);
  });

  it("is checked for every recipient before anything is sent", () => {
    const src = fn("send-email/index.ts");
    const check = src.indexOf("if (!matches.some(reachedOutFirst))");
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(src.indexOf("sendManagedTemplateEmail("));
    expect(src).toContain('.select("id, source, from_customer").eq("user_id", userId)');
  });
});

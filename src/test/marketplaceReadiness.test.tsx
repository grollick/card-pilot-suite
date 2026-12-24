import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const db = vi.hoisted(() => ({
  rpc: vi.fn(async (_name: string, _args?: Record<string, unknown>) => ({ data: true, error: null })),
  from: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc, from: db.from } }));

import { realOnly, realIds, EXAMPLE_CARD_CODE, EXAMPLE_CARD_MESSAGE } from "../../supabase/functions/_shared/demoAccounts";
import { EXAMPLE_CARD_BANNER, EXAMPLE_CARD_FORM_MESSAGE, EXAMPLE_CARD_CODE as APP_CODE } from "@/lib/exampleCard";
import { checkWaitlistInput } from "@/lib/waitlist";
import CustomerWaitlist from "@/modules/marketplace/components/CustomerWaitlist";
import NeedAnotherPro from "@/components/NeedAnotherPro";

const read = (p: string) => readFileSync(p, "utf8");
const migration = read("drizzle/migrations/0026_marketplace_demo_marker_location_privacy_waitlist.sql");
/** The body of one database function in the migration, by the text that opens it. */
const fnBody = (opening: string) => {
  const start = migration.indexOf(opening);
  expect(start, opening).toBeGreaterThan(-1);
  return migration.slice(start, migration.indexOf("$function$;", start));
};

beforeEach(() => { db.rpc.mockClear(); db.from.mockClear(); });

describe("demo pros are excluded from discovery and routing", () => {
  it("drops demo accounts from any list of candidates", () => {
    const rows = [{ id: "real", is_demo: false }, { id: "demo", is_demo: true }, { id: "old" }];
    expect(realOnly(rows).map((r) => r.id)).toEqual(["real", "old"]);
    expect(realIds(["demo", "real", "ghost"], rows)).toEqual(["real"]);
    expect(realOnly(null)).toEqual([]);
  });

  it("job matching only ever picks real accounts", () => {
    const route = read("supabase/functions/route-marketplace-lead/index.ts");
    const matches = read("supabase/functions/process-estimate-matches/index.ts");
    const guarantee = read("supabase/functions/first-lead-guarantee/index.ts");
    expect(route).toContain('.eq("is_demo", false)');
    // Both the fallback list and the final candidate list are filtered.
    expect(matches.split('.eq("is_demo", false)').length - 1).toBe(2);
    expect(guarantee).toContain("if (!profile || profile.is_demo) continue;");
  });

  it("customer-facing lists and search leave demo accounts and demo businesses out", () => {
    expect(fnBody("FUNCTION public.get_on_duty_providers(")).toContain("AND NOT p.is_demo");
    expect(fnBody("FUNCTION public.get_public_profiles(")).toContain("AND (p_handle IS NOT NULL OR NOT p.is_demo)");
    expect(fnBody("FUNCTION public.get_on_duty_locations()")).toContain("AND NOT p.is_demo");
    const searches = migration.split("FUNCTION public.search_marketplace(").slice(1);
    expect(searches).toHaveLength(2);
    for (const body of searches) {
      expect(body).toContain("AND NOT COALESCE(b.is_demo, false)");
      expect(body).toContain("AND NOT public.is_demo_account(b.owner_user_id)");
    }
  });

  it("a demo account can never be handed a lead, booking, quote or job match", () => {
    for (const table of ["leads", "bookings", "quote_requests", "estimate_matches"]) {
      expect(migration).toMatch(new RegExp(`BEFORE INSERT ON public\\.${table} FOR EACH ROW EXECUTE FUNCTION public\\.block_demo_account_rows\\(\\)`));
    }
    const booking = read("supabase/functions/create-booking/index.ts");
    expect(booking.split("return json({ error: EXAMPLE_CARD_MESSAGE, code: EXAMPLE_CARD_CODE }, 403)").length - 1).toBe(2);
    expect(EXAMPLE_CARD_CODE).toBe(APP_CODE);
    expect(EXAMPLE_CARD_MESSAGE).toBe("This is an example card");
    expect(EXAMPLE_CARD_FORM_MESSAGE).toBe("This is an example card");
    expect(EXAMPLE_CARD_BANNER).toBe("Example card. This business isn't real.");
  });

  it("nobody can mark their own account as demo or real", () => {
    const guard = fnBody("FUNCTION public.protect_profile_privileged_fields()");
    expect(guard).toContain("NEW.is_demo := OLD.is_demo;");
    expect(guard).toContain("NEW.is_demo := false;");
  });
});

describe("strangers only get an approximate location", () => {
  it("the public function rounds to two decimals (about 1 km) and returns nothing more exact", () => {
    const body = fnBody("FUNCTION public.get_on_duty_locations()");
    expect(body).toContain("round(d.lat::numeric, 2), round(d.lng::numeric, 2)");
    expect(body).not.toMatch(/d\.lat\s*,|d\.lng\s*,|leads_received|max_leads/);
    expect(body).toContain("c.status = 'published'");
    expect(body).toContain("d.is_on_duty = true");
  });

  it("only the pro and admins can read a duty record", () => {
    expect(migration).toContain('DROP POLICY IF EXISTS "Public can view on-duty status" ON public.estimate_duty_status;');
    expect(migration).toContain("REVOKE ALL ON public.estimate_duty_status FROM anon;");
    const select = migration.slice(migration.indexOf('CREATE POLICY "Owner or admin can view duty status"'));
    expect(select.slice(0, select.indexOf(";"))).toMatch(/FOR SELECT TO authenticated\s+USING \(user_id = \(select auth\.uid\(\)\)/);
  });

  it("public screens ask the server for approximate positions, never the duty records", () => {
    for (const file of ["src/hooks/useOnDutyMap.ts", "src/hooks/useMarketplace.ts"]) {
      const src = read(file);
      expect(src).toContain('supabase.rpc("get_on_duty_locations")');
      expect(src).not.toContain('.from("estimate_duty_status")');
    }
  });
});

describe("customer waitlist", () => {
  it("anyone can add themselves, only through the checked sign-up; only admins can read", () => {
    const start = migration.indexOf("CREATE TABLE public.customer_waitlist");
    const section = migration.slice(start);
    expect(section).toContain("ALTER TABLE public.customer_waitlist ENABLE ROW LEVEL SECURITY;");
    // One policy only: admins reading. No policy lets a stranger read or write the table directly.
    expect(section.match(/CREATE POLICY/g)).toHaveLength(1);
    expect(section).toMatch(/CREATE POLICY "Admins can read the waitlist" ON public\.customer_waitlist\s+FOR SELECT TO authenticated\s+USING \(\(select public\.has_role/);
    expect(section).not.toMatch(/GRANT [A-Z, ]+ ON public\.customer_waitlist TO anon/);
    expect(section).toContain("GRANT EXECUTE ON FUNCTION public.join_customer_waitlist(text, text, text) TO anon, authenticated, service_role;");
  });

  it("cleans a sign-up and refuses bad ones", () => {
    expect(checkWaitlistInput({ email: " Pat@Example.com ", trade: "  Plumber ", area: "Thunder   Bay" }))
      .toEqual({ ok: true, value: { email: "pat@example.com", trade: "Plumber", area: "Thunder Bay" } });
    expect(checkWaitlistInput({ email: "pat", trade: "Plumber", area: "P7B" })).toEqual({ ok: false, error: "Enter a valid email address" });
    expect(checkWaitlistInput({ email: "pat@example.com", trade: " ", area: "P7B" })).toEqual({ ok: false, error: "Tell us the trade you need" });
    expect(checkWaitlistInput({ email: "pat@example.com", trade: "Plumber", area: "" })).toEqual({ ok: false, error: "Tell us your city, ZIP or postal code" });
  });

  it("takes a US ZIP, a Canadian postal code or a town name", () => {
    for (const area of ["78701", "78701-1234", "P7B 1A1", "Austin"]) {
      expect(checkWaitlistInput({ email: "pat@example.com", trade: "Plumber", area })).toEqual({ ok: true, value: { email: "pat@example.com", trade: "Plumber", area } });
    }
  });

  it("shows the owner's wording and saves email, trade and area", async () => {
    render(<MemoryRouter><CustomerWaitlist trade="Plumber" area="Thunder Bay" /></MemoryRouter>);
    expect(screen.getByText("No guzzl.pro pros here yet. Leave your email and we'll let you know when one joins.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Know a good pro? Invite them to guzzl.pro" })).toHaveAttribute("href", "/auth?mode=signup");

    fireEvent.click(screen.getByRole("button", { name: "Let me know" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email address");
    expect(db.rpc).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "Pat@Example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Let me know" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("join_customer_waitlist", {
      p_email: "pat@example.com", p_trade: "Plumber", p_area: "Thunder Bay",
    }));
    expect(await screen.findByRole("status")).toHaveTextContent("You're on the list");
    expect(db.from).not.toHaveBeenCalled();
  });
});

describe("Need another pro? line", () => {
  it("links to the marketplace with the owner's wording", () => {
    render(<MemoryRouter><NeedAnotherPro /></MemoryRouter>);
    expect(screen.getByTestId("need-another-pro")).toHaveTextContent("Need another pro? Find one on guzzl.pro");
    expect(screen.getByRole("link", { name: "Find one on guzzl.pro" })).toHaveAttribute("href", "/discover");
  });

  it("is in the three customer emails, below the pro's own content", () => {
    for (const name of ["booking-confirmation", "estimate-sent", "invoice-sent"]) {
      const src = read(`supabase/functions/_shared/transactional-email-templates/${name}.tsx`);
      expect(src).toContain('<Link href="https://guzzl.pro/discover" style={findProLink}>');
      expect(src.indexOf("Need another pro?")).toBeGreaterThan(src.indexOf("<Hr style={hr} />"));
    }
  });
});

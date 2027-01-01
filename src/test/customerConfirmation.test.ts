import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CONFIRM_LINK_DAYS, CONFIRM_TOKEN_RE, confirmLink, hashConfirmToken, needsConfirmLink, newConfirmToken,
} from "../../supabase/functions/create-booking/confirm";
import { CONFIRM_TOKEN_RE as BROWSER_TOKEN_RE, confirmTokenFrom } from "@/hooks/useBookingConfirmLink";

const read = (p: string) => readFileSync(p, "utf8");
const SQL = read("drizzle/migrations/0052_customer_confirmed_bookings.sql");
const EDGE = read("supabase/functions/create-booking/index.ts");
// The newest definition of the contact-history functions.
const HISTORY_SQL = read("drizzle/migrations/0053_unconfirmed_sender_activity.sql");
const body = (name: string, sql = SQL) => {
  const start = sql.indexOf(`FUNCTION public.${name}(`);
  expect(start).toBeGreaterThan(-1);
  return sql.slice(start, sql.indexOf("$function$;", start));
};

describe("a booking counts only after the customer confirms it by email", () => {
  it("the link token is random, and only its hash can be stored", async () => {
    const a = newConfirmToken();
    const b = newConfirmToken();
    expect(a).toMatch(CONFIRM_TOKEN_RE);
    expect(a).not.toBe(b);
    const hash = await hashConfirmToken(a);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(a);
    expect(await hashConfirmToken(a)).toBe(hash);
    expect(await hashConfirmToken(b)).not.toBe(hash);
    expect(EDGE).toContain("customer_confirm_hash: confirmToken ? await hashConfirmToken(confirmToken) : null");
    expect(EDGE).not.toMatch(/customer_confirm_hash:\s*confirmToken\s*[,}]/);
  });

  it("only a customer's booking with an email address gets a link", () => {
    expect(needsConfirmLink({ selfBooked: false, email: "sam@example.com" })).toBe(true);
    expect(needsConfirmLink({ selfBooked: true, email: "sam@example.com" })).toBe(false);
    expect(needsConfirmLink({ selfBooked: false, email: "  " })).toBe(false);
    expect(needsConfirmLink({ selfBooked: false, email: null })).toBe(false);
  });

  it("the link opens the pro's card on guzzl.pro and the page reads the same token shape", () => {
    const token = newConfirmToken();
    const link = confirmLink("mike-plumbing", token);
    expect(link).toBe(`https://guzzl.pro/mike-plumbing?confirm=${token}`);
    expect(confirmTokenFrom(new URL(link).search)).toBe(token);
    expect(confirmTokenFrom("?confirm=short")).toBeNull();
    expect(confirmTokenFrom("?review=1")).toBeNull();
    expect(BROWSER_TOKEN_RE.source).toBe(CONFIRM_TOKEN_RE.source);
  });

  it("the browser can never set or change the confirmation", () => {
    const guard = body("guard_booking_provenance");
    expect(guard).toContain("NEW.customer_confirmed_at := NULL;");
    expect(guard).toContain("NEW.customer_confirm_hash := NULL;");
    expect(guard).toContain("NEW.customer_confirmed_at := OLD.customer_confirmed_at;");
    expect(guard).toContain("NEW.customer_confirm_hash := OLD.customer_confirm_hash;");
    expect(SQL).toContain("REVOKE EXECUTE ON FUNCTION public.confirm_booking_customer(text) FROM PUBLIC, anon, authenticated;");
  });

  it("confirming needs the right hash, a customer booking and a link no older than the limit", () => {
    const confirm = body("confirm_booking_customer");
    expect(confirm).toContain("WHERE customer_confirm_hash = p_hash FOR UPDATE");
    expect(confirm).toContain("NOT COALESCE(v.from_customer, false)");
    expect(confirm).toContain(`interval '${CONFIRM_LINK_DAYS} days'`);
    // The saved contact is touched only when the confirmed address is its own.
    expect(confirm).toContain("lower(email) = lower(v.customer_email)");
  });

  it("the confirm action takes only a well-formed token and gives nothing about the booking back", () => {
    const block = EDGE.slice(EDGE.indexOf('body?.action === "confirm_customer"'), EDGE.indexOf('body.action === "capture_lead"'));
    expect(block).toContain("ConfirmSchema.safeParse(body)");
    expect(block).toContain("hashConfirmToken(parsed.data.token)");
    expect(block).toContain("return json({ confirmed: r.ok === true, expired: r.expired === true });");
    expect(block).not.toMatch(/customer_email|customer_name|lead_id/);
  });

  it("the badge, Jobs booked and the referral reward all need the customer's confirmation", () => {
    expect(body("proven_customer_count")).toMatch(/b\.from_customer\s+AND b\.customer_confirmed_at IS NOT NULL\s+AND b\.status IN \('confirmed', 'completed'\)/);
    expect(body("get_card_trust")).toMatch(/b\.status IN \('confirmed', 'completed'\)\s+AND b\.customer_confirmed_at IS NOT NULL/);
    expect(body("customer_lead_count")).toMatch(/b\.from_customer\s+AND b\.customer_confirmed_at IS NOT NULL\)/);
    expect(read("src/hooks/useVerification.ts")).toContain('.not("customer_confirmed_at", "is", null)');
  });
});

describe("a public form cannot rewrite a saved contact's history", () => {
  it("a note marked as not confirmed never moves the contact's last activity", () => {
    const touch = body("update_contact_last_activity", HISTORY_SQL);
    expect(touch).toMatch(/IF NEW\.sender_unconfirmed THEN\s+RETURN NEW;\s+END IF;\s+UPDATE public\.leads/);
  });

  it("only the signed-in owner's own add updates the contact; the flag is never taken from the request", () => {
    expect(EDGE).toContain('k !== "self_submitted" && k !== "by_owner"');
    expect(EDGE).toContain("const metaJson = !callerIsOwner ? callerMeta");
    const capture = body("capture_lead", HISTORY_SQL);
    expect(capture).toContain("v_by_owner boolean := COALESCE(p_meta_json->>'by_owner', '') = 'true';");
    expect(capture).toMatch(/IF v_by_owner THEN\s+UPDATE leads SET last_activity_at = now\(\)/);
    expect(capture.match(/UPDATE leads/g)).toHaveLength(1);
    // The flag is not saved with the contact.
    expect(capture).toContain("- 'by_owner'");
  });

  it("a match from the public gets a server-written title marked as not confirmed", () => {
    const capture = body("capture_lead", HISTORY_SQL);
    expect(capture).toContain("'Message through your card (sender not confirmed)'");
    expect(capture).toContain("VALUES (p_owner_id, v_lead_id, p_activity_type, v_title, v_description, now(), v_unconfirmed);");
    const booked = body("on_booking_created", HISTORY_SQL);
    expect(booked).toContain("v_is_existing AND v_unproven);");
    expect(booked).toMatch(/IF NOT v_unproven THEN\s+UPDATE leads SET/);
    expect(booked).toContain("'Booking request through your card (sender not confirmed)'");
  });
});

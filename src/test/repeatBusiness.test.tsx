import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, fireEvent } from "@testing-library/react";
import ReminderConsent from "@/components/ReminderConsent";
import {
  addMonths, consentGiven, consentLabel, customerReferralSettingsOf, fillReminderMessage, normalizeRefCode, refCodeFrom,
  referralActive, referralBanner, referralDecision, reminderDecision, reminderDue, reminderRuleOf, sameContact,
} from "@/lib/repeatBusiness";
import { cameFromCard, cardResults, monthStart, teaserOf, traceInvoice, weekOfMonth, type ResultsRows } from "@/lib/cardResults";
import { crossedWindow, dueInLastDay, lateCutoff } from "../../supabase/functions/_shared/noBacklog";
import { isTestSignIn, mayPurge } from "../../supabase/functions/purge-test-accounts/rule";

const read = (p: string) => readFileSync(p, "utf8");
const now = Date.parse("2027-01-20T15:00:00Z");
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

describe("shared rules are the same in the browser and on the server", () => {
  it("repeat business and card results are mirrored byte for byte", () => {
    expect(read("supabase/functions/_shared/repeatBusiness.ts")).toBe(read("src/lib/repeatBusiness.ts"));
    expect(read("supabase/functions/card-growth/results.ts")).toBe(read("src/lib/cardResults.ts"));
  });
});

describe("reminders: the customer's own yes is required", () => {
  const rule = reminderRuleOf({ reminder_months: 12, reminder_message: "", active: true });
  const ok = { paid: true, rule, consentAt: "2026-01-10T00:00:00Z", email: "casey@example.com", proIsDemo: false, proCanEmail: true, recipientIsDemo: false, suppressed: false, alreadySent: false, bookedAgain: false, due: "send" as const };

  it("the box starts empty and only the customer's tick turns it on", () => {
    let value = false;
    render(<ReminderConsent business="Mike's Heating" checked={value} onChange={(v) => { value = v; }} />);
    const box = screen.getByRole("checkbox", { name: "Send me reminders from Mike's Heating (you can unsubscribe anytime)" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    expect(value).toBe(true);
    expect(consentLabel("Mike's Heating")).toBe("Send me reminders from Mike's Heating (you can unsubscribe anytime)");
  });
  it("is on all four forms, never ticked ahead of time", () => {
    const forms = [
      "src/modules/public/pages/PublicBooking.tsx", "src/modules/card/components/PhotoQuote.tsx", "src/modules/public/pages/PublicCard.tsx",
      "src/modules/card/components/ModernCardLayout.tsx", "src/modules/card/skins/CardSkin.tsx", "src/modules/public/pages/ReviewLanding.tsx",
    ];
    for (const file of forms) {
      const src = read(file);
      expect(src, file).toContain("<ReminderConsent");
      expect(src, file).not.toMatch(/defaultChecked|remindMe[^\n]*useState\(true\)|remind: true/);
    }
    expect(read("src/components/ReminderConsent.tsx")).not.toMatch(/defaultChecked/);
  });
  it("only an explicit yes counts", () => {
    expect(consentGiven(true)).toBe(true);
    for (const v of [false, undefined, null, "true", "on", 1, {}]) expect(consentGiven(v)).toBe(false);
  });
  it("no consent means never sent, whatever else is true", () => {
    expect(reminderDecision(ok)).toEqual({ send: true });
    for (const consentAt of [null, undefined, "", "not a date"]) {
      expect(reminderDecision({ ...ok, consentAt })).toEqual({ send: false, reason: "no_consent" });
    }
  });
  it("the server saves consent only from a tick, with the date and the form, and never over an earlier yes", () => {
    const fn = read("supabase/functions/_shared/customerExtras.ts");
    expect(fn).toContain("if (!consentGiven(ticked) || !leadId || !consentSourceOf(source)) return false");
    expect(fn).toContain("reminder_consent_at: new Date().toISOString(), reminder_consent_source: source");
    expect(fn).toContain(".is('reminder_consent_at', null)");
    expect(read("supabase/functions/create-booking/index.ts")).toContain('recordReminderConsent(supabase, userId, saved?.lead_id, remind_me, "booking_form")');
    expect(read("supabase/functions/create-booking/index.ts")).toContain('recordReminderConsent(client, owner.id, result.lead_id, input.remindMe, "contact_form")');
    expect(read("supabase/functions/photo-quote/index.ts")).toContain("recordReminderConsent(client, loaded.owner.id, leadId, input.remindMe, 'photo_quote')");
    expect(read("supabase/functions/review-booster/index.ts")).toContain("'review_page')");
  });
  it("a pro can switch a customer's reminders off but never on", () => {
    const sql = read("drizzle/migrations/0070_repeat_business_and_customer_referrals.sql");
    expect(sql).toContain("IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN");
    expect(sql).toContain("NEW.reminder_consent_at := OLD.reminder_consent_at;");
    expect(sql).toMatch(/IF TG_OP = 'INSERT' THEN\s+NEW\.reminder_consent_at := NULL;/);
  });
  it("unsubscribed, blocked and demo addresses are never sent one", () => {
    expect(reminderDecision({ ...ok, suppressed: true })).toEqual({ send: false, reason: "unsubscribed" });
    expect(reminderDecision({ ...ok, recipientIsDemo: true })).toEqual({ send: false, reason: "demo" });
    expect(reminderDecision({ ...ok, proIsDemo: true })).toEqual({ send: false, reason: "demo" });
    const sender = read("supabase/functions/card-growth/reminders.ts");
    expect(sender).toContain("from('suppressed_emails')");
    expect(sender).toContain("sendManagedTemplateEmail(client, 'service-reminder'");
    expect(sender).not.toMatch(/resend/i);
  });
  it("Free is refused on the server, and one reminder goes per finished booking", () => {
    expect(reminderDecision({ ...ok, paid: false })).toEqual({ send: false, reason: "plan" });
    expect(reminderDecision({ ...ok, alreadySent: true })).toEqual({ send: false, reason: "already_sent" });
    expect(reminderDecision({ ...ok, bookedAgain: true })).toEqual({ send: false, reason: "booked_again" });
    expect(reminderDecision({ ...ok, rule: null })).toEqual({ send: false, reason: "no_rule" });
    expect(read("drizzle/migrations/0070_repeat_business_and_customer_referrals.sql")).toContain("CREATE UNIQUE INDEX IF NOT EXISTS scheduled_followups_service_reminder_key");
  });
  it("is due N months after the job, and is never sent more than 24 hours late", () => {
    expect(addMonths("2026-01-31T10:00:00Z", 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(addMonths("2026-01-20T15:00:00Z", 12).toISOString()).toBe("2027-01-20T15:00:00.000Z");
    expect(reminderDue("2026-01-20T15:00:00Z", 12, now)).toBe("send");
    expect(reminderDue("2026-01-19T16:00:00Z", 12, now)).toBe("send");
    expect(reminderDue("2026-01-19T14:00:00Z", 12, now)).toBe("missed");
    expect(reminderDue("2025-06-01T00:00:00Z", 12, now)).toBe("missed");
    expect(reminderDue("2026-01-21T00:00:00Z", 12, now)).toBe("wait");
    expect(reminderDecision({ ...ok, due: "missed" })).toEqual({ send: false, reason: "too_old" });
    expect(reminderDecision({ ...ok, due: "wait" })).toEqual({ send: false, reason: "not_due" });
  });
  it("reads a service's rule and fills in the message", () => {
    expect(reminderRuleOf({ reminder_months: null })).toBeNull();
    expect(reminderRuleOf({ reminder_months: 99 })).toBeNull();
    expect(reminderRuleOf({ reminder_months: 6, active: false })).toBeNull();
    expect(fillReminderMessage("Hi {first_name}, {months} since your {service} with {business}.", { firstName: "Sarah Jones", business: "Mike's Heating", service: "Furnace check", months: 12 }))
      .toBe("Hi Sarah, a year since your Furnace check with Mike's Heating.");
  });
  it("the other senders leave reminders alone", () => {
    expect(read("supabase/functions/process-followups/index.ts")).toContain("`(${REVIEW_TRIGGER},${REMINDER_TRIGGER})`");
  });
});

describe("customer referrals", () => {
  it("are off until the pro writes a reward, and stop after the end date", () => {
    expect(customerReferralSettingsOf(null).enabled).toBe(false);
    expect(customerReferralSettingsOf({ enabled: true, reward: "  " }).enabled).toBe(false);
    const on = customerReferralSettingsOf({ enabled: true, reward: "$20 off your next job", expiresOn: "2027-01-20" });
    expect(on).toEqual({ enabled: true, reward: "$20 off your next job", expiresOn: "2027-01-20" });
    expect(referralActive(on, true, now)).toBe(true);
    expect(referralActive(on, true, Date.parse("2027-01-22T00:00:00Z"))).toBe(false);
    expect(referralActive(on, false, now)).toBe(false);
  });
  it("blocks referring yourself: same email or same phone", () => {
    expect(sameContact({ email: "Sam@Example.com" }, { email: " sam@example.com " })).toBe(true);
    expect(sameContact({ phone: "(807) 555-0100" }, { phone: "+1 807 555 0100" })).toBe(true);
    expect(sameContact({ email: "sam@example.com", phone: "807-555-0100" }, { email: "alex@example.com", phone: "807-555-0199" })).toBe(false);
    expect(sameContact({ email: "", phone: "" }, { email: "", phone: "" })).toBe(false);
    const base = { active: true, codeFound: true, self: false, friendIsNew: true, alreadyReferred: false };
    expect(referralDecision(base)).toEqual({ ok: true });
    expect(referralDecision({ ...base, self: true })).toEqual({ ok: false, reason: "self" });
    expect(read("supabase/functions/_shared/customerExtras.ts")).toContain("sameContact(row.leads ?? {}, { email: input.email, phone: input.phone })");
  });
  it("one reward per new customer, and only through a real code while the offer is on", () => {
    const base = { active: true, codeFound: true, self: false, friendIsNew: true, alreadyReferred: false };
    expect(referralDecision({ ...base, friendIsNew: false })).toEqual({ ok: false, reason: "not_new" });
    expect(referralDecision({ ...base, alreadyReferred: true })).toEqual({ ok: false, reason: "already_referred" });
    expect(referralDecision({ ...base, codeFound: false })).toEqual({ ok: false, reason: "no_code" });
    expect(referralDecision({ ...base, active: false })).toEqual({ ok: false, reason: "off" });
    expect(read("drizzle/migrations/0070_repeat_business_and_customer_referrals.sql")).toContain("UNIQUE (user_id, referred_lead_id)");
  });
  it("codes are 8 clear characters, and lookups are limited per visitor", () => {
    const code = refCodeFrom(new Uint8Array([0, 1, 2, 3, 250, 251, 252, 253]));
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(normalizeRefCode(code.toLowerCase())).toBe(code);
    for (const bad of ["", "ABC", "ABCDEFG1", "ABCDEFGO", "../../etc", null, 12345678]) expect(normalizeRefCode(bad)).toBeNull();
    expect(read("supabase/functions/card-growth/index.ts")).toContain("overVisitorLimit(client, req, pro.id, 'refinfo', REFERRAL_LIMITS.lookupsPerHour)");
  });
  it("the banner shows a name only when the person who shared gave one", () => {
    expect(referralBanner({ firstName: "Sam Lee", reward: "$20 off your next job" })).toBe("Sam sent you. You both get $20 off your next job.");
    expect(referralBanner({ firstName: "", reward: "$20 off" })).toBe("A friend sent you. You both get $20 off.");
    expect(referralBanner({ firstName: null, reward: "$20 off" })).toBe("A friend sent you. You both get $20 off.");
  });
  it("the pro is told they give the reward, and only the server writes referral records", () => {
    expect(read("src/modules/repeat/components/RepeatBusinessSettings.tsx")).toContain("You honour this reward yourself. guzzl.pro does not pay it");
    const sql = read("drizzle/migrations/0070_repeat_business_and_customer_referrals.sql");
    expect(sql).toContain("GRANT SELECT ON public.customer_referrals TO authenticated;");
    expect(sql).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*customer_referral/);
    // The pro-to-pro referrals table is left alone.
    expect(sql).not.toMatch(/public\.referrals\b/);
  });
});

describe("card results: earnings tracing", () => {
  const pair = () => ({ month: 0, all: 0 });
  const rows: ResultsRows = {
    leads: [
      { id: "card", source: "card_form", created_at: "2027-01-05T12:00:00Z", from_customer: true },
      { id: "old", source: "booking", created_at: "2026-06-01T12:00:00Z", from_customer: null },
      { id: "hand", source: "manual", created_at: "2027-01-06T12:00:00Z", from_customer: null },
      { id: "self", source: "card_form", created_at: "2027-01-07T12:00:00Z", from_customer: false },
      { id: "friend", source: "card_form", created_at: "2027-01-08T12:00:00Z", from_customer: true },
      { id: "photo", source: "photo_quote", created_at: "2027-01-09T12:00:00Z", from_customer: true },
    ],
    referredLeadIds: ["friend"],
    bookings: [
      { id: "b1", lead_id: "card", created_at: "2027-01-10T12:00:00Z", from_customer: true, reminder_followup_id: null, deposit_invoice_id: "inv-dep" },
      { id: "b2", lead_id: "old", created_at: "2027-01-11T12:00:00Z", from_customer: true, reminder_followup_id: "r1", deposit_invoice_id: null },
      { id: "b3", lead_id: "hand", created_at: "2027-01-12T12:00:00Z", from_customer: false, reminder_followup_id: null, deposit_invoice_id: null },
    ],
    estimates: [
      { id: "e1", lead_id: "card", booking_id: null, sent_at: "2027-01-06T12:00:00Z", approved_at: "2027-01-07T12:00:00Z" },
      { id: "e2", lead_id: "hand", booking_id: null, sent_at: "2027-01-06T12:00:00Z", approved_at: null },
      { id: "e3", lead_id: "old", booking_id: null, sent_at: "2026-07-01T12:00:00Z", approved_at: null },
    ],
    jobs: [{ id: "j1", lead_id: "photo" }],
    invoices: [
      { id: "inv-est", lead_id: null, estimate_id: "e1", job_id: null, amount_paid: 400, paid_at: "2027-01-09T12:00:00Z", updated_at: null },
      { id: "inv-dep", lead_id: null, estimate_id: null, job_id: null, amount_paid: 50, paid_at: null, updated_at: "2027-01-16T12:00:00Z" },
      { id: "inv-job", lead_id: null, estimate_id: null, job_id: "j1", amount_paid: 120.5, paid_at: "2026-12-20T12:00:00Z", updated_at: null },
      { id: "inv-hand", lead_id: "hand", estimate_id: null, job_id: null, amount_paid: 999, paid_at: "2027-01-10T12:00:00Z", updated_at: null },
      { id: "inv-unpaid", lead_id: "card", estimate_id: null, job_id: null, amount_paid: 0, paid_at: null, updated_at: null },
    ],
    payments: [
      { invoice_id: "inv-est", amount: 100, paid_at: "2027-01-03T12:00:00Z" },
      { invoice_id: "inv-est", amount: 300, paid_at: "2027-01-09T12:00:00Z" },
      { invoice_id: "inv-job", amount: "120.50", paid_at: "2026-12-20T12:00:00Z" },
    ],
    views: { month: 40, all: 500 },
    taps: { call: { month: 2, all: 5 }, text: { month: 1, all: 2 }, email: pair(), book: { month: 3, all: 4 }, save: { month: 0, all: 1 } },
    remindersSent: { month: 1, all: 1 },
  };

  it("follows an invoice back through its contact, estimate, job or booking", () => {
    expect(traceInvoice(rows.invoices[0], rows)).toBe("card");
    expect(traceInvoice(rows.invoices[1], rows)).toBe("card");
    expect(traceInvoice(rows.invoices[2], rows)).toBe("card");
    expect(traceInvoice(rows.invoices[3], rows)).toBe("not_card");
    expect(traceInvoice({ id: "x", lead_id: null, estimate_id: null, job_id: null, amount_paid: 10, paid_at: null, updated_at: null }, rows)).toBe("unknown");
    expect(cameFromCard({ source: "card_form", from_customer: false })).toBe(false);
    expect(cameFromCard({ source: "manual", from_customer: null })).toBe(false);
    expect(cameFromCard({ source: "booking", from_customer: null })).toBe(true);
  });
  it("adds up only money that started on the card, this month and all time", () => {
    const r = cardResults(rows, now, 0);
    // January: 100 + 300 (estimate invoice) + 50 (deposit marked paid with no payment line). December's 120.50 is all-time only.
    expect(r.money).toEqual({ month: 450, all: 570.5 });
    expect(r.atLeast).toBe(false);
    expect(r.weeks.map((w) => w.amount)).toEqual([100, 300, 50, 0, 0]);
    expect(r.invoicesPaid).toEqual({ month: 2, all: 3 });
  });
  it('says "at least" when a paid invoice cannot be followed either way, and never counts it', () => {
    const r = cardResults({ ...rows, invoices: [...rows.invoices, { id: "loose", lead_id: null, estimate_id: null, job_id: null, amount_paid: 5000, paid_at: "2027-01-10T00:00:00Z", updated_at: null }] }, now, 0);
    expect(r.atLeast).toBe(true);
    expect(r.money).toEqual({ month: 450, all: 570.5 });
  });
  it("counts leads by source, with referrals and reminder bookings on their own lines", () => {
    const r = cardResults(rows, now, 0);
    expect(r.leads).toEqual({ month: 3, all: 4 });
    expect(r.leadsBySource.card_form).toEqual({ month: 1, all: 1 });
    expect(r.leadsBySource.referral).toEqual({ month: 1, all: 1 });
    expect(r.leadsBySource.photo_quote).toEqual({ month: 1, all: 1 });
    expect(r.leadsBySource.booking).toEqual({ month: 0, all: 1 });
    expect(r.leadsBySource.reminder).toEqual({ month: 1, all: 1 });
    expect(r.bookings).toEqual({ month: 2, all: 2 });
    expect(r.estimatesSent).toEqual({ month: 1, all: 2 });
    expect(r.estimatesAccepted).toEqual({ month: 1, all: 1 });
    expect(r.tapsTotal).toEqual({ month: 6, all: 12 });
    expect(r.empty).toBe(false);
  });
  it("uses the pro's own month and weeks", () => {
    expect(new Date(monthStart(Date.parse("2027-02-01T03:00:00Z"), -300)).toISOString()).toBe("2027-01-01T05:00:00.000Z");
    expect(weekOfMonth(Date.parse("2027-01-08T02:00:00Z"), -300)).toBe(0);
    expect(weekOfMonth(Date.parse("2027-01-31T12:00:00Z"), 0)).toBe(4);
  });
  it("is empty when nobody has come through the card", () => {
    const r = cardResults({ ...rows, leads: [rows.leads[2]], bookings: [], estimates: [], invoices: [], payments: [], referredLeadIds: [] }, now, 0);
    expect(r.empty).toBe(true);
    expect(r.money).toEqual({ month: 0, all: 0 });
  });
  it("Free gets the top two numbers only, cut down on the server", () => {
    const teaser = teaserOf(cardResults(rows, now, 0));
    expect(Object.keys(teaser).sort()).toEqual(["atLeast", "empty", "locked", "money", "views"]);
    expect(teaser.locked).toBe(true);
    const fn = read("supabase/functions/card-growth/index.ts");
    expect(fn).toContain("return json((await isPaidForRepeat(user.id)) ? results : teaserOf(results));");
    expect(read("src/modules/repeat/pages/CardResultsPage.tsx")).toContain('data-testid="results-locked"');
  });
});

describe("older scheduled checks: no backlog when they start working again", () => {
  it("acts only on what came due in the last 24 hours", () => {
    expect(dueInLastDay(hoursAgo(1), now)).toBe(true);
    expect(dueInLastDay(hoursAgo(24), now)).toBe(true);
    expect(dueInLastDay(hoursAgo(25), now)).toBe(false);
    expect(dueInLastDay(hoursAgo(-1), now)).toBe(false);
    expect(dueInLastDay(null, now)).toBe(false);
    expect(lateCutoff(now)).toBe(hoursAgo(24));
  });
  it("for 'N days after' checks, only records that reached the mark in the last day", () => {
    const w = crossedWindow(7, now);
    expect(w.to).toBe(new Date(now - 7 * 86_400_000).toISOString());
    expect(w.from).toBe(new Date(now - 8 * 86_400_000).toISOString());
  });
  it("both checks use the rule and accept the scheduler's own key", () => {
    const idle = read("supabase/functions/check-idle-leads/index.ts");
    const revenue = read("supabase/functions/process-revenue-automations/index.ts");
    for (const fn of [idle, revenue]) {
      expect(fn).toContain("authenticateCronRequest(req)");
      expect(fn).toContain("timingSafeEqual(bearer, expected)");
    }
    expect(idle).toContain('.gte("last_activity_at", window.from)');
    expect(idle).not.toContain("last_activity_at.is.null");
    expect(revenue).toContain('.lt("scheduled_for", lateCutoff(now.getTime()))');
    expect(revenue).toContain("dueInLastDay(run.scheduled_for, now.getTime())");
    expect(revenue).toContain('.gte("end_datetime", rebookWindow.from)');
    expect(revenue).toContain('.gte("last_activity_at", quietWindow.from)');
    expect(revenue).not.toContain("last_activity_at.is.null");
  });
});

describe("left-over test sign-ins", () => {
  it("only made-up test addresses with no profile are removed", () => {
    expect(isTestSignIn("agent-test+cd435b35@example.com")).toBe(true);
    expect(isTestSignIn("agent-test+c2-ee86a98c@example.com")).toBe(true);
    for (const email of ["gary@gmail.com", "someone@example.com", "agent-test+1@example.org", "agent-test+1@example.com.evil.io", "demo1@demo.cardpilot.app", "", null]) {
      expect(isTestSignIn(email)).toBe(false);
    }
    expect(mayPurge({ email: "agent-test+abc@example.com", hasProfile: false })).toBe(true);
    expect(mayPurge({ email: "agent-test+abc@example.com", hasProfile: true })).toBe(false);
    expect(read("supabase/functions/purge-test-accounts/index.ts")).toContain("authenticateCronRequest(req)");
  });
});

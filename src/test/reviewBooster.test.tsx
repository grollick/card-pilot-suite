import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import {
  DEFAULT_REVIEW_MESSAGE, REVIEW_ASK_GAP_DAYS, facebookReviewLink, fillReviewMessage, googleReviewLink, isFiveStarReviewBell,
  reviewAskDecision, reviewPageFor, reviewReminderDue, reviewSettingsOf,
} from "@/lib/reviewBooster";
import { UNSENT_UPLOAD_HOURS, unsentUploadPaths } from "@/lib/photoQuote";
import { ownQuotePhotoUrls } from "../../supabase/functions/create-booking/quote";

const read = (p: string) => readFileSync(p, "utf8");
const migration = read("drizzle/migrations/0069_review_booster_and_quote_cleanups.sql");

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));

describe("clean-up: quote requests are saved by the server only", () => {
  it("removes the public insert rule and the signed-out write access", () => {
    expect(migration).toContain('DROP POLICY IF EXISTS "Public can insert quote requests" ON public.quote_requests');
    expect(migration).toContain("REVOKE INSERT, UPDATE, DELETE ON public.quote_requests FROM anon");
  });
  it("the card form sends the details with the lead and never writes the table itself", () => {
    const form = read("src/modules/card/components/QuoteRequestForm.tsx");
    expect(form).not.toContain('from("quote_requests"');
    expect(form).toContain("quote: {");
    const server = read("supabase/functions/create-booking/index.ts");
    // Saved only after the lead passed the server's checks (real card, not an example card).
    expect(server.indexOf('client.from("quote_requests").insert')).toBeGreaterThan(server.indexOf('client.rpc("capture_lead"'));
    expect(server).toContain('kind: "form"');
  });
  it("keeps only pictures from the app's own card storage", () => {
    const base = "https://x.supabase.co";
    const own = `${base}/storage/v1/object/public/card-assets/quotes/u/1.jpg`;
    expect(ownQuotePhotoUrls([own, "https://evil.example.com/a.jpg", `${base}/storage/v1/object/public/other/1.jpg`, `${own}?x=1`, `${base}/storage/v1/object/public/card-assets/../secret`], base)).toEqual([own]);
  });
});

describe("clean-up: photo-quote uploads that were never sent", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  const owner = "11111111-1111-4111-8111-111111111111";
  const sent = "22222222-2222-4222-8222-222222222222";
  const unsent = "33333333-3333-4333-8333-333333333333";
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
  it("picks uploads older than a day whose request was never sent", () => {
    expect(UNSENT_UPLOAD_HOURS).toBe(24);
    expect(unsentUploadPaths([
      { name: `${owner}/${unsent}/0.jpg`, created_at: hoursAgo(25) },
      { name: `${owner}/${unsent}/1.jpg`, created_at: hoursAgo(30) },
    ], [sent], now)).toEqual([`${owner}/${unsent}/0.jpg`, `${owner}/${unsent}/1.jpg`]);
  });
  it("never picks a sent request's photos, a recent upload, or anything it does not recognise", () => {
    expect(unsentUploadPaths([
      { name: `${owner}/${sent}/0.jpg`, created_at: hoursAgo(500) },
      { name: `${owner}/${sent.toUpperCase()}/1.jpg`, created_at: hoursAgo(500) },
      { name: `${owner}/${unsent}/0.jpg`, created_at: hoursAgo(23.9) },
      { name: `${owner}/${unsent}/0.jpg`, created_at: null },
      { name: `${owner}/${unsent}/0.jpg`, created_at: "not a date" },
      { name: `${owner}/notes.txt`, created_at: hoursAgo(99) },
      { name: `${owner}/${unsent}/deep/0.jpg`, created_at: hoursAgo(99) },
      { name: `${owner}/${unsent}/0.png`, created_at: hoursAgo(99) },
    ], [sent], now)).toEqual([]);
  });
  it("runs from the hourly check with the server key only, and the database leaves sent requests out", () => {
    const fn = read("supabase/functions/photo-quote/index.ts");
    expect(fn).toContain("if (!bearer || !sameText(bearer, key)) return json({ error: 'Not allowed' }, 401)");
    expect(fn).toContain("unsentUploadPaths(rows, sent, now)");
    expect(read("supabase/functions/push-admin/index.ts")).toContain("body:JSON.stringify({action:'sweep'})");
    expect(migration).toContain("NOT EXISTS (SELECT 1 FROM public.quote_requests q WHERE q.id::text = split_part(o.name, '/', 2))");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.photo_quote_unsent_uploads(timestamptz, integer) TO service_role");
  });
});

describe("review booster: shared rules", () => {
  it("is the same file in the browser and on the server", () => {
    expect(read("supabase/functions/_shared/reviewBooster.ts")).toBe(read("src/lib/reviewBooster.ts"));
    expect(read("supabase/functions/photo-quote/shared.ts")).toBe(read("src/lib/photoQuote.ts"));
  });
  it("accepts only real Google review links", () => {
    expect(googleReviewLink("https://g.page/r/Cabc123/review")).toBe("https://g.page/r/Cabc123/review");
    expect(googleReviewLink("g.page/r/Cabc123/review")).toBe("https://g.page/r/Cabc123/review");
    expect(googleReviewLink("https://www.google.com/maps/place/Mikes+Plumbing")).toContain("google.com/maps/place");
    expect(googleReviewLink("https://search.google.com/local/writereview?placeid=abc")).toContain("writereview?placeid=abc");
    for (const bad of ["https://google.com.evil.com/maps", "https://evil.com/g.page", "https://www.google.com/search?q=x", "https://search.google.com/other", "javascript:alert(1)", "https://user:pw@g.page/r/x", "", null, 7]) {
      expect(googleReviewLink(bad), String(bad)).toBeNull();
    }
    expect(facebookReviewLink("facebook.com/mikesplumbing/reviews")).toBe("https://facebook.com/mikesplumbing/reviews");
    expect(facebookReviewLink("https://facebook.com.evil.com/x")).toBeNull();
    expect(facebookReviewLink("https://www.facebook.com/")).toBeNull();
  });
  it("reads saved settings with safe defaults: on, 2 hours, one reminder after 3 days, email", () => {
    expect(reviewSettingsOf(null)).toEqual({ enabled: true, googleUrl: "", facebookUrl: "", message: DEFAULT_REVIEW_MESSAGE, channel: "email", delayHours: 2, reminderDays: 3 });
    const s = reviewSettingsOf({ enabled: false, googleUrl: "https://evil.com", delayHours: 5, reminderDays: 0, channel: "sms", message: "  Hi {first_name}  " });
    expect(s).toMatchObject({ enabled: false, googleUrl: "", delayHours: 2, reminderDays: 0, channel: "email", message: "Hi {first_name}" });
    for (const h of [0, 2, 24, 48]) expect(reviewSettingsOf({ delayHours: h }).delayHours).toBe(h);
  });
  it("fills in the placeholders", () => {
    expect(fillReviewMessage("Hi {first_name}, thanks from {business}!", { firstName: "Sarah Jones", business: "Mike's Plumbing" })).toBe("Hi Sarah, thanks from Mike's Plumbing!");
    expect(fillReviewMessage("Hi {First_Name}", { firstName: "", business: "" })).toBe("Hi there");
  });
});

describe("review booster: no review gating", () => {
  const pro = { business: "Mike's Plumbing", firstName: "Mike", handle: "mike", googleUrl: "https://g.page/r/abc/review", facebookUrl: "" };
  it("the page is worked out from the pro's details only, with the same options in the same order", () => {
    const page = reviewPageFor(pro);
    expect(page.heading).toBe("How did Mike's Plumbing do?");
    expect(page.options.map((o) => o.kind)).toEqual(["google", "card"]);
    expect(page.options.map((o) => o.label)).toEqual(["Leave a Google review", "Leave a review on Mike's card"]);
    expect(page.privateLabel).toBe("Something not right? Message Mike privately");
    // Extra input (a rating, a customer, anything) cannot change it: the function does not read it.
    for (const extra of [{ rating: 1 }, { rating: 5 }, { happy: false }, { customer: "x" }]) {
      expect(reviewPageFor({ ...pro, ...extra } as never)).toEqual(page);
    }
    expect(reviewPageFor.length).toBe(1);
  });
  it("the page is the same on every plan: Free shows the Google and Facebook buttons too", () => {
    const page = reviewPageFor({ ...pro, facebookUrl: "https://facebook.com/mike" });
    expect(page.options.map((o) => o.kind)).toEqual(["google", "card", "facebook"]);
    expect(page.privateLabel).toContain("Message Mike privately");
    // A plan passed in changes nothing, and the server does not look the plan up for the page.
    expect(reviewPageFor({ ...pro, facebookUrl: "https://facebook.com/mike", paid: false } as never)).toEqual(page);
    const fn = read("supabase/functions/review-booster/index.ts");
    const pageBlock = fn.slice(fn.indexOf("body?.action === 'page'"), fn.indexOf("body?.action === 'click'"));
    expect(pageBlock).not.toMatch(/isPaidForReviews|effectiveTier|paid/);
    // Free can save the links: the fields sit outside the paid-only settings.
    const ui = read("src/modules/reviews/components/ReviewBoosterSettings.tsx");
    expect(ui.slice(ui.indexOf("if (!paid)"), ui.indexOf("const preview"))).toContain("{linkFields}");
  });
  it("the server sends the same page whatever the link token says, and nothing in the code asks for a rating first", () => {
    const fn = read("supabase/functions/review-booster/index.ts");
    const pageBlock = fn.slice(fn.indexOf("body?.action === 'page'"), fn.indexOf("body?.action === 'click'"));
    // The page is built before the token is looked at, and the reply carries only the page.
    expect(pageBlock.indexOf("reviewPageFor(")).toBeLessThan(pageBlock.indexOf("askFor("));
    expect(pageBlock).toContain("return json({ found: true, business, example: pro.is_demo, ...page })");
    for (const file of ["supabase/functions/review-booster/index.ts", "supabase/functions/_shared/reviewRequests.ts", "src/modules/public/pages/ReviewLanding.tsx", "supabase/functions/_shared/transactional-email-templates/review-request.tsx"]) {
      const src = read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(src, file).not.toMatch(/\brating\b|\bstars?\b|\bsatisfied\b|\bsatisfaction\b|\bhappy\b|\bscore\b/i);
    }
    expect(migration.slice(migration.indexOf("FUNCTION public.queue_review_request"), migration.indexOf("DROP TRIGGER IF EXISTS trg_queue_review_request"))).not.toMatch(/rating|review_text/);
  });

  describe("the page a customer opens", () => {
    beforeEach(() => invoke.mockReset());
    const open = (url: string) => render(
      <HelmetProvider><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[url]}><Routes><Route path="/review/:handle" element={<ReviewLandingLazy />} /></Routes></MemoryRouter>
      </QueryClientProvider></HelmetProvider>,
    );
    it.each([["/review/mike"], ["/review/mike?t=some-token"], ["/review/mike?rating=1&stars=5"]])("shows every option at once, side by side, for %s", async (url) => {
      invoke.mockResolvedValue({ data: { found: true, business: "Mike's Plumbing", example: false, ...reviewPageFor(pro) }, error: null });
      open(url);
      await waitFor(() => expect(screen.getByRole("heading", { name: "How did Mike's Plumbing do?" })).toBeTruthy());
      const google = screen.getByRole("link", { name: "Leave a Google review" });
      const card = screen.getByRole("link", { name: "Leave a review on Mike's card" });
      expect(google.getAttribute("href")).toBe("https://g.page/r/abc/review");
      expect(card.getAttribute("href")).toBe("/mike?review=1");
      // Equal buttons: the same styling, in one two-column row.
      expect(google.className).toBe(card.className);
      expect(screen.getByTestId("review-options").className).toContain("grid-cols-2");
      expect(Array.from(screen.getByTestId("review-options").children).map((el) => el.getAttribute("data-review-option"))).toEqual(["google", "card"]);
      // The private message is offered on the same screen, below, with no step before the buttons.
      expect(screen.getByTestId("review-private-toggle").textContent).toBe("Something not right? Message Mike privately");
      expect(document.querySelectorAll('input[type="radio"], [role="radio"], [role="slider"]').length).toBe(0);
      fireEvent.click(screen.getByTestId("review-private-toggle"));
      expect(screen.getByTestId("review-private-form")).toBeTruthy();
      expect(screen.getByRole("link", { name: "Leave a Google review" })).toBeTruthy();
      expect(screen.getByText("Powered by guzzl.pro")).toBeTruthy();
    });
  });
});

import ReviewLandingLazy from "@/modules/public/pages/ReviewLanding";

describe("review booster: who gets asked", () => {
  const now = Date.parse("2027-03-01T12:00:00Z");
  const ok = { paid: true, enabled: true, email: "casey@example.com", proIsDemo: false, proCanEmail: true, recipientIsDemo: false, suppressed: false, lastAskedAt: null, now };
  const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
  it("asks a customer with an email on a paid plan", () => {
    expect(reviewAskDecision(ok)).toEqual({ send: true });
  });
  it("Free is refused on the server", () => {
    expect(reviewAskDecision({ ...ok, paid: false })).toEqual({ send: false, reason: "plan" });
    const sender = read("supabase/functions/_shared/reviewRequests.ts");
    expect(sender).toContain("isPaidForReviews(ask.user_id)");
    expect(sender).toContain("tierAtLeast(KEY_FOR_TIER[await effectiveTier(userId)], REVIEW_MIN_TIER)");
    expect(migration).toContain("IF public.account_is_free_tier(NEW.user_id) THEN RETURN NEW; END IF;");
  });
  it("asks at most once in 90 days", () => {
    expect(REVIEW_ASK_GAP_DAYS).toBe(90);
    expect(reviewAskDecision({ ...ok, lastAskedAt: daysAgo(1) })).toEqual({ send: false, reason: "asked_recently" });
    expect(reviewAskDecision({ ...ok, lastAskedAt: daysAgo(89.9) })).toEqual({ send: false, reason: "asked_recently" });
    expect(reviewAskDecision({ ...ok, lastAskedAt: daysAgo(90) })).toEqual({ send: true });
    expect(reviewAskDecision({ ...ok, lastAskedAt: daysAgo(200) })).toEqual({ send: true });
  });
  it("never asks someone who unsubscribed, a demo account, or without an email", () => {
    expect(reviewAskDecision({ ...ok, suppressed: true })).toEqual({ send: false, reason: "unsubscribed" });
    expect(reviewAskDecision({ ...ok, proIsDemo: true })).toEqual({ send: false, reason: "demo" });
    expect(reviewAskDecision({ ...ok, recipientIsDemo: true })).toEqual({ send: false, reason: "demo" });
    expect(reviewAskDecision({ ...ok, email: "" })).toEqual({ send: false, reason: "no_email" });
    expect(reviewAskDecision({ ...ok, email: "not-an-email" })).toEqual({ send: false, reason: "no_email" });
    expect(reviewAskDecision({ ...ok, enabled: false })).toEqual({ send: false, reason: "off" });
    expect(reviewAskDecision({ ...ok, proCanEmail: false })).toEqual({ send: false, reason: "account" });
    // The blocked list is read when the message is due, not only when it was queued.
    expect(read("supabase/functions/_shared/reviewRequests.ts")).toContain("client.from('suppressed_emails').select('id').eq('email', email)");
  });
  it("sends the one reminder only to a customer who has done nothing yet", () => {
    const row = { status: "sent", reminder_at: daysAgo(0.1), reminder_sent_at: null, opened_at: null, review_clicks: {} };
    expect(reviewReminderDue(row, false, now)).toBe(true);
    expect(reviewReminderDue({ ...row, reminder_at: new Date(now + 1000).toISOString() }, false, now)).toBe(false);
    expect(reviewReminderDue({ ...row, reminder_at: null }, false, now)).toBe(false);
    expect(reviewReminderDue({ ...row, reminder_sent_at: daysAgo(0) }, false, now)).toBe(false);
    expect(reviewReminderDue({ ...row, opened_at: daysAgo(1) }, false, now)).toBe(false);
    expect(reviewReminderDue({ ...row, review_clicks: { google: daysAgo(1) } }, false, now)).toBe(false);
    expect(reviewReminderDue(row, true, now)).toBe(false);
  });
  it("queues one ask per booking or job and can never stop the booking from being saved", () => {
    expect(migration).toContain("CREATE TRIGGER trg_queue_review_request AFTER UPDATE OF status ON public.bookings");
    expect(migration).toContain("CREATE TRIGGER trg_queue_review_request AFTER UPDATE OF status ON public.jobs");
    expect(migration).toContain("scheduled_followups_review_booking_key");
    expect(migration).toContain("EXCEPTION WHEN OTHERS THEN");
    // The ordinary follow-up sender leaves review requests to their own rules.
    expect(read("supabase/functions/process-followups/index.ts")).toContain('.not("trigger_type", "in", `(${REVIEW_TRIGGER},${REMINDER_TRIGGER})`)');
    // They go out from the hourly check, and only the server can start that.
    expect(read("supabase/functions/push-admin/index.ts")).toContain("body:JSON.stringify({action:'process'})");
    const booster = read("supabase/functions/review-booster/index.ts");
    expect(booster.slice(booster.indexOf("body?.action === 'process'"), booster.indexOf("body?.action === 'page'"))).toContain("if (failure) return json({ error: 'Not allowed' }, 401)");
  });
  it("the email names the business and how to reach it, and leaves the unsubscribe link to the mail service", () => {
    const email = read("supabase/functions/_shared/transactional-email-templates/review-request.tsx");
    expect(email).toContain("{contactLine ? ` ${business}: ${contactLine}.` : ''}");
    expect(email).toContain("Powered by <Link");
    expect(email).not.toMatch(/Are you a service professional|onboarding/);
    expect(email.match(/<Button /g)?.length).toBe(1);
  });
  it("marks a 5-star review alert for the celebration hook", () => {
    expect(isFiveStarReviewBell({ type: "new_review", title: "New 5-star review from Casey" })).toBe(true);
    expect(isFiveStarReviewBell({ type: "new_review", title: "New 4-star review from Casey" })).toBe(false);
    expect(isFiveStarReviewBell({ type: "new_lead", title: "New 5-star review from Casey" })).toBe(false);
    expect(read("src/modules/notifications/components/NotificationWatcher.tsx")).toContain("FIVE_STAR_REVIEW_EVENT");
  });
});

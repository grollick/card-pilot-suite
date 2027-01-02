import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  addCardsToSitemap, applyShareMeta, cardPreviewPages, cardShareMeta, cardSharePath, DEFAULT_SHARE_IMAGE, shareImageUrl,
} from "@/lib/cardShareMeta";
import { isCustomerReview, reviewSummary, TESTIMONIALS_HEADING, CUSTOMER_REVIEWS_HEADING } from "@/lib/reviewKinds";
import { cleanHandle, forgetWantedHandle, rememberWantedHandle, wantedHandle } from "@/lib/wantedHandle";
import {
  ADMIN_LIMITS, limitRefusal, limitsFor, MARKETING_EMAIL_TYPES, recipientsOf, senderNameFor, USER_LIMITS,
} from "../../supabase/functions/send-email/limits";
import { cardSitemapEntries } from "../../supabase/functions/sitemap/cards";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

const fn = (name: string) => readFileSync(`supabase/functions/${name}`, "utf8");

describe("emails go out from guzzl.pro's own verified address", () => {
  const senders = ["send-email/index.ts", "process-followups/index.ts", "_shared/reviewRequests.ts", "track-card-view/index.ts"];

  it.each(senders)("%s no longer uses the Resend test sender", (file) => {
    const src = fn(file);
    expect(src).not.toMatch(/onboarding@resend\.dev/);
    expect(src).not.toMatch(/api\.resend\.com/);
    expect(src).toContain("sendManagedTemplateEmail");
  });

  it("the caller can never choose the sender", () => {
    const src = fn("send-email/index.ts");
    expect(src).not.toMatch(/\bfrom\b[^\n]*=\s*body/);
    expect(src).toMatch(/const \{ to, subject, html, reply_to, email_type, lead_id \} = body/);
    expect(src).toContain("fromName = senderNameFor(profile)");
  });

  it("a pro's email carries their name and replies go to the pro", () => {
    expect(senderNameFor({ company: "Mike's Plumbing", name: "Mike" })).toBe("Mike's Plumbing via guzzl.pro");
    expect(senderNameFor({ name: "Mike Reynolds" })).toBe("Mike Reynolds via guzzl.pro");
    expect(senderNameFor(null)).toBe("guzzl.pro");
    expect(fn("send-email/index.ts")).toContain("replyTo = isEmail(profile.email) ? profile.email.trim() : BUSINESS_CONTACT_EMAIL");
    expect(fn("_shared/reviewRequests.ts")).toContain("replyTo: pro.email ? customerReplyTo(pro.email)");
    expect(fn("process-followups/index.ts")).toContain("replyTo: profile.email ? customerReplyTo(profile.email)");
  });

  it("only a signed-in, confirmed, unsuspended account can send", () => {
    const src = fn("send-email/index.ts");
    expect(src).toContain("if (claimsError || !userId) return json({ error: \"Unauthorized\" }, 401)");
    expect(src).toContain("EMAIL_UNCONFIRMED_CODE");
    expect(src).toContain("ACCOUNT_SUSPENDED_CODE");
  });

  it("every send is written to the log with the account, and the limits count those rows", () => {
    const src = fn("send-email/index.ts");
    expect(src).toContain('.eq("metadata->>user_id", userId)');
    expect(src).toContain("user_id: userId, first_contact: firstContact.has(recipient)");
  });

  it("bulk and promotional types are refused rather than sent on the app address", () => {
    for (const type of ["campaign", "cold_outreach", "sequence", "rebook"]) expect(MARKETING_EMAIL_TYPES.has(type)).toBe(true);
    for (const type of ["custom", "follow_up", "booking_confirmation"]) expect(MARKETING_EMAIL_TYPES.has(type)).toBe(false);
  });

  it("a review request goes out once per booking and is counted per account", () => {
    const src = fn("_shared/reviewRequests.ts");
    expect(src).toContain("`${reminder ? 'review-reminder' : 'review-ask'}-${ask.id}`");
    expect(src).toContain("REVIEW_LIMITS.perAccountPerHour");
    expect(fn("send-review-request/index.ts")).not.toContain("sendManagedTemplateEmail");
  });
});

describe("sending limits", () => {
  const none = { sentLastHour: 0, sentLastDay: 0, newRecipientsLastDay: 0 };
  const one = { recipients: 1, newRecipients: 0 };

  it("50 an hour and 150 a day for an account; more for admins", () => {
    expect(USER_LIMITS.perHour).toBe(50);
    expect(limitsFor(true)).toBe(ADMIN_LIMITS);
    expect(limitRefusal(USER_LIMITS, { ...none, sentLastHour: 49 }, one)).toBeNull();
    expect(limitRefusal(USER_LIMITS, { ...none, sentLastHour: 50 }, one)).toMatch(/Hourly/);
    expect(limitRefusal(USER_LIMITS, { ...none, sentLastDay: USER_LIMITS.perDay }, one)).toMatch(/Daily/);
    expect(limitRefusal(ADMIN_LIMITS, { ...none, sentLastHour: 50 }, one)).toBeNull();
  });

  it("only so many people can be emailed for the first time in a day", () => {
    const used = { ...none, newRecipientsLastDay: USER_LIMITS.newRecipientsPerDay };
    expect(limitRefusal(USER_LIMITS, used, { recipients: 1, newRecipients: 1 })).toMatch(/new people/);
    expect(limitRefusal(USER_LIMITS, used, { recipients: 1, newRecipients: 0 })).toBeNull();
  });

  it("one request cannot carry a long list", () => {
    expect(limitRefusal(USER_LIMITS, none, { recipients: USER_LIMITS.perRequest + 1, newRecipients: 0 })).toMatch(/at a time/);
  });

  it("addresses are checked, lower-cased and not repeated", () => {
    expect(recipientsOf(" Sam@Example.com ")).toEqual(["sam@example.com"]);
    expect(recipientsOf(["a@example.com", "A@example.com"])).toEqual(["a@example.com"]);
    expect(recipientsOf("not an address")).toBeNull();
    expect(recipientsOf(["a@example.com", "x <b@example.com>"])).toBeNull();
    expect(recipientsOf([])).toBeNull();
  });
});

describe("link previews for cards", () => {
  const row = {
    handle: "mikes-plumbing", slug: null, name: "Mike Reynolds", company: "Mike's Plumbing", job_title: "Plumber",
    city: "Thunder Bay", tagline: "Leaks fixed the same day", listed: true,
    photo_url: "https://x.supabase.co/storage/v1/object/public/card-assets/u1/avatar.png?t=5",
    cover_url: "https://x.supabase.co/storage/v1/object/public/card-assets/u1/cover.png?t=9",
  };

  it("shows the pro's name, trade, city and picture", () => {
    const meta = cardShareMeta(row)!;
    expect(meta.url).toBe("https://guzzl.pro/mikes-plumbing");
    expect(meta.shareTitle).toBe("Mike Reynolds | Plumber in Thunder Bay");
    expect(meta.title).toBe("Mike Reynolds | Plumber in Thunder Bay | guzzl.pro");
    expect(meta.description).toBe("Mike's Plumbing. Plumber in Thunder Bay. Leaks fixed the same day");
    expect(meta.image).toBe("https://x.supabase.co/storage/v1/render/image/public/card-assets/u1/cover.png?width=1200&height=630&resize=cover&quality=80&t=9");
  });

  it("falls back to the photo, then the site picture, and never invents wording", () => {
    expect(cardShareMeta({ ...row, cover_url: null })!.image).toContain("/render/image/public/card-assets/u1/avatar.png?width=1200&height=630");
    const bare = cardShareMeta({ handle: "sam" })!;
    expect(bare.image).toBe(DEFAULT_SHARE_IMAGE);
    expect(bare.shareTitle).toBe("Local service pro");
    expect(shareImageUrl("javascript:alert(1)")).toBeNull();
    expect(shareImageUrl("https://images.example.com/a.jpg")).toBe("https://images.example.com/a.jpg");
  });

  it("an extra card has its own address", () => {
    expect(cardShareMeta({ ...row, slug: "roofing" })!.url).toBe("https://guzzl.pro/mikes-plumbing/roofing");
    expect(cardSharePath("mike", "../admin")).toBeNull();
    expect(cardSharePath("a/b")).toBeNull();
  });

  it("the page the robots read carries the card's tags once each, with text escaped", () => {
    const html = applyShareMeta(readFileSync("index.html", "utf8"), cardShareMeta({ ...row, name: 'Mike "The <b>Pipe</b>" Reynolds' })!);
    for (const key of ['property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"', 'name="twitter:image"', 'name="description"', 'rel="canonical"']) {
      expect(html.split(key).length - 1, key).toBe(1);
    }
    expect(html).toContain("<title>Mike &quot;The &lt;b&gt;Pipe&lt;/b&gt;&quot; Reynolds | Plumber in Thunder Bay | guzzl.pro</title>");
    expect(html).toContain('<meta property="og:url" data-rh="true" content="https://guzzl.pro/mikes-plumbing">');
    expect(html).not.toContain("Digital Business Card with Booking for Local Service Pros");
    expect(html).toContain('<div id="root"></div>');
  });

  it("writes one page per card, capped, and never over an address the app uses", () => {
    const rows = [row, { ...row, slug: "roofing" }, { ...row, handle: "app" }, { ...row, handle: "plumber-in-thunder-bay" }, { ...row, handle: "bad handle" }, row];
    const pages = cardPreviewPages(rows, "<html><head><title>x</title></head><body></body></html>", 10);
    expect(pages.map((p) => p.file)).toEqual(["mikes-plumbing/index.html", "mikes-plumbing/roofing/index.html"]);
    expect(cardPreviewPages(rows, "<html><head></head></html>", 1)).toHaveLength(1);
  });

  it("the build adds listed cards to the sitemap, once", () => {
    const pages = cardPreviewPages([row, { ...row, handle: "unconfirmed", listed: false }], "<html><head></head></html>", 10);
    const xml = addCardsToSitemap('<urlset>\n  <url><loc>https://guzzl.pro/</loc></url>\n</urlset>', pages);
    expect(xml).toContain("<loc>https://guzzl.pro/mikes-plumbing</loc>");
    expect(xml).not.toContain("unconfirmed");
    expect(addCardsToSitemap(xml, pages)).toBe(xml);
  });

  it("the sitemap function lists main and extra cards of confirmed accounts only", () => {
    const entries = cardSitemapEntries([
      { handle: "mike", slug: null, listed: true, updated_at: "2026-12-30T10:00:00Z" },
      { handle: "mike", slug: "roofing", listed: true },
      { handle: "new-pro", slug: null, listed: false },
      { handle: "bad handle", listed: true },
    ]);
    expect(entries.map((e) => e.path)).toEqual(["/mike", "/mike/roofing"]);
    expect(entries[0].lastmod).toBe("2026-12-30T10:00:00.000Z");
    expect(fn("sitemap/index.ts")).toContain('rpc("get_card_share_list")');
  });
});

describe("reviews and testimonials", () => {
  const reviews = [
    { id: "1", rating: 5, from_customer: false },
    { id: "2", rating: 3, from_customer: true },
    { id: "3", rating: 4, from_customer: true },
    { id: "4", rating: 5 },
  ];

  it("only reviews a customer left carry stars and are counted", () => {
    const kinds = reviewSummary(reviews);
    expect(kinds.count).toBe(2);
    expect(kinds.average).toBe(3.5);
    expect(kinds.testimonials.map((r) => r.id)).toEqual(["1", "4"]);
    expect(kinds.ordered.map((r) => r.id)).toEqual(["2", "3", "1", "4"]);
    expect(kinds.heading).toBe(CUSTOMER_REVIEWS_HEADING);
    expect(isCustomerReview({ rating: 5 })).toBe(false);
  });

  it("a card with only pro-entered words shows testimonials, no rating", () => {
    const kinds = reviewSummary([{ rating: 5, from_customer: false }]);
    expect(kinds.count).toBe(0);
    expect(kinds.average).toBe(0);
    expect(kinds.heading).toBe(TESTIMONIALS_HEADING);
  });

  it("the marker is set by the server and the marketplace rating reads only customer reviews", () => {
    const sql = readFileSync("drizzle/migrations/0038_public_card_checks_share_list_review_marker.sql", "utf8");
    expect(sql).toMatch(/NEW\.from_customer := false;/);
    expect(sql).toMatch(/NEW\.rating := OLD\.rating;/);
    expect(fn("submit-review/index.ts")).toContain("from_customer: fromCustomer");
    for (const file of ["src/hooks/useMarketplace.ts", "src/hooks/useOnDutyMap.ts"]) {
      expect(readFileSync(file, "utf8")).toContain('.eq("from_customer", true)');
    }
  });
});

describe("only a card the public can see counts as live", () => {
  it("the database rule is one function, used by every listing and badge rule", () => {
    const sql = readFileSync("drizzle/migrations/0038_public_card_checks_share_list_review_marker.sql", "utf8");
    expect(sql).toMatch(/c\.is_primary OR public\.account_card_limit\(p_user_id\) <> 1/);
    for (const name of ["get_public_profiles", "get_on_duty_locations", "get_on_duty_providers", "get_services_by_handle",
      "get_availability_by_user", "get_busy_times_by_user", "get_public_card_profile", "check_referral_activation",
      "recalculate_trust_score", "recalculate_verification_level"]) {
      const at = sql.indexOf(`FUNCTION public.${name}(`);
      expect(at, name).toBeGreaterThan(-1);
      const body = sql.slice(at, sql.indexOf("$function$;", at));
      expect(body, name).toContain("public.account_has_public_card(");
      expect(body, name).not.toMatch(/status = 'published'/);
    }
  });

  it.each(["submit-review/index.ts", "create-booking/index.ts", "track-card-view/index.ts", "generate-wallet-pass/index.ts"])(
    "%s asks the database rule instead of looking for any published card", (file) => {
      const src = fn(file);
      expect(src).toContain('rpc("account_has_public_card"');
      expect(src).not.toMatch(/from\("cards"\)[^\n]*"published"/);
    });
});

describe("card not found page", () => {
  beforeEach(() => { rpc.mockReset(); localStorage.clear(); });

  const show = async (props: { handle?: string; extraCard?: boolean }) => {
    const { default: CardNotFound } = await import("@/modules/public/components/CardNotFound");
    const helmet: any = {};
    render(
      <HelmetProvider context={helmet}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter><CardNotFound {...props} /></MemoryRouter>
        </QueryClientProvider>
      </HelmetProvider>,
    );
  };

  it("offers a search, a way home and the name when it is free, and asks not to be listed", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await show({ handle: "Mikes-Plumbing" });
    expect(screen.getByRole("heading", { name: "We can't find that card" })).toBeInTheDocument();
    expect(screen.getByRole("search")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the guzzl.pro home page" })).toHaveAttribute("href", "/");
    const claim = await screen.findByRole("link", { name: "Create your free card" });
    expect(claim).toHaveAttribute("href", "/onboarding?handle=mikes-plumbing");
    expect(rpc).toHaveBeenCalledWith("is_handle_available", { p_handle: "mikes-plumbing" });
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, nofollow"));
  });

  it("does not offer a name that is taken, not a plain name, or an extra-card address", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await show({ handle: "taken-name" });
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(screen.queryByTestId("claim-handle")).toBeNull();
    rpc.mockClear();
    await show({ handle: "mike", extraCard: true });
    await show({ handle: "../../etc" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("remembers the wanted name for a day, and only a plain name", () => {
    expect(cleanHandle("Mikes-Plumbing")).toBe("mikes-plumbing");
    for (const bad of ["a", "has space", "a--b", "-lead", "plumber-in-thunder-bay", "x".repeat(31), "<script>"]) expect(cleanHandle(bad)).toBeNull();
    rememberWantedHandle("Mikes-Plumbing");
    expect(wantedHandle()).toBe("mikes-plumbing");
    localStorage.setItem("guzzl:wanted_handle", JSON.stringify({ handle: "mikes-plumbing", at: Date.now() - 25 * 60 * 60 * 1000 }));
    expect(wantedHandle()).toBeNull();
    rememberWantedHandle("ok-name");
    forgetWantedHandle();
    expect(wantedHandle()).toBeNull();
  });
});

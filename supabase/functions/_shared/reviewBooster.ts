// Review booster: the shared rules for asking a customer for a review after a finished job.
// Mirrored byte-for-byte in supabase/functions/_shared/reviewBooster.ts (parity test), so the
// browser and the server never disagree on a link, a limit or who gets asked.
//
// Policy: no review gating. Every customer gets the same ask with the same public review link.
// Nothing in this file reads how happy a customer is, and nothing may be added that does.

/** The lowest plan that sends review requests for the pro. Free gets the link to send by hand. */
export const REVIEW_MIN_TIER = "pro" as const;
/** Hours after the job is marked done. */
export const REVIEW_DELAYS = [0, 2, 24, 48] as const;
/** Days before the one reminder. 0 means no reminder. */
export const REVIEW_REMINDERS = [0, 2, 3, 5, 7] as const;
/** A customer is asked at most once in this many days. */
export const REVIEW_ASK_GAP_DAYS = 90;
export const REVIEW_LIMITS = { messageChars: 600, privateMessageChars: 1500, nameChars: 120, perAccountPerHour: 10, visitorPerHour: 5 } as const;
export const DEFAULT_REVIEW_MESSAGE = "Hi {first_name}, thanks for choosing {business}. If you have a minute, a review would mean a lot to us.";
export const REVIEW_TRIGGER = "review_request";
/** Sent to the page when a 5-star review alert arrives, for the celebration that comes with the motion pack. */
export const FIVE_STAR_REVIEW_EVENT = "guzzl:five-star-review";

export interface ReviewSettings {
  enabled: boolean;
  googleUrl: string;
  facebookUrl: string;
  message: string;
  channel: "email";
  delayHours: number;
  reminderDays: number;
}

function parseHttps(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 500) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    url.protocol = "https:";
    return url;
  } catch {
    return null;
  }
}

/** A Google review link: google.com/maps, g.page or search.google.com/local/writereview. Anything else is refused. */
export function googleReviewLink(raw: unknown): string | null {
  const url = parseHttps(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  const ok = host === "g.page"
    || ((host === "google.com" || host === "www.google.com" || host === "maps.google.com") && (host === "maps.google.com" || path === "/maps" || path.startsWith("/maps/")))
    || (host === "search.google.com" && path.startsWith("/local/writereview"));
  return ok ? url.toString() : null;
}

/** A Facebook page or reviews link. */
export function facebookReviewLink(raw: unknown): string | null {
  const url = parseHttps(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const ok = (host === "facebook.com" || host === "www.facebook.com" || host === "m.facebook.com" || host === "fb.com") && url.pathname.length > 1;
  return ok ? url.toString() : null;
}

/** The pro's saved review settings (profiles.review_settings). Nothing saved means on, with the defaults. */
export function reviewSettingsOf(raw: unknown): ReviewSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const delay = Number(r.delayHours);
  const reminder = Number(r.reminderDays);
  const message = typeof r.message === "string" ? r.message.trim().slice(0, REVIEW_LIMITS.messageChars) : "";
  return {
    enabled: r.enabled !== false,
    googleUrl: googleReviewLink(r.googleUrl) ?? "",
    facebookUrl: facebookReviewLink(r.facebookUrl) ?? "",
    message: message || DEFAULT_REVIEW_MESSAGE,
    // Text messages are not set up, so email is the only channel.
    channel: "email",
    delayHours: (REVIEW_DELAYS as readonly number[]).includes(delay) ? delay : 2,
    reminderDays: (REVIEW_REMINDERS as readonly number[]).includes(reminder) ? reminder : 3,
  };
}

export const firstNameOf = (name: unknown): string => (typeof name === "string" ? name.trim().split(/\s+/)[0] ?? "" : "").slice(0, 40);

/** The pro's wording with {first_name} and {business} filled in. */
export function fillReviewMessage(template: string, values: { firstName?: string | null; business?: string | null }): string {
  const first = firstNameOf(values.firstName) || "there";
  const business = (values.business || "").trim() || "us";
  return (template || DEFAULT_REVIEW_MESSAGE)
    .replace(/\{\s*first_name\s*\}/gi, first)
    .replace(/\{\s*business\s*\}/gi, business)
    .trim();
}

export type ReviewOptionKind = "google" | "card" | "facebook";
export interface ReviewOption { kind: ReviewOptionKind; label: string; href: string }
export interface ReviewPage {
  heading: string;
  /** Equal buttons, always in this order. */
  options: ReviewOption[];
  privateLabel: string;
}

/**
 * What the review page shows. It takes only the pro's own details, so every customer of that pro
 * sees the same options in the same order. There is no rating step and no customer input here.
 */
export function reviewPageFor(pro: { business: string; firstName: string; handle: string; googleUrl?: string | null; facebookUrl?: string | null; paid: boolean }): ReviewPage {
  const first = firstNameOf(pro.firstName) || pro.business;
  const google = pro.paid ? googleReviewLink(pro.googleUrl) : null;
  const facebook = pro.paid ? facebookReviewLink(pro.facebookUrl) : null;
  const options: ReviewOption[] = [];
  if (google) options.push({ kind: "google", label: "Leave a Google review", href: google });
  options.push({ kind: "card", label: `Leave a review on ${first}'s card`, href: `/${pro.handle}?review=1` });
  if (facebook) options.push({ kind: "facebook", label: "Leave a Facebook review", href: facebook });
  return { heading: `How did ${pro.business} do?`, options, privateLabel: `Something not right? Message ${first} privately` };
}

export type ReviewAskSkip = "plan" | "off" | "no_email" | "demo" | "account" | "unsubscribed" | "asked_recently";

/** Whether a queued ask may go out now. Never looks at the job, a rating or anything about how it went. */
export function reviewAskDecision(input: {
  paid: boolean; enabled: boolean; email: string | null | undefined;
  proIsDemo: boolean; proCanEmail: boolean; recipientIsDemo: boolean; suppressed: boolean;
  lastAskedAt: string | Date | null | undefined; now: number;
}): { send: true } | { send: false; reason: ReviewAskSkip } {
  if (!input.paid) return { send: false, reason: "plan" };
  if (!input.enabled) return { send: false, reason: "off" };
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return { send: false, reason: "no_email" };
  if (input.proIsDemo || input.recipientIsDemo) return { send: false, reason: "demo" };
  if (!input.proCanEmail) return { send: false, reason: "account" };
  if (input.suppressed) return { send: false, reason: "unsubscribed" };
  if (input.lastAskedAt) {
    const last = new Date(input.lastAskedAt).getTime();
    if (Number.isFinite(last) && input.now - last < REVIEW_ASK_GAP_DAYS * 86_400_000) return { send: false, reason: "asked_recently" };
  }
  return { send: true };
}

/** The one reminder goes only to a customer who has not opened the page, tapped a button or left a review. */
export function reviewReminderDue(row: { status: string; reminder_at: string | null; reminder_sent_at: string | null; opened_at: string | null; review_clicks: unknown }, reviewedSince: boolean, now: number): boolean {
  if (row.status !== "sent" || !row.reminder_at || row.reminder_sent_at) return false;
  if (new Date(row.reminder_at).getTime() > now) return false;
  if (row.opened_at || reviewedSince) return false;
  const clicks = row.review_clicks && typeof row.review_clicks === "object" ? Object.keys(row.review_clicks as object) : [];
  return clicks.length === 0;
}

/** A bell alert for a new 5-star review from a customer. */
export function isFiveStarReviewBell(bell: { type?: string | null; title?: string | null } | null | undefined): boolean {
  return bell?.type === "new_review" && /^New 5-star review\b/.test(bell.title || "");
}

// Repeat business: the shared rules for service reminders and customer referrals.
// Mirrored byte-for-byte in supabase/functions/_shared/repeatBusiness.ts (parity test), so the
// browser and the server never disagree on consent, a due date, a code or who may be rewarded.
//
// Consent (Canada's anti-spam law): a reminder goes only to a customer who ticked the box themselves.
// The box is never ticked for them, and a contact without a recorded yes is never sent one.

/** The lowest plan that sends reminders and runs customer referrals. */
export const REPEAT_MIN_TIER = "pro" as const;
export const REMINDER_TRIGGER = "service_reminder";
/** A reminder is sent only within this many hours of its due time. Older ones are skipped, never sent late. */
export const REMINDER_LATE_HOURS = 24;
export const REMINDER_LIMITS = { messageChars: 600, minMonths: 1, maxMonths: 36, perAccountPerHour: 20 } as const;
export const DEFAULT_REMINDER_MESSAGE = "Hi {first_name}, it's been {months} since your {service} with {business}. If you'd like to book the next one, here's the link.";

export const CONSENT_SOURCES = ["booking_form", "photo_quote", "contact_form", "review_page"] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];
export const CONSENT_SOURCE_LABEL: Record<ConsentSource, string> = {
  booking_form: "booking form", photo_quote: "photo quote", contact_form: "contact form", review_page: "review page",
};
/** The wording next to the box. The box starts empty on every form. */
export const consentLabel = (business: string) => `Send me reminders from ${(business || "").trim() || "this business"} (you can unsubscribe anytime)`;
/** Only an explicit yes counts. Anything else, including a missing value, is no. */
export const consentGiven = (value: unknown): boolean => value === true;
export const consentSourceOf = (value: unknown): ConsentSource | null =>
  (CONSENT_SOURCES as readonly string[]).includes(value as string) ? (value as ConsentSource) : null;

const firstWord = (name: unknown): string => (typeof name === "string" ? name.trim().split(/\s+/)[0] ?? "" : "").slice(0, 40);
const validEmail = (email: unknown): email is string => typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// ── Service reminders ───────────────────────────────────────────────────────────────────────────

export interface ReminderRule { months: number; message: string }

/** A service's reminder, or null when it has none. */
export function reminderRuleOf(service: { reminder_months?: unknown; reminder_message?: unknown; active?: unknown } | null | undefined): ReminderRule | null {
  if (!service || service.active === false) return null;
  const months = Number(service.reminder_months);
  if (!Number.isInteger(months) || months < REMINDER_LIMITS.minMonths || months > REMINDER_LIMITS.maxMonths) return null;
  const message = typeof service.reminder_message === "string" ? service.reminder_message.trim().slice(0, REMINDER_LIMITS.messageChars) : "";
  return { months, message: message || DEFAULT_REMINDER_MESSAGE };
}

/** The same day N months later (UTC); the last day of the month when that day does not exist. */
export function addMonths(date: Date | string | number, months: number): Date {
  const d = new Date(date);
  const day = d.getUTCDate();
  const out = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()));
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(day, last));
  return out;
}

export type ReminderDue = "wait" | "send" | "missed";
/** "wait" before the due time, "send" within 24 hours after it, "missed" once it is older than that. */
export function reminderDue(completedAt: string | Date | null | undefined, months: number, now: number): ReminderDue {
  const done = completedAt ? new Date(completedAt).getTime() : NaN;
  if (!Number.isFinite(done)) return "missed";
  const due = addMonths(done, months).getTime();
  if (due > now) return "wait";
  return now - due <= REMINDER_LATE_HOURS * 3_600_000 ? "send" : "missed";
}

export const monthsLabel = (months: number) => (months === 12 ? "a year" : months === 1 ? "a month" : `${months} months`);

/** The pro's wording with {first_name}, {business}, {service} and {months} filled in. */
export function fillReminderMessage(template: string, values: { firstName?: string | null; business?: string | null; service?: string | null; months: number }): string {
  return (template || DEFAULT_REMINDER_MESSAGE)
    .replace(/\{\s*first_name\s*\}/gi, firstWord(values.firstName) || "there")
    .replace(/\{\s*business\s*\}/gi, (values.business || "").trim() || "us")
    .replace(/\{\s*service\s*\}/gi, (values.service || "").trim() || "last visit")
    .replace(/\{\s*months\s*\}/gi, monthsLabel(values.months))
    .trim();
}

export type ReminderSkip = "plan" | "no_rule" | "no_consent" | "no_email" | "demo" | "account" | "unsubscribed" | "already_sent" | "booked_again" | "not_due" | "too_old";

/** Whether one customer's reminder may go out now. No recorded yes from the customer means never. */
export function reminderDecision(input: {
  paid: boolean; rule: ReminderRule | null; consentAt: string | Date | null | undefined; email: string | null | undefined;
  proIsDemo: boolean; proCanEmail: boolean; recipientIsDemo: boolean; suppressed: boolean;
  alreadySent: boolean; bookedAgain: boolean; due: ReminderDue;
}): { send: true } | { send: false; reason: ReminderSkip } {
  if (!input.paid) return { send: false, reason: "plan" };
  if (!input.rule) return { send: false, reason: "no_rule" };
  if (!input.consentAt || !Number.isFinite(new Date(input.consentAt).getTime())) return { send: false, reason: "no_consent" };
  if (!validEmail(input.email)) return { send: false, reason: "no_email" };
  if (input.proIsDemo || input.recipientIsDemo) return { send: false, reason: "demo" };
  if (!input.proCanEmail) return { send: false, reason: "account" };
  if (input.suppressed) return { send: false, reason: "unsubscribed" };
  if (input.alreadySent) return { send: false, reason: "already_sent" };
  if (input.bookedAgain) return { send: false, reason: "booked_again" };
  if (input.due === "wait") return { send: false, reason: "not_due" };
  if (input.due === "missed") return { send: false, reason: "too_old" };
  return { send: true };
}

/** The booking page with the service picked and the reminder it came from. */
export const reminderBookLink = (handle: string, serviceId: string, token: string) =>
  `https://guzzl.pro/book/${encodeURIComponent(handle)}?service=${encodeURIComponent(serviceId)}&rm=${encodeURIComponent(token)}`;

// ── Customer referrals ──────────────────────────────────────────────────────────────────────────

export const REFERRAL_LIMITS = { rewardChars: 80, codeLength: 8, lookupsPerHour: 30 } as const;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface CustomerReferralSettings { enabled: boolean; reward: string; expiresOn: string }

/** The pro's saved referral settings. Nothing saved means off. A reward is needed to be on. */
export function customerReferralSettingsOf(raw: unknown): CustomerReferralSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const reward = typeof r.reward === "string" ? r.reward.replace(/\s+/g, " ").trim().slice(0, REFERRAL_LIMITS.rewardChars) : "";
  const expiresOn = typeof r.expiresOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.expiresOn) && Number.isFinite(Date.parse(r.expiresOn)) ? r.expiresOn : "";
  return { enabled: r.enabled === true && !!reward, reward, expiresOn };
}

/** On, on a plan that includes it, with a reward, and not past its end date (the end date itself still counts). */
export function referralActive(settings: CustomerReferralSettings, paid: boolean, now: number): boolean {
  if (!paid || !settings.enabled || !settings.reward) return false;
  if (settings.expiresOn && now >= Date.parse(`${settings.expiresOn}T00:00:00Z`) + 36 * 3_600_000) return false;
  return true;
}

/** A share code as typed or pasted, or null when it is not one. */
export function normalizeRefCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  return code.length === REFERRAL_LIMITS.codeLength && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
}
/** A share code from random bytes. No look-alike letters. */
export function refCodeFrom(bytes: ArrayLike<number>): string {
  let out = "";
  for (let i = 0; i < REFERRAL_LIMITS.codeLength; i++) out += CODE_LETTERS[(bytes[i] ?? 0) % CODE_LETTERS.length];
  return out;
}

const digits = (phone: unknown) => (typeof phone === "string" ? phone.replace(/\D/g, "").slice(-10) : "");
/** The same person: the same email, or the same phone number. */
export function sameContact(a: { email?: string | null; phone?: string | null }, b: { email?: string | null; phone?: string | null }): boolean {
  const ea = (a.email || "").trim().toLowerCase(), eb = (b.email || "").trim().toLowerCase();
  if (ea && ea === eb) return true;
  const pa = digits(a.phone), pb = digits(b.phone);
  return pa.length >= 7 && pa === pb;
}

export type ReferralSkip = "off" | "no_code" | "self" | "not_new" | "already_referred";
/** Whether a friend who came through a share link is recorded. One reward per new customer; never yourself. */
export function referralDecision(input: { active: boolean; codeFound: boolean; self: boolean; friendIsNew: boolean; alreadyReferred: boolean }): { ok: true } | { ok: false; reason: ReferralSkip } {
  if (!input.active) return { ok: false, reason: "off" };
  if (!input.codeFound) return { ok: false, reason: "no_code" };
  if (input.self) return { ok: false, reason: "self" };
  if (!input.friendIsNew) return { ok: false, reason: "not_new" };
  if (input.alreadyReferred) return { ok: false, reason: "already_referred" };
  return { ok: true };
}

/** The line on the card. The name is shown only when the person who shared gave one. */
export function referralBanner(input: { firstName?: string | null; reward: string }): string {
  const first = firstWord(input.firstName);
  return `${first ? `${first} sent you.` : "A friend sent you."} You both get ${input.reward}.`;
}
export const referralShareLink = (handle: string, code: string) => `https://guzzl.pro/${encodeURIComponent(handle)}?ref=${code}`;
export const referrerFirstName = firstWord;

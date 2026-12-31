// Sending rules for emails a signed-in account sends through send-email.
// Kept apart from the handler so the numbers and decisions can be tested on their own.

/** Bulk and promotional email never goes out on the app's own sending address. */
export const MARKETING_EMAIL_TYPES: ReadonlySet<string> = new Set(["campaign", "cold_outreach", "sequence", "rebook"]);
export const MARKETING_EMAIL_CODE = "marketing_email_unavailable";
export const MARKETING_EMAIL_MESSAGE =
  "Bulk and promotional email isn't set up yet, so this was not sent. One-to-one messages to your contacts still work.";

export interface SendLimits {
  perHour: number;
  perDay: number;
  /** People this account has never emailed before, per day. */
  newRecipientsPerDay: number;
  /** Addresses in one request. */
  perRequest: number;
}

export const USER_LIMITS: SendLimits = { perHour: 50, perDay: 150, newRecipientsPerDay: 20, perRequest: 10 };
export const ADMIN_LIMITS: SendLimits = { perHour: 200, perDay: 1000, newRecipientsPerDay: 200, perRequest: 10 };

export const limitsFor = (isAdmin: boolean): SendLimits => (isAdmin ? ADMIN_LIMITS : USER_LIMITS);

export interface SendUsage {
  sentLastHour: number;
  sentLastDay: number;
  newRecipientsLastDay: number;
}

/** Why this request is refused, or null when it may go ahead. */
export function limitRefusal(
  limits: SendLimits,
  usage: SendUsage,
  request: { recipients: number; newRecipients: number },
): string | null {
  if (request.recipients > limits.perRequest) return `You can email up to ${limits.perRequest} people at a time.`;
  if (usage.sentLastHour + request.recipients > limits.perHour) return "Hourly email limit reached. Please try again later.";
  if (usage.sentLastDay + request.recipients > limits.perDay) return "Daily email limit reached. Please try again tomorrow.";
  if (request.newRecipients > 0 && usage.newRecipientsLastDay + request.newRecipients > limits.newRecipientsPerDay) {
    return `You can email up to ${limits.newRecipientsPerDay} new people a day. Please try again tomorrow.`;
  }
  return null;
}

const EMAIL = /^[^@\s<>"',;]+@[^@\s<>"',;]+\.[^@\s<>"',;]+$/;
export const isEmail = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 255 && EMAIL.test(value.trim());

/** The addresses in a request, trimmed, lower-cased and without repeats; null when any is not an address. */
export function recipientsOf(to: unknown): string[] | null {
  const list = Array.isArray(to) ? to : [to];
  if (list.length === 0 || !list.every(isEmail)) return null;
  return [...new Set(list.map((v) => (v as string).trim().toLowerCase()))];
}

/** "Mike's Plumbing via guzzl.pro" for a pro's own email; the address itself is always guzzl.pro's. */
export function senderNameFor(profile: { name?: string | null; company?: string | null } | null | undefined): string {
  const name = (profile?.company || profile?.name || "").replace(/\s+/g, " ").trim().slice(0, 40);
  return name ? `${name} via guzzl.pro` : "guzzl.pro";
}

/** A pro's own message only goes to someone who got in touch first. */
export const NOT_A_CUSTOMER_CODE = "recipient_not_a_customer";
export const NOT_A_CUSTOMER_MESSAGE =
  "You can email people who contacted you through your card, booking page or the marketplace. This contact was added by hand, so email them from your own inbox.";

const CUSTOMER_SOURCES: ReadonlySet<string> = new Set(["card_form", "booking", "marketplace"]);

/**
 * True when the server recorded that this contact reached out to the pro (`leads.from_customer`,
 * which a browser can never set). Older rows have no marker, so their source decides.
 */
export function reachedOutFirst(lead: { from_customer?: boolean | null; source?: string | null } | null | undefined): boolean {
  if (!lead) return false;
  if (typeof lead.from_customer === "boolean") return lead.from_customer;
  return CUSTOMER_SOURCES.has(lead.source ?? "");
}

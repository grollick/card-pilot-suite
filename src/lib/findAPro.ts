import { SITE_ORIGIN } from "@/lib/siteSchema";

/** Trades shown as large tiles on the Find a pro page. `slug` is what /discover/<slug> matches against a pro's trade. */
export const POPULAR_TRADES = [
  { label: "Plumbing", slug: "plumber" },
  { label: "Electrical", slug: "electrician" },
  { label: "Landscaping", slug: "landscaper" },
  { label: "Snow Removal", slug: "snow-removal" },
  { label: "Roofing", slug: "roofer" },
  { label: "Cleaning", slug: "cleaner" },
  { label: "Painting", slug: "painter" },
  { label: "Handyman", slug: "handyman" },
  { label: "HVAC", slug: "hvac" },
  { label: "General Contractor", slug: "general-contractor" },
  { label: "Lawn Care", slug: "lawn-care" },
  { label: "Junk Removal", slug: "junk-removal" },
] as const;

const tidy = (v: string) => v.trim().replace(/\s+/g, " ");
export const toSlug = (v: string) =>
  tidy(v).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * Where the hero search goes. A trade we know opens its own results page
 * (/discover/<trade>/<town>); anything else is passed to /discover as search text.
 */
export function searchPath(what: string, where: string, tradeNames: string[] = []): string {
  const want = tidy(what).toLowerCase();
  const town = tidy(where);
  const tile = POPULAR_TRADES.find((t) => t.label.toLowerCase() === want);
  const trade = tile?.slug ?? (tradeNames.some((n) => n.toLowerCase() === want) ? toSlug(want) : "");
  if (trade) return town && toSlug(town) ? `/discover/${trade}/${toSlug(town)}` : `/discover/${trade}`;
  const params = new URLSearchParams();
  if (want) params.set("q", tidy(what));
  if (town) params.set("where", town);
  const query = params.toString();
  return query ? `/discover?${query}` : "/discover";
}

export const MAX_PROS_SHOWN = 6;
export const MIN_PROS_BEFORE_HELP = 3;

/**
 * Which real pros to show for the visitor's area. Never pads the list:
 * with fewer than three, the page shows the real ones plus the "we'll find someone" box.
 */
export function prosForArea<T extends { city: string | null; service_area: string | null }>(
  listings: T[] | null | undefined,
  area: string,
): { pros: T[]; needsHelpBox: boolean } {
  const town = tidy(area).toLowerCase();
  const matched = (listings ?? []).filter((l) =>
    town.length < 2 ? true : !!(l.city?.toLowerCase().includes(town) || l.service_area?.toLowerCase().includes(town)),
  );
  return { pros: matched.slice(0, MAX_PROS_SHOWN), needsHelpBox: matched.length < MIN_PROS_BEFORE_HELP };
}

/** Signup link a customer passes on to a pro they know. Nothing about the pro is sent to or saved by guzzl.pro. */
export const CUSTOMER_INVITE_LINK = `${SITE_ORIGIN}/auth?mode=signup&utm_source=customer_invite`;

/** The ready-to-send message. The customer sends it themselves. */
export function inviteMessage(proName: string, trade: string): string {
  const name = tidy(proName);
  const job = tidy(trade);
  const hello = name ? `Hi ${name},` : "Hi,";
  const why = job
    ? `I'd like to hire you for ${job.toLowerCase()} work through guzzl.pro.`
    : "I'd like to hire you through guzzl.pro.";
  return `${hello} ${why} It's a free card for local pros where customers can ask for a quote, book a time and pay an invoice. Set yours up here: ${CUSTOMER_INVITE_LINK}`;
}

export const smsLink = (message: string) => `sms:?&body=${encodeURIComponent(message)}`;

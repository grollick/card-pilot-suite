/**
 * "Is this really the customer?" proof for a booking made through a public card.
 *
 * Anyone can type any name and email into a public booking form, so a booking only counts toward
 * a pro's badge, "Jobs booked" and referral reward after the person at that email address taps the
 * link in the booking email. The link carries a random token; the database keeps only its hash, so
 * the pro (who can read their own bookings) can never rebuild the link.
 */

/** A confirmation link works for this long after the booking was made (enforced in the database). */
export const CONFIRM_LINK_DAYS = 30;

/** 32 random bytes, base64url: 43 characters. */
export const CONFIRM_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function newConfirmToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 of the token as 64 hex characters: the only form that is ever stored. */
export async function hashConfirmToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The link in the booking email: the pro's card, which confirms and then shows the card. */
export function confirmLink(handle: string, token: string): string {
  return `https://guzzl.pro/${encodeURIComponent(handle)}?confirm=${token}`;
}

/** A booking gets a confirmation link only when a customer made it and left an email address. */
export function needsConfirmLink(input: { selfBooked: boolean; email?: string | null }): boolean {
  return !input.selfBooked && Boolean(input.email?.trim());
}

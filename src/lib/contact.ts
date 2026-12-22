/**
 * The one business contact address for guzzl.pro.
 * Mirrored byte-for-byte in src/lib/contact.ts and supabase/functions/_shared/contact.ts (parity test).
 */
export const BUSINESS_CONTACT_EMAIL = "hello@guzzl.pro";
export const BUSINESS_CONTACT_MAILTO = `mailto:${BUSINESS_CONTACT_EMAIL}`;

/** Reply-to for a pro's notice about one customer; never trust an invalid address. */
export function customerReplyTo(email: unknown): string {
  const value = typeof email === "string" ? email.trim() : "";
  return value.length <= 255 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)
    ? value
    : BUSINESS_CONTACT_EMAIL;
}

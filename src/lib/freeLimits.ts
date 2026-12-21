/**
 * Free plan caps on what a pro adds by hand. Customers are never turned away:
 * leads and bookings that come from a customer are always saved, even over the cap.
 * This file is mirrored byte-for-byte between the app and the server (parity test).
 */
export const FREE_CONTACT_LIMIT = 20;
export const FREE_SERVICE_LIMIT = 3;
export const FREE_CONTACT_MESSAGE = `Free includes ${FREE_CONTACT_LIMIT} contacts. Upgrade to add more.`;
export const FREE_SERVICE_MESSAGE = `Free includes ${FREE_SERVICE_LIMIT} services. Upgrade to add more.`;
export const FREE_CONTACT_CODE = "free_contact_limit";

/** Ways a pro adds a contact by hand. Everything else comes from a customer. */
export const BY_HAND_SOURCES = ["manual", "import", "business_card"] as const;
export const isByHandSource = (source?: string | null): boolean =>
  (BY_HAND_SOURCES as readonly string[]).includes(source || "");

/** True only when the signed-in owner adds a brand-new contact by hand on Free at or over the cap. */
export function contactBlocked(input: {
  tier: string;
  addedByOwner: boolean;
  source?: string | null;
  isExisting?: boolean;
  count: number;
}): boolean {
  if (input.tier !== "free") return false;
  if (!input.addedByOwner || !isByHandSource(input.source)) return false;
  if (input.isExisting) return false;
  return input.count >= FREE_CONTACT_LIMIT;
}

/** True when a Free account already lists the allowed number of services. */
export function serviceBlocked(input: { tier: string; count: number }): boolean {
  return input.tier === "free" && input.count >= FREE_SERVICE_LIMIT;
}

/** Picks out the plain limit message from a server error, or null when the error is something else. */
export function freeLimitMessage(error: unknown): string | null {
  const text = typeof error === "string" ? error : (error as { message?: string } | null)?.message || "";
  if (text.includes(FREE_CONTACT_MESSAGE)) return FREE_CONTACT_MESSAGE;
  if (text.includes(FREE_SERVICE_MESSAGE)) return FREE_SERVICE_MESSAGE;
  return null;
}

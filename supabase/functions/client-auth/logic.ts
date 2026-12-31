// Pure rules for customer sign-in. No runtime-specific imports so tests can load it.

/** Sign-in methods that only work from the inbox of the account's address. */
const INBOX_METHODS = new Set(["otp", "magiclink", "recovery", "invite"]);

/**
 * True when this session was opened from the inbox of the account's current address:
 * an emailed link was used, and the address has not been changed since.
 */
export function inboxProven(amr: unknown, emailChangedAt: string | null | undefined): boolean {
  if (!Array.isArray(amr)) return false;
  const changed = emailChangedAt ? new Date(emailChangedAt).getTime() : null;
  if (changed !== null && Number.isNaN(changed)) return false;
  return amr.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const { method, timestamp } = entry as { method?: unknown; timestamp?: unknown };
    if (typeof method !== "string" || !INBOX_METHODS.has(method)) return false;
    if (changed === null) return true;
    return typeof timestamp === "number" && timestamp * 1000 > changed;
  });
}

/**
 * A contact's saved name and phone are copied into a customer account only when the signed-in
 * person has proven they receive mail at that address: the address was confirmed earlier, or
 * this very session was opened from an emailed link. A password sign-up alone proves nothing.
 */
export function maySeeSavedDetails(
  emailConfirmedAt: string | null | undefined,
  amr: unknown,
  emailChangedAt: string | null | undefined,
): boolean {
  return Boolean(emailConfirmedAt) || inboxProven(amr, emailChangedAt);
}

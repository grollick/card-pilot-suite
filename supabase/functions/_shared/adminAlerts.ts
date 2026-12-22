import { BUSINESS_CONTACT_EMAIL } from "./contact.ts";

/**
 * Owner and admin alerts always go to the business mailbox.
 * The business mailbox is confirmed, so admin accounts no longer get a copy.
 * Set this back to true to send each admin account's own email a copy again.
 */
export const ADMIN_ALERT_FALLBACK_TO_ACCOUNT_EMAIL = false;

export interface AdminAlertRecipient {
  email: string;
  /** Stable, address-free part for the send's idempotency key. */
  keyPart: string;
}

/** Who gets an admin alert: the business mailbox first, then admin accounts, each address once. */
export function adminAlertRecipients(
  accounts: { id: string; email: string | null | undefined }[],
  copyToAccounts: boolean = ADMIN_ALERT_FALLBACK_TO_ACCOUNT_EMAIL,
): AdminAlertRecipient[] {
  const out: AdminAlertRecipient[] = [{ email: BUSINESS_CONTACT_EMAIL, keyPart: "contact" }];
  if (!copyToAccounts) return out;
  const seen = new Set([BUSINESS_CONTACT_EMAIL.toLowerCase()]);
  for (const account of accounts) {
    const email = account.email?.trim();
    if (!email || seen.has(email.toLowerCase())) continue;
    seen.add(email.toLowerCase());
    out.push({ email, keyPart: account.id });
  }
  return out;
}

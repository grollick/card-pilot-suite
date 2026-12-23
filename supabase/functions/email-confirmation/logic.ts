// Rules for guzzl.pro's own "confirm your email" link. Pure, so the app's tests can check them.
export const RESEND_WAIT_SECONDS = 60;
export const MAX_EMAILS_PER_DAY = 5;
export const LINK_VALID_HOURS = 48;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Seconds the person must wait before another confirmation email goes out. 0 means send now. */
export function resendWaitSeconds(sentAt: string[], now: number): number {
  const recent = sentAt.map((s) => Date.parse(s)).filter((t) => Number.isFinite(t) && now - t < DAY_MS).sort((a, b) => b - a);
  if (!recent.length) return 0;
  if (recent.length >= MAX_EMAILS_PER_DAY) {
    return Math.ceil((recent[MAX_EMAILS_PER_DAY - 1] + DAY_MS - now) / 1000);
  }
  const sinceLast = now - recent[0];
  return sinceLast < RESEND_WAIT_SECONDS * 1000 ? Math.ceil((RESEND_WAIT_SECONDS * 1000 - sinceLast) / 1000) : 0;
}

export interface ConfirmationLink { email: string; expires_at: string; used_at: string | null }

/** A link works once, before it expires, and only for the address the account still signs in with. */
export function linkUsable(link: ConfirmationLink | null | undefined, now: number, accountEmail: string | null | undefined): boolean {
  if (!link || link.used_at) return false;
  const expires = Date.parse(link.expires_at);
  if (!Number.isFinite(expires) || expires <= now) return false;
  const a = (link.email || "").trim().toLowerCase();
  const b = (accountEmail || "").trim().toLowerCase();
  return !!a && a === b;
}

export function confirmUrl(token: string): string {
  return `https://guzzl.pro/confirm-email?token=${token}`;
}

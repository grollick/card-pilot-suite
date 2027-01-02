// Automatic follow-up emails (Settings > Notifications): which queued follow-ups may still go out.
// Pure rules with no imports, so the tests read the same code the server runs.

/** A follow-up is sent only within this many hours of its send time. Older ones are skipped, never sent late. */
export const FOLLOWUP_MAX_LATE_HOURS = 24;

export type FollowupDue = "wait" | "send" | "missed";

/** The oldest send time that may still go out. */
export function followupCutoff(now: number): string {
  return new Date(now - FOLLOWUP_MAX_LATE_HOURS * 3_600_000).toISOString();
}

/**
 * "wait" before its time, "send" within the last 24 hours, "missed" when it is older than that.
 * A missed follow-up is marked skipped, so a sender that was down for days never mails a backlog.
 * A send time that cannot be read is treated as missed.
 */
export function followupDue(sendAt: string | Date | null | undefined, now: number): FollowupDue {
  const at = sendAt ? new Date(sendAt).getTime() : NaN;
  if (!Number.isFinite(at)) return "missed";
  if (at > now) return "wait";
  return now - at <= FOLLOWUP_MAX_LATE_HOURS * 3_600_000 ? "send" : "missed";
}

export type FollowupSkip = "account" | "off" | "no_email" | "demo" | "unsubscribed";

/** Why a due follow-up must not be sent, or null when it may go. */
export function followupSkipReason(input: {
  proFound: boolean; enabled: boolean; proSuspended: boolean; proConfirmed: boolean; proIsDemo: boolean;
  email: string | null | undefined; recipientIsDemo: boolean; suppressed: boolean;
}): FollowupSkip | null {
  if (!input.proFound || input.proSuspended || !input.proConfirmed) return "account";
  if (!input.enabled) return "off";
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "no_email";
  if (input.proIsDemo || input.recipientIsDemo) return "demo";
  if (input.suppressed) return "unsubscribed";
  return null;
}

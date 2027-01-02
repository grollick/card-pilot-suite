// The "no backlog" rule for scheduled checks: when a check starts working again after being down,
// it acts only on what came due in the last 24 hours. Anything older is skipped, never sent late.

export const LATE_LIMIT_HOURS = 24;
const LIMIT_MS = LATE_LIMIT_HOURS * 3_600_000;

/** The oldest due time that may still be acted on. */
export const lateCutoff = (now: number): string => new Date(now - LIMIT_MS).toISOString();

/** True when something due at `dueAt` may still be acted on: due already, and no more than 24 hours ago. */
export function dueInLastDay(dueAt: string | Date | number | null | undefined, now: number): boolean {
  const at = dueAt == null ? NaN : new Date(dueAt).getTime();
  return Number.isFinite(at) && at <= now && now - at <= LIMIT_MS;
}

/**
 * For "N days after X" checks: the window X must fall in for the N-day mark to have been reached
 * in the last 24 hours. Older records crossed the mark while the check was down and are left alone.
 */
export function crossedWindow(days: number, now: number): { from: string; to: string } {
  const mark = now - Math.max(0, days) * 86_400_000;
  return { from: new Date(mark - LIMIT_MS).toISOString(), to: new Date(mark).toISOString() };
}

import { addYears, differenceInDays } from "date-fns";

export function betaBadge(expiry: string | null | undefined, active: boolean, now = new Date()) {
  if (!active) return null;
  if (!expiry) return { daysLeft: null };
  const end = new Date(expiry);
  if (!Number.isFinite(end.getTime()) || end <= now) return null;
  return { daysLeft: end > addYears(now, 1) ? null : differenceInDays(end, now) };
}
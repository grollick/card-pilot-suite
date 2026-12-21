// Pure date rules for scanned receipts. No runtime-specific imports so tests can load it.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar day written as YYYY-MM-DD. */
export function isRealDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * The date to hand back for a scanned receipt: the one printed on it, or null.
 * Null when nothing clear was read, when it is not a real day, or when it is after `today`.
 * The scanner never makes a date up; the screen falls back to today.
 */
export function cleanReceiptDate(value: unknown, today: string): string | null {
  if (!isRealDate(value)) return null;
  return value > today ? null : value;
}

/** Latest "today" anywhere on Earth (UTC+14), used when the screen did not say what day it is there. */
export function latestToday(now = new Date()): string {
  return new Date(now.getTime() + 14 * 3600 * 1000).toISOString().slice(0, 10);
}

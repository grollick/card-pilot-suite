/** Today's date where the user is (their device's time zone), as YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/**
 * The date to put on a scanned receipt's expense: the date read from the receipt,
 * or today when none was read, it is not a real day, or it is in the future.
 */
export function receiptDate(scanned: unknown, today: string = localToday()): string {
  if (typeof scanned !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(scanned)) return today;
  const d = new Date(`${scanned}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== scanned) return today;
  return scanned > today ? today : scanned;
}

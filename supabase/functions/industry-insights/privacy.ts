// Industry numbers are only shown when enough different businesses are behind them,
// so nobody can work out one competitor's prices or results from an "average".
export const MIN_BUSINESSES = 5;
export const MIN_BUSINESSES_PER_SERVICE = 3;

export const businessCount = (rows: { user_id: string }[]): number => new Set(rows.map((r) => r.user_id)).size;

export const enoughBusinesses = (rows: { user_id: string }[], min = MIN_BUSINESSES): boolean =>
  businessCount(rows) >= min;

/** Service names offered by enough different businesses, most common first. One business counts once per name. */
export function sharedServices(rows: { user_id: string; name: string }[], min = MIN_BUSINESSES_PER_SERVICE) {
  const owners = new Map<string, Set<string>>();
  for (const r of rows) {
    const name = String(r.name ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!owners.has(key)) owners.set(key, new Set());
    owners.get(key)!.add(r.user_id);
  }
  const label = new Map<string, string>();
  for (const r of rows) {
    const name = String(r.name ?? "").trim();
    if (name && !label.has(name.toLowerCase())) label.set(name.toLowerCase(), name);
  }
  return [...owners.entries()]
    .filter(([, set]) => set.size >= min)
    .sort((a, b) => b[1].size - a[1].size)
    .map(([key, set]) => ({ name: label.get(key)!, count: set.size }));
}

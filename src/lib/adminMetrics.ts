import { KEY_FOR_TIER, tierOf } from "@/lib/planTiers";

export function confirmedSubscriptionMetrics(rows: readonly { status: string; price_usd: number | string | null }[], totalUsers: number) {
  const active = rows.filter(row => row.status === "active");
  return {
    monthlyRevenue: active.reduce((sum, row) => sum + Number(row.price_usd ?? 0), 0),
    payingCustomers: active.length,
    conversionRate: totalUsers > 0 ? Math.round(active.length / totalUsers * 100) : 0,
  };
}

/** Counts use canonical saved keys so all existing consumers share one mapping. */
export function canonicalPlanCounts(counts: Record<string, number>) {
  const result: Record<string, number> = { free: 0, growth: 0, pro: 0, agency: 0 };
  for (const [key, count] of Object.entries(counts)) {
    result[KEY_FOR_TIER[tierOf(key)]] += count;
  }
  return result;
}
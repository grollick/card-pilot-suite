import { describe, it, expect } from "vitest";
import { canonicalPlanCounts, confirmedSubscriptionMetrics } from "@/lib/adminMetrics";

describe("admin metrics", () => {
  it("shows zero revenue, customers and conversion without active subscriptions", () => {
    expect(confirmedSubscriptionMetrics([{ status: "pending", price_usd: 29 }, { status: "cancelled", price_usd: 79 }, { status: "rejected", price_usd: 279 }], 20))
      .toEqual({ monthlyRevenue: 0, payingCustomers: 0, conversionRate: 0 });
  });
  it("counts active rows and their actual price, not account plan prices", () => {
    expect(confirmedSubscriptionMetrics([{ status: "active", price_usd: 29 }, { status: "active", price_usd: 79 }, { status: "pending", price_usd: 279 }], 20))
      .toEqual({ monthlyRevenue: 108, payingCustomers: 2, conversionRate: 10 });
  });
  it("handles no users", () => expect(confirmedSubscriptionMetrics([], 0).conversionRate).toBe(0));
  it("merges aliases into the four canonical tiers", () => {
    expect(canonicalPlanCounts({ starter: 1, free: 2, growth: 3, pro: 12, pro_plus: 3, business: 1, agency: 2 }))
      .toEqual({ free: 3, growth: 3, pro: 16, agency: 2 });
  });
});
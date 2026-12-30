import { tierName, tierOf } from "@/lib/planTiers";
import { useMemo } from "react";
import { useProfile } from "@/hooks/useCard";
import { useEffectivePlan } from "@/hooks/useBetaAccess";
import { getPlanLimits, isLimitReached, showsBranding, getNextTier, type PlanLimits, type PlanKey } from "@/lib/plans";
import { getPlanConfig, type UpgradeTrigger } from "@/modules/billing/config/planLimits";

/**
 * Returns the current user's plan limits and helpers to check them.
 * Now checks beta_access for temporary plan overrides.
 */
export function usePlanLimits() {
  const { data: profile } = useProfile();
  const { data: effectivePlan } = useEffectivePlan();

  const savedPlanKey = effectivePlan?.plan ?? profile?.plan ?? "free";
  // Normalize aliases for existing consumers comparing enforcement keys directly.
  const planKey: PlanKey = ({ free: "starter", pro: "growth", ultra: "pro", agency: "agency" } as const)[tierOf(savedPlanKey)];
  const isBeta = effectivePlan?.is_beta ?? false;
  const betaExpiryDate = effectivePlan?.expiry_date ?? null;

  const limits: PlanLimits = useMemo(() => getPlanLimits(planKey), [planKey]);

  const checkLimit = (resource: keyof PlanLimits, currentCount: number): boolean => {
    const val = limits[resource];
    if (typeof val === "boolean") return false;
    return isLimitReached(val, currentCount);
  };

  const hasFeature = (feature: keyof PlanLimits | "online_invoice_payments"): boolean => {
    if (feature === "online_invoice_payments") return getPlanConfig(planKey).features.online_invoice_payments;
    const val = limits[feature];
    return typeof val === "boolean" ? val : true;
  };

  /** Map a resource or feature to the correct upgrade trigger for UpgradeModal */
  const getUpgradeTrigger = (resource?: keyof PlanLimits, feature?: keyof PlanLimits): UpgradeTrigger => {
    const key = resource ?? feature;
    if (key === "booking_services") return "service_limit";
    if (key === "bookings_monthly") return "booking_limit";
    if (key === "review_requests_monthly" || key === "testimonials") return "reviews";
    if (key === "advanced_reporting") return "analytics";
    return "generic";
  };

  /** Whether this plan's invoice and estimate PDFs carry guzzl.pro branding (cards always do) */
  const hasBranding = showsBranding(planKey);

  /** Label for the current plan */
  const planLabel = useMemo(() => tierName(savedPlanKey), [savedPlanKey]);

  /** Next tier info */
  const nextTier = useMemo(() => getNextTier(planKey), [planKey]);

  return { planKey, planLabel, limits, checkLimit, hasFeature, getUpgradeTrigger, hasBranding, nextTier, profile, isBeta, betaExpiryDate };
}

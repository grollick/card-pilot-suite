import { tierOf, type PlanTier } from "@/lib/planTiers";
import { type PaypalProduct } from "@/lib/paypalPlans";

const ORDER: PlanTier[] = ["free", "pro", "ultra", "agency"];

/** Which PayPal product the Pro card sells: founders while spots are left, otherwise pro. */
export const proCardProduct = (spotsLeft: number): PaypalProduct => (spotsLeft > 0 ? "founders" : "pro");

export type PlansMode = "pending" | "subscribed" | "choose";

/**
 * Decides what the Plans screen offers.
 * - pending: a subscription is waiting for confirmation, no buttons.
 * - subscribed: paid plan saved on the account (or an active subscription), no buttons.
 * - choose: buttons for tiers above the effective plan (beta access counts).
 */
export function plansMode(input: { subscriptionStatus?: string | null; savedPlan?: string | null }): PlansMode {
  if (input.subscriptionStatus === "pending") return "pending";
  if (input.subscriptionStatus === "active" || tierOf(input.savedPlan) !== "free") return "subscribed";
  return "choose";
}

/** True when a card for `tier` should show a Choose button. */
export function canChoose(mode: PlansMode, effectivePlan: string | null | undefined, tier: PlanTier): boolean {
  return mode === "choose" && ORDER.indexOf(tier) > ORDER.indexOf(tierOf(effectivePlan));
}

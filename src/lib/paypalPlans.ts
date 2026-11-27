/**
 * PayPal subscription products. Mirrored in supabase/functions/_shared/paypalPlans.ts;
 * keep both files identical (parity test in src/test/paypalPlans.test.ts).
 * The server works out plan id, price and plan key from the product name only.
 */
export const PAYPAL_CLIENT_ID = "AcfhFhcQnPoDqdD5ry-OMfvZreoMiZmzQzjkzr7wh5-yFkrFaXuO6ZkHGrZVOmJ5JnzeqQAViTR2O6fL";
export const FOUNDERS_SPOTS = 25;

export type PaypalProduct = "founders" | "pro" | "ultra" | "agency";
export interface PaypalProductConfig {
  product: PaypalProduct;
  /** Saved profiles.plan key (growth = Pro, pro = Ultra). */
  planKey: "growth" | "pro" | "agency";
  priceUsd: number;
  paypalPlanId: string;
  clientId: string;
}

export const PAYPAL_PRODUCTS: Record<PaypalProduct, PaypalProductConfig> = {
  founders: { product: "founders", planKey: "growth", priceUsd: 29, paypalPlanId: "P-38C97716L3219983CNL3ETPA", clientId: PAYPAL_CLIENT_ID },
  pro: { product: "pro", planKey: "growth", priceUsd: 39, paypalPlanId: "P-5EM63494EG966050FNL3D6QA", clientId: PAYPAL_CLIENT_ID },
  ultra: { product: "ultra", planKey: "pro", priceUsd: 79, paypalPlanId: "P-8Y472720TH352922HNL3EQ4A", clientId: PAYPAL_CLIENT_ID },
  agency: { product: "agency", planKey: "agency", priceUsd: 279, paypalPlanId: "P-9SY70307X9471444YNL3EWOI", clientId: PAYPAL_CLIENT_ID },
};

export function getPaypalProduct(name: unknown): PaypalProductConfig | null {
  return typeof name === "string" && Object.prototype.hasOwnProperty.call(PAYPAL_PRODUCTS, name)
    ? PAYPAL_PRODUCTS[name as PaypalProduct]
    : null;
}

/** PayPal subscription ids look like I-BW452GLLEP1G (letters and digits after "I-"). */
export function isPaypalSubscriptionId(id: unknown): id is string {
  return typeof id === "string" && /^I-[A-Z0-9]{8,30}$/.test(id);
}

export function foundersSpotsLeft(takenCount: number): number {
  return Math.max(0, FOUNDERS_SPOTS - Math.max(0, Math.floor(takenCount || 0)));
}

export const RECORD_ERRORS = {
  badProduct: "That plan isn't available.",
  badId: "That PayPal subscription number doesn't look right.",
  duplicateId: "That PayPal subscription is already saved.",
  hasPlan: "You already have a plan on this account.",
  foundersSoldOut: "The founders price is sold out. Pro is $39 a month.",
} as const;

/** Decides whether a record request can be saved. Returns an error message or null. */
export function recordRefusal(input: {
  product: unknown;
  subscriptionId: unknown;
  idAlreadySaved: boolean;
  hasOpenSubscription: boolean;
  foundersSpotsLeft: number;
}): string | null {
  const cfg = getPaypalProduct(input.product);
  if (!cfg) return RECORD_ERRORS.badProduct;
  if (!isPaypalSubscriptionId(input.subscriptionId)) return RECORD_ERRORS.badId;
  if (input.idAlreadySaved) return RECORD_ERRORS.duplicateId;
  if (input.hasOpenSubscription) return RECORD_ERRORS.hasPlan;
  if (cfg.product === "founders" && input.foundersSpotsLeft <= 0) return RECORD_ERRORS.foundersSoldOut;
  return null;
}

/** True only when PayPal reports the subscription as live on the expected plan. */
export function paypalConfirms(cfg: PaypalProductConfig, paypal: { status?: string; plan_id?: string } | null): boolean {
  return !!paypal && (paypal.status === "ACTIVE" || paypal.status === "APPROVED") && paypal.plan_id === cfg.paypalPlanId;
}

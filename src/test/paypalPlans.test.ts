import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import {
  PAYPAL_CLIENT_ID, PAYPAL_PRODUCTS, FOUNDERS_SPOTS, getPaypalProduct, isPaypalSubscriptionId,
  foundersSpotsLeft, recordRefusal, RECORD_ERRORS, paypalConfirms,
} from "@/lib/paypalPlans";
import { tierName } from "@/lib/planTiers";
import { canChoose, plansMode, proCardProduct } from "@/modules/billing/plansLogic";

const ok = { product: "pro", subscriptionId: "I-BW452GLLEP1G", idAlreadySaved: false, hasOpenSubscription: false, foundersSpotsLeft: 10 };

describe("PayPal products", () => {
  it.each([
    ["founders", "growth", "Pro", 29, "P-38C97716L3219983CNL3ETPA"],
    ["pro", "growth", "Pro", 39, "P-5EM63494EG966050FNL3D6QA"],
    ["ultra", "pro", "Ultra", 79, "P-8Y472720TH352922HNL3EQ4A"],
    ["agency", "agency", "Agency", 279, "P-9SY70307X9471444YNL3EWOI"],
  ])("%s maps to plan key %s (%s), $%d, %s", (product, key, name, price, planId) => {
    const cfg = getPaypalProduct(product)!;
    expect(cfg.planKey).toBe(key);
    expect(tierName(cfg.planKey)).toBe(name);
    expect(cfg.priceUsd).toBe(price);
    expect(cfg.paypalPlanId).toBe(planId);
    expect(cfg.clientId).toBe(PAYPAL_CLIENT_ID);
  });
  it("rejects unknown products", () => {
    expect(getPaypalProduct("free")).toBeNull();
    expect(getPaypalProduct("toString")).toBeNull();
    expect(getPaypalProduct(undefined)).toBeNull();
  });
  it("server config is identical to the app config", () => {
    const read = (p: string) => readFileSync(path.resolve(__dirname, p), "utf8");
    expect(read("../../supabase/functions/_shared/paypalPlans.ts")).toBe(read("../lib/paypalPlans.ts"));
  });
});

describe("subscription id format", () => {
  it.each(["I-BW452GLLEP1G", "I-12345678", "I-ABCDEFGHIJ0123456789"])("accepts %s", id => expect(isPaypalSubscriptionId(id)).toBe(true));
  it.each(["", "BW452GLLEP1G", "I-short", "I-bw452gllep1g", "I-BW452 GLLEP1G", "P-5EM63494EG966050FNL3D6QA", `I-${"A".repeat(31)}`, 123])(
    "refuses %s", id => expect(isPaypalSubscriptionId(id)).toBe(false));
});

describe("founders spots", () => {
  it("counts down from 25 and never goes below 0", () => {
    expect(FOUNDERS_SPOTS).toBe(25);
    expect(foundersSpotsLeft(0)).toBe(25);
    expect(foundersSpotsLeft(24)).toBe(1);
    expect(foundersSpotsLeft(25)).toBe(0);
    expect(foundersSpotsLeft(40)).toBe(0);
  });
  it("Pro card sells founders while spots are left, then pro", () => {
    expect(proCardProduct(1)).toBe("founders");
    expect(proCardProduct(0)).toBe("pro");
  });
});

describe("server refusals", () => {
  it("accepts a clean request", () => expect(recordRefusal(ok)).toBeNull());
  it("refuses an unknown product", () => expect(recordRefusal({ ...ok, product: "gold" })).toBe(RECORD_ERRORS.badProduct));
  it("refuses a bad id", () => expect(recordRefusal({ ...ok, subscriptionId: "nope" })).toBe(RECORD_ERRORS.badId));
  it("refuses an id already saved", () => expect(recordRefusal({ ...ok, idAlreadySaved: true })).toBe(RECORD_ERRORS.duplicateId));
  it("refuses a second open subscription", () => expect(recordRefusal({ ...ok, hasOpenSubscription: true })).toBe("You already have a plan on this account."));
  it("refuses founders when sold out", () =>
    expect(recordRefusal({ ...ok, product: "founders", foundersSpotsLeft: 0 })).toBe("The founders price is sold out. Pro is $39 a month."));
  it("still allows pro when founders is sold out", () => expect(recordRefusal({ ...ok, foundersSpotsLeft: 0 })).toBeNull());
});

describe("PayPal verification", () => {
  const cfg = PAYPAL_PRODUCTS.ultra;
  it("switches on only for ACTIVE/APPROVED on the matching plan", () => {
    expect(paypalConfirms(cfg, { status: "ACTIVE", plan_id: cfg.paypalPlanId })).toBe(true);
    expect(paypalConfirms(cfg, { status: "APPROVED", plan_id: cfg.paypalPlanId })).toBe(true);
    expect(paypalConfirms(cfg, { status: "ACTIVE", plan_id: PAYPAL_PRODUCTS.pro.paypalPlanId })).toBe(false);
    expect(paypalConfirms(cfg, { status: "SUSPENDED", plan_id: cfg.paypalPlanId })).toBe(false);
    expect(paypalConfirms(cfg, null)).toBe(false);
  });
});

describe("Plans screen rules", () => {
  it("pending subscription hides all buttons", () => {
    expect(plansMode({ subscriptionStatus: "pending", savedPlan: "free" })).toBe("pending");
    expect(canChoose("pending", "free", "pro")).toBe(false);
  });
  it("active paid plan offers no second subscription", () => {
    expect(plansMode({ subscriptionStatus: "active", savedPlan: "growth" })).toBe("subscribed");
    expect(plansMode({ subscriptionStatus: null, savedPlan: "pro" })).toBe("subscribed");
    expect(canChoose("subscribed", "growth", "agency")).toBe(false);
  });
  it("beta access to Ultra is not offered Pro or Ultra again", () => {
    const mode = plansMode({ subscriptionStatus: null, savedPlan: "free" });
    expect(canChoose(mode, "pro", "pro")).toBe(false);
    expect(canChoose(mode, "pro", "ultra")).toBe(false);
    expect(canChoose(mode, "pro", "agency")).toBe(true);
  });
  it("free accounts can choose every paid plan; rejected/cancelled rows don't block", () => {
    const mode = plansMode({ subscriptionStatus: "rejected", savedPlan: "free" });
    expect(mode).toBe("choose");
    expect(["pro", "ultra", "agency"].every(t => canChoose(mode, "free", t as any))).toBe(true);
  });
});

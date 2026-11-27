import { useState } from "react";
import { Check } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfile } from "@/hooks/useCard";
import { useEffectivePlan } from "@/hooks/useBetaAccess";
import { tierName, tierOf, type PlanTier } from "@/lib/planTiers";
import { FOUNDERS_SPOTS, PAYPAL_PRODUCTS, type PaypalProduct } from "@/lib/paypalPlans";
import { PLAN_DISPLAY } from "@/modules/billing/config/planDisplay";
import PayPalSubscribeButton from "../components/PayPalSubscribeButton";
import { useFoundersSpotsLeft, useMyPlanSubscription } from "../hooks";
import { canChoose, plansMode, proCardProduct } from "../plansLogic";

const PAID: { key: string; tier: PlanTier; product: PaypalProduct }[] = [
  { key: "growth", tier: "pro", product: "pro" },
  { key: "pro", tier: "ultra", product: "ultra" },
  { key: "agency", tier: "agency", product: "agency" },
];

export default function PlansPage() {
  const qc = useQueryClient();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const { data: effective } = useEffectivePlan();
  const { data: sub, isLoading: subLoading } = useMyPlanSubscription();
  const { data: spots = 0 } = useFoundersSpotsLeft();
  const [open, setOpen] = useState<string | null>(null);

  const savedPlan = (profile as any)?.plan ?? "free";
  const effectivePlan = effective?.plan ?? savedPlan;
  const effectiveTier = tierOf(effectivePlan);
  const mode = plansMode({ subscriptionStatus: sub?.status, savedPlan });

  const onSaved = () => {
    setOpen(null);
    qc.invalidateQueries({ queryKey: ["my-plan-subscription"] });
    qc.invalidateQueries({ queryKey: ["founders-spots-left"] });
    qc.invalidateQueries({ queryKey: ["effective-plan"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
  };

  if (profileLoading || subLoading) return <div className="max-w-5xl space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="max-w-5xl space-y-6 pb-[calc(96px+env(safe-area-inset-bottom))]">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Plans</h1>
        <div className="mt-3 rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Your plan</p>
          <p className="text-lg font-semibold text-foreground">
            {tierName(effectivePlan)}
            {effective?.is_beta && <Badge variant="secondary" className="ml-2 align-middle">Beta access</Badge>}
          </p>
        </div>
      </div>

      {mode === "pending" && (
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm text-foreground">
          Payment received. We're switching your plan on. This usually takes a few hours, and we'll email you when it's done.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {PAID.map(({ key, tier, product: baseProduct }) => {
          const plan = PLAN_DISPLAY.find(p => p.key === key)!;
          const founders = tier === "pro" && spots > 0;
          const product = tier === "pro" ? proCardProduct(spots) : baseProduct;
          const price = PAYPAL_PRODUCTS[product].priceUsd;
          const isMine = effectiveTier === tier && (mode !== "choose" || !!effective?.is_beta);
          const choosable = canChoose(mode, effectivePlan, tier);
          return (
            <div key={key} className={`rounded-2xl border p-5 flex flex-col bg-card ${isMine ? "border-primary ring-1 ring-primary/30" : "border-border"}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">{plan.name}</h2>
                {isMine && <Badge>Your plan</Badge>}
              </div>
              {founders && <Badge variant="secondary" className="mt-2 w-fit">Founders price</Badge>}
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-4xl font-bold text-foreground">${price}</span>
                {founders && <span className="text-lg text-muted-foreground line-through">${PAYPAL_PRODUCTS.pro.priceUsd}</span>}
                <span className="text-sm text-muted-foreground">a month</span>
              </div>
              {founders && (
                <div className="mt-2 space-y-1 text-sm">
                  <p className="font-medium text-primary">{spots} of {FOUNDERS_SPOTS} spots left</p>
                  <p className="text-muted-foreground">For the first 25 pros. It stays $29 for as long as you stay subscribed.</p>
                </div>
              )}
              <p className="mt-2 text-sm text-muted-foreground">{plan.tagline}</p>
              <ul className="mt-4 space-y-2 flex-1">
                {plan.features.filter(f => f.value !== false).map(f => (
                  <li key={f.key} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span className="text-foreground">{f.bullet}</span>
                  </li>
                ))}
              </ul>
              {choosable && (
                <div className="mt-5">
                  {open === key ? (
                    <PayPalSubscribeButton product={product} onSaved={onSaved} />
                  ) : (
                    <Button className="w-full min-h-11" onClick={() => setOpen(key)}>Choose {plan.name}</Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {mode === "subscribed" && <p className="text-sm text-foreground">To change or cancel your plan, message us.</p>}
      <p className="text-sm text-muted-foreground">
        You'll subscribe through PayPal. Your receipt will say SmackMedia, the company behind guzzl.pro. Cancel any time from your PayPal account.
      </p>
    </div>
  );
}

import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLAN_DISPLAY, type DisplayPlan } from "@/modules/billing/config/planDisplay";
import { PAYPAL_PRODUCTS } from "@/lib/paypalPlans";

interface PricingPlanCardsProps {
  spotsLeft: number;
  /** When provided (PricingPage), renders click buttons that run the existing choosePlan flow. */
  onSelectPlan?: (planKey: string) => void;
  /** "pricing" uses "Choose {name}", "landing" links to /onboarding or /pricing with "See {name}". */
  mode: "pricing" | "landing";
}

function cardClasses(plan: DisplayPlan) {
  if (plan.key === "growth") {
    return "order-first md:order-none bg-[hsl(var(--brand-navy))] border-[hsl(var(--brand-navy-border))] text-[hsl(var(--brand-navy-foreground))] shadow-[var(--shadow-craft-navy)]";
  }
  if (plan.key === "free") {
    return "bg-muted/40 border-border/80 text-foreground shadow-xs";
  }
  return "bg-background border-border text-foreground shadow-[var(--shadow-craft)]";
}

export default function PricingPlanCards({ spotsLeft, onSelectPlan, mode }: PricingPlanCardsProps) {
  return (
    <div className="mx-auto max-w-7xl grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
      {PLAN_DISPLAY.map((plan) => {
        const isPro = plan.key === "growth";
        const showFounders = isPro && spotsLeft > 0;
        const displayPrice = showFounders ? PAYPAL_PRODUCTS.founders.priceUsd : plan.price;
        const ctaLabel =
          plan.key === "free"
            ? "Start Free"
            : mode === "pricing"
              ? `Choose ${plan.name}`
              : `See ${plan.name}`;

        const mutedText = isPro ? "text-[hsl(var(--brand-navy-muted))]" : "text-muted-foreground";
        const dividerClass = isPro ? "border-[hsl(var(--brand-navy-border))]" : "border-border/70";
        const checkClass = isPro ? "text-[hsl(217_91%_72%)]" : "text-primary";

        return (
          <div
            key={plan.key}
            data-plan-key={plan.key}
            className={`rounded-[16px] border p-7 sm:p-8 flex flex-col transition-transform duration-200 ${cardClasses(plan)}`}
          >
            {/* Top area: badge, name, description, price */}
            <div className="flex flex-col flex-none">
              <div className="flex items-center justify-between gap-2 min-h-[28px] mb-2">
                <h3 className={`text-2xl font-bold tracking-tight ${isPro ? "text-[hsl(var(--brand-navy-foreground))]" : "text-foreground"}`}>
                  {plan.name}
                </h3>
                {showFounders && (
                  <span className="inline-flex items-center rounded-full bg-[hsl(var(--brand-navy-foreground))] text-[hsl(var(--brand-navy))] px-3 py-1 text-xs font-semibold shrink-0">
                    Founders price
                  </span>
                )}
              </div>

              <p className={`text-sm leading-relaxed min-h-[40px] ${mutedText}`}>
                {plan.tagline}
              </p>

              <div className="mt-6 pt-5 border-t flex flex-col justify-end min-h-[104px]" style={{ borderColor: isPro ? "hsl(var(--brand-navy-border))" : undefined }}>
                {showFounders && (
                  <span className={`text-base font-medium line-through mb-0.5 ${mutedText}`}>
                    ${plan.price}
                  </span>
                )}
                <div className="flex items-baseline gap-1.5">
                  <span className={`text-5xl font-extrabold tracking-tight ${isPro ? "text-[hsl(var(--brand-navy-foreground))]" : "text-foreground"}`}>
                    ${displayPrice}
                  </span>
                  {plan.price > 0 && (
                    <span className={`text-sm font-medium ${mutedText}`}>/month</span>
                  )}
                </div>
                {showFounders ? (
                  <p className={`text-xs mt-2 ${mutedText}`}>
                    First 25 pros. Locked in while you stay.
                  </p>
                ) : plan.price === 0 ? (
                  <p className={`text-xs mt-2 ${mutedText}`}>Free forever</p>
                ) : (
                  <p className="text-xs mt-2 invisible select-none" aria-hidden="true">Monthly</p>
                )}
              </div>

              {plan.anchor && (
                <p className={`text-xs font-medium mt-3 ${isPro ? "text-[hsl(var(--brand-navy-foreground))]/90" : "text-foreground"}`}>
                  {plan.anchor}
                </p>
              )}

              {/* Action button */}
              <div className="mt-6">
                {mode === "pricing" && onSelectPlan ? (
                  <Button
                    type="button"
                    size="lg"
                    variant={isPro ? "secondary" : "outline"}
                    className={`w-full h-11 rounded-xl font-semibold group ${
                      isPro
                        ? "bg-[hsl(var(--brand-navy-foreground))] text-[hsl(var(--brand-navy))] hover:bg-[hsl(var(--brand-navy-foreground))]/90 border-0"
                        : "bg-background hover:bg-muted/60"
                    }`}
                    onClick={() => onSelectPlan(plan.key)}
                  >
                    {ctaLabel}
                    <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-0.5 transition-transform" />
                  </Button>
                ) : (
                  <Button
                    asChild
                    size="lg"
                    variant={isPro ? "secondary" : "outline"}
                    className={`w-full h-11 rounded-xl font-semibold group ${
                      isPro
                        ? "bg-[hsl(var(--brand-navy-foreground))] text-[hsl(var(--brand-navy))] hover:bg-[hsl(var(--brand-navy-foreground))]/90 border-0"
                        : "bg-background hover:bg-muted/60"
                    }`}
                  >
                    <Link to={plan.key === "free" ? "/onboarding" : "/pricing"}>
                      {ctaLabel}
                      <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            {/* Feature list */}
            <ul className={`mt-7 pt-6 border-t ${dividerClass} space-y-3 flex-1`}>
              {plan.features.filter((f) => f.value !== false).map((f) => (
                <li key={f.key} className="flex items-start gap-2.5 text-sm leading-snug">
                  <Check className={`h-4 w-4 mt-0.5 shrink-0 ${checkClass}`} />
                  <span className={isPro ? "text-[hsl(var(--brand-navy-foreground))]/92" : "text-foreground"}>
                    {f.bullet}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
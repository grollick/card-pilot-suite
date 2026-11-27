import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { PAYPAL_CLIENT_ID, PAYPAL_PRODUCTS, type PaypalProduct } from "@/lib/paypalPlans";
import { callPlanSubscribe, type PlanSubscription } from "../hooks";

declare global { interface Window { paypal?: any } }

const SDK_ID = "paypal-sdk-subscriptions";
let sdkPromise: Promise<void> | null = null;

/** Loads the PayPal SDK once per page. A failed load can be retried. */
function loadPaypalSdk(): Promise<void> {
  if (window.paypal?.Buttons) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<void>((resolve, reject) => {
    document.getElementById(SDK_ID)?.remove();
    const s = document.createElement("script");
    s.id = SDK_ID;
    s.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&vault=true&intent=subscription`;
    s.setAttribute("data-sdk-integration-source", "button-factory");
    s.async = true;
    s.onload = () => (window.paypal?.Buttons ? resolve() : reject(new Error("no paypal")));
    s.onerror = () => reject(new Error("load failed"));
    document.body.appendChild(s);
  }).catch((e) => { sdkPromise = null; throw e; });
  return sdkPromise;
}

interface Props { product: PaypalProduct; onSaved: (sub: PlanSubscription) => void }

export default function PayPalSubscribeButton({ product, onSaved }: Props) {
  const { user } = useAuth();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "load_failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [payError, setPayError] = useState<string | null>(null);
  const [unsavedId, setUnsavedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  useEffect(() => {
    let cancelled = false;
    let buttons: any;
    setState("loading");
    loadPaypalSdk().then(() => {
      if (cancelled || !box.current) return;
      const cfg = PAYPAL_PRODUCTS[product];
      buttons = window.paypal.Buttons({
        style: { shape: "pill", color: "blue", layout: "vertical", label: "subscribe" },
        createSubscription: (_d: unknown, actions: any) => {
          setPayError(null);
          return actions.subscription.create({ plan_id: cfg.paypalPlanId, custom_id: user?.id });
        },
        onApprove: async (data: { subscriptionID: string }) => {
          setSaving(true);
          try {
            const res = await callPlanSubscribe<{ subscription: PlanSubscription }>({ action: "record", product, subscription_id: data.subscriptionID });
            onSavedRef.current(res.subscription);
          } catch {
            setUnsavedId(data.subscriptionID);
          } finally {
            setSaving(false);
          }
        },
        onCancel: () => { /* nothing changes */ },
        onError: () => setPayError("PayPal couldn't finish that. You haven't been charged. Please try again."),
      });
      box.current.innerHTML = "";
      buttons.render(box.current).then(() => !cancelled && setState("ready")).catch(() => !cancelled && setState("load_failed"));
    }).catch(() => !cancelled && setState("load_failed"));
    return () => { cancelled = true; try { buttons?.close?.(); } catch { /* ignore */ } };
  }, [product, user?.id, attempt]);

  if (unsavedId) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm space-y-2">
        <p className="text-foreground">PayPal took your subscription but we couldn't save it. Please don't pay again. Message us with this number:</p>
        <p className="font-mono text-base font-semibold text-foreground select-all break-all">{unsavedId}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state === "loading" && <Skeleton className="h-[110px] w-full rounded-full" aria-label="Loading PayPal" />}
      {state === "load_failed" && (
        <div role="alert" className="space-y-3 text-sm">
          <p className="text-foreground">PayPal didn't load. Check your connection and try again.</p>
          <Button variant="outline" className="min-h-11 w-full" onClick={() => setAttempt(a => a + 1)}>Retry</Button>
        </div>
      )}
      <div ref={box} className={state === "ready" ? "" : "hidden"} />
      {saving && <p className="text-sm text-muted-foreground">Saving your subscription…</p>}
      {payError && <p role="alert" className="text-sm text-destructive">{payError}</p>}
    </div>
  );
}

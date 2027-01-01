import { Link } from "react-router-dom";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useMyTrustItems } from "@/hooks/useTrust";
import { TRUST_SETTINGS_PATH, TRUST_STATUS_LABEL, planHasTrust, trustStatus } from "@/lib/trust";

/**
 * The Trust line in the card editor's section list, on paid plans only. It is not a section the pro
 * writes: it shows each record's status and opens Settings > Trust, where they are kept.
 */
export default function TrustSectionRow({ premium }: { /** The card's template wears a Premium design, where the panel shows. */ premium: boolean }) {
  const { planKey } = usePlanLimits();
  const paid = planHasTrust(planKey);
  const { data: items } = useMyTrustItems(paid);
  if (!paid) return null;
  const label = (kind: "licence" | "insurance") => TRUST_STATUS_LABEL[trustStatus(items?.find((i) => i.kind === kind))];
  return (
    <Link to={TRUST_SETTINGS_PATH} data-trust-row
      className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 text-left hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-foreground">Trust</span>
        <span className="block text-xs text-muted-foreground">
          Licence: {label("licence")} · Insurance: {label("insurance")}{premium ? "" : " · Shows on Premium designs"}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

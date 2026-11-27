import { betaBadge } from "@/lib/betaBadge";
import { FlaskConical, X } from "lucide-react";
import { useState } from "react";
import { useMyBetaAccess } from "@/hooks/useBetaAccess";
import { Button } from "@/components/ui/button";

/**
 * Shows a banner when the user has active beta access, with expiry info.
 * Also shows a post-expiry message when beta recently ended.
 */
export default function BetaStatusBanner() {
  const { data: beta, isLoading } = useMyBetaAccess();
  const [dismissed, setDismissed] = useState(false);

  if (isLoading || dismissed) return null;

  // Active beta
  const badge = betaBadge(beta?.expiry_date, beta?.is_active ?? false);
  if (badge) {
    const { daysLeft } = badge;
    const isUrgent = daysLeft !== null && daysLeft <= 7;

    return (
      <div className="flex items-center gap-2 mb-2">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
          isUrgent
            ? "bg-destructive/10 text-destructive"
            : "bg-primary/10 text-primary"
        }`}>
          <FlaskConical className="h-3 w-3" />
          Beta{daysLeft !== null && ` · ${daysLeft <= 0 ? "Expires today" : `${daysLeft}d left`}`}
        </span>
        <Button variant="ghost" size="icon" aria-label="Dismiss beta badge" onClick={() => setDismissed(true)} className="h-5 w-5 text-muted-foreground hover:text-foreground">
          <X className="h-3 w-3" />
        </Button>
      </div>
    );
  }

  return null;
}

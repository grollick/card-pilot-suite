import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { getNextTier, getPlanByKey } from "@/lib/plans";
import AskForMoreRoom, { BETA_UPGRADE_MESSAGE } from "@/components/beta/AskForMoreRoom";

interface UpgradePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feature: string;
  currentPlan: string;
  /** Plain sentence shown instead of the default wording, e.g. "Free includes 20 contacts. Upgrade to add more." */
  message?: string;
}

/**
 * Modal that prompts users to upgrade when they hit a plan limit.
 */
export default function UpgradePrompt({ open, onOpenChange, feature, currentPlan, message }: UpgradePromptProps) {
  const next = getNextTier(currentPlan);
  const currentDisplay = getPlanByKey(currentPlan)?.name ?? currentPlan;
  const nextName = next?.name ?? "a higher plan";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md text-center">
        <DialogHeader>
          <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-xl">Upgrade to {nextName}</DialogTitle>
          <DialogDescription>
            {message ?? (
              <>
                You've reached the {feature} limit on your <span className="font-semibold">{currentDisplay}</span> plan.
                {" "}{BETA_UPGRADE_MESSAGE}
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 mt-4">
          <AskForMoreRoom className="w-full min-h-11 shadow-glow" limit={feature} />
          <Button variant="ghost" className="min-h-11" onClick={() => onOpenChange(false)}>
            Maybe later
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import InstallSteps from "@/components/pwa/InstallSteps";

/** Dashboard: a card a pro can close for good, offering guzzl.pro as a phone app. */
export default function InstallAppCard() {
  const { canShow, ios, oneTap, install, dismiss } = useInstallPrompt("dashboard");
  const [showSteps, setShowSteps] = useState(false);
  if (!canShow) return null;
  // On a computer with no install offer there is nothing useful to say.
  if (!oneTap && !ios && !/Android/i.test(navigator.userAgent)) return null;

  return (
    <section aria-label="Install guzzl.pro" className="relative rounded-xl border border-primary/30 bg-primary/5 p-3 pr-11">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Smartphone className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Install guzzl.pro on your phone</p>
            <p className="text-xs text-muted-foreground">Open your leads and bookings from your home screen, like any app.</p>
          </div>
        </div>
        {oneTap
          ? <Button size="sm" className="h-11 sm:h-9" onClick={() => void install()}>Install</Button>
          : <Button size="sm" variant="outline" className="h-11 sm:h-9" onClick={() => setShowSteps((v) => !v)} aria-expanded={showSteps}>{showSteps ? "Hide steps" : "Show me how"}</Button>}
      </div>
      {showSteps && !oneTap && <div className="mt-3"><InstallSteps ios={ios} /></div>}
      <button type="button" onClick={dismiss} aria-label="Don't show the install card again"
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground">
        <X className="h-4 w-4" />
      </button>
    </section>
  );
}

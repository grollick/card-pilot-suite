import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import InstallSteps from "@/components/pwa/InstallSteps";

const VISITS_KEY = "guzzl.find-a-pro.visits";
const SEARCHED_KEY = "guzzl.find-a-pro.searched";
const VISIT_COUNTED = "guzzl.find-a-pro.visit-counted";

/** Call when a customer runs a search; the hint may show from then on. */
export function noteFindAProSearch() {
  try { window.localStorage.setItem(SEARCHED_KEY, "1"); } catch { /* hint simply waits for a second visit */ }
}

/** True once someone has used Find a pro a bit: a second visit, or one search. */
export function hasUsedFindAPro(visits: number, searched: boolean): boolean {
  return visits >= 2 || searched;
}

/** Find a pro: a small install line, only after the person has come back or searched. */
export default function InstallHint() {
  const { canShow, ios, oneTap, install, dismiss } = useInstallPrompt("find-a-pro");
  const [used, setUsed] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    try {
      let visits = Number(window.localStorage.getItem(VISITS_KEY) || "0");
      // One count per browser session, so reloading the page is not a "second visit".
      if (!window.sessionStorage.getItem(VISIT_COUNTED)) {
        visits += 1;
        window.localStorage.setItem(VISITS_KEY, String(visits));
        window.sessionStorage.setItem(VISIT_COUNTED, "1");
      }
      setUsed(hasUsedFindAPro(visits, window.localStorage.getItem(SEARCHED_KEY) === "1"));
    } catch { setUsed(false); }
  }, []);

  if (!canShow || !used) return null;
  if (!oneTap && !ios && !/Android/i.test(navigator.userAgent)) return null;

  return (
    <aside aria-label="Install guzzl.pro" className="border-b border-border/40 bg-primary/5">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-foreground min-w-0">Keep Find a pro on your home screen for next time.</p>
          <div className="flex items-center shrink-0">
            {oneTap
              ? <Button size="sm" variant="outline" className="h-11 sm:h-9" onClick={() => void install()}>Install</Button>
              : <Button size="sm" variant="outline" className="h-11 sm:h-9" onClick={() => setShowSteps((v) => !v)} aria-expanded={showSteps}>{showSteps ? "Hide" : "How"}</Button>}
            <button type="button" onClick={dismiss} aria-label="Don't show the install hint again"
              className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {showSteps && !oneTap && <div className="py-2"><InstallSteps ios={ios} /></div>}
      </div>
    </aside>
  );
}

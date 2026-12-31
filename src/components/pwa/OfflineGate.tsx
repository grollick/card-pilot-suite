import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import OfflinePage from "@/components/pwa/OfflinePage";
import { recalledCard } from "@/lib/recentCards";

/**
 * Only when the app is opened with no connection: a card kept on this device still opens, anything
 * else shows the offline page. Losing the connection while working never swaps the screen away.
 */
export default function OfflineGate({ children }: { children: ReactNode }) {
  const [startedOffline, setStartedOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  const { pathname } = useLocation();

  // The browser's own "online" flag is often wrong (wifi with no internet), so where the offline
  // worker is running the app also asks the site once, at start. Only a failed request counts.
  useEffect(() => {
    if (startedOffline || !navigator.serviceWorker?.controller) return;
    let live = true;
    fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" }).catch(() => { if (live) setStartedOffline(true); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!startedOffline) return;
    const back = () => setStartedOffline(false);
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [startedOffline]);

  if (startedOffline && !recalledCard(pathname.replace(/\/+$/, "") || "/")) return <OfflinePage />;
  return <>{children}</>;
}

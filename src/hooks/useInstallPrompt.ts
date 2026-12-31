import { useCallback, useEffect, useState } from "react";
import { installPromptsAllowed, isIosDevice, readPwaEnvironment } from "@/lib/pwa";

// Chrome and Edge hand the page an install prompt once; it is caught here as soon as the app loads
// so any screen can offer it later.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let saved: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());

export function watchInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    saved = event as InstallEvent;
    tell();
  });
  window.addEventListener("appinstalled", () => { saved = null; installed = true; tell(); });
}

const dismissedKey = (name: string) => `guzzl.install-dismissed.${name}`;

/**
 * `name` keeps each prompt's "don't show again" apart (dashboard, find-a-pro, card).
 * `canShow` is false in the editor preview, on previews and once the app is installed.
 */
export function useInstallPrompt(name: string) {
  const [, bump] = useState(0);
  const [dismissed, setDismissed] = useState(() => {
    try { return window.localStorage.getItem(dismissedKey(name)) === "1"; } catch { return false; }
  });
  useEffect(() => {
    const fn = () => bump((n) => n + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);

  const env = readPwaEnvironment();
  const allowed = installPromptsAllowed(env) && !installed;
  const ios = isIosDevice(navigator.userAgent, navigator.maxTouchPoints);

  const dismiss = useCallback(() => {
    try { window.localStorage.setItem(dismissedKey(name), "1"); } catch { /* shown again next time */ }
    setDismissed(true);
  }, [name]);

  /** Opens the browser's own install sheet. False when the browser has none to offer. */
  const install = useCallback(async () => {
    if (!saved) return false;
    const event = saved;
    saved = null;
    await event.prompt();
    const choice = await event.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    tell();
    return choice.outcome === "accepted";
  }, []);

  return { allowed, canShow: allowed && !dismissed, ios, oneTap: !!saved, install, dismiss };
}

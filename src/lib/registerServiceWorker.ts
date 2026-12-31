import { toast } from "sonner";
import { readPwaEnvironment, swAllowed, SW_PATH } from "@/lib/pwa";

// The one place the offline worker is registered. Everywhere it is not allowed (the editor, previews,
// *.lovable.app, an iframe, ?sw=off) any worker left from before is removed instead.

async function removeAppWorkers() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs
      .filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === SW_PATH))
      .map((r) => r.unregister()));
  } catch { /* nothing to remove */ }
}

/** Puts the files this page already loaded into the worker's cache, so the page opens again offline. */
function keepLoadedFiles() {
  const urls = performance.getEntriesByType("resource")
    .map((e) => e.name)
    .filter((u) => { try { const x = new URL(u); return x.origin === location.origin && x.pathname.startsWith("/assets/"); } catch { return false; } });
  for (const url of new Set(urls)) fetch(url).catch(() => {});
}

function offerRefresh() {
  toast("New version available", {
    id: "app-update",
    description: "Refresh to get the latest guzzl.pro.",
    duration: Infinity,
    action: { label: "Refresh", onClick: () => window.location.reload() },
  });
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const env = readPwaEnvironment();
  if (!swAllowed({ prod: import.meta.env.PROD, ...env })) { void removeAppWorkers(); return; }

  // A page that already had a worker and gets a new one is running the old app: say so.
  const hadWorker = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadWorker) offerRefresh(); else keepLoadedFiles();
  });

  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register(SW_PATH, { scope: "/" });
      if (hadWorker) keepLoadedFiles();
      // We publish often: look for a new version when the app comes back to the front, and hourly.
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
      window.setInterval(check, 60 * 60 * 1000);
    } catch (error) {
      console.warn("Offline support could not start", error);
    }
  });
}

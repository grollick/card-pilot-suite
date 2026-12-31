import { useEffect } from "react";
import { cardIconLabel, cardManifestUrl, squareIconUrl } from "@/lib/cardInstall";

interface CardIdentity {
  handle?: string;
  slug?: string | null;
  name?: string | null;
  company?: string | null;
  photo?: string | null;
  enabled: boolean;
}

function setHead(selector: string, attr: string, value: string, create: () => HTMLElement): () => void {
  let el = document.head.querySelector<HTMLElement>(selector);
  const made = !el;
  if (!el) { el = create(); document.head.appendChild(el); }
  const before = el.getAttribute(attr);
  el.setAttribute(attr, value);
  return () => {
    if (made) el!.remove();
    else if (before === null) el!.removeAttribute(attr); else el!.setAttribute(attr, before);
  };
}

/**
 * While a public card is open, "Add to Home Screen" saves THIS card: its own app details, the pro's
 * photo as the icon and their name as the label. Leaving the card puts the guzzl.pro app's back.
 */
export function useCardHomeScreenIdentity({ handle, slug, name, company, photo, enabled }: CardIdentity) {
  useEffect(() => {
    if (!enabled || !handle) return;
    const manifest = cardManifestUrl(import.meta.env.VITE_SUPABASE_URL, handle, slug, window.location.origin);
    if (!manifest) return;
    const undo: Array<() => void> = [];
    undo.push(setHead('link[rel="manifest"]', "href", manifest, () => Object.assign(document.createElement("link"), { rel: "manifest" })));
    undo.push(setHead('meta[name="apple-mobile-web-app-title"]', "content", cardIconLabel(name, company),
      () => Object.assign(document.createElement("meta"), { name: "apple-mobile-web-app-title" })));
    const icon = squareIconUrl(photo, 180);
    if (icon) {
      undo.push(setHead('link[rel="apple-touch-icon"]', "href", icon, () => Object.assign(document.createElement("link"), { rel: "apple-touch-icon" })));
    }
    return () => undo.reverse().forEach((fn) => fn());
  }, [enabled, handle, slug, name, company, photo]);
}

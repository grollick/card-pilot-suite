// Rules for the installable app: where the offline worker may run, where install prompts may show,
// and where the home-screen icon opens. Kept free of browser side effects so they can be tested.

/** The only hosts the offline worker ever runs on. Previews and *.lovable.app never get one. */
export const SW_HOSTS: readonly string[] = ["guzzl.pro", "www.guzzl.pro"];
export const SW_PATH = "/sw.js";
export const PWA_SOURCE = "pwa";
export const PWA_START_URL = `/?source=${PWA_SOURCE}`;

const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_APP_DOMAINS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

/** True on any Lovable editor, preview or sandbox host. */
export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (LOVABLE_APP_DOMAINS.some((d) => host.endsWith(d))) {
    const label = host.split(".")[0];
    if (PREVIEW_LABEL.test(label) || /^project--.+-dev$/.test(label)) return true;
  }
  return ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some((d) => host === d || host.endsWith(`.${d}`));
}

export interface SwContext {
  prod: boolean;
  inIframe: boolean;
  hostname: string;
  search: string;
}

/** Whether the offline worker may be registered here. Anything not on the list of live hosts is refused. */
export function swAllowed(ctx: SwContext): boolean {
  const host = ctx.hostname.toLowerCase();
  if (!ctx.prod || ctx.inIframe) return false;
  if (isPreviewHost(host)) return false;
  if (new URLSearchParams(ctx.search).get("sw") === "off") return false;
  return SW_HOSTS.includes(host);
}

export interface InstallContext {
  inIframe: boolean;
  hostname: string;
  standalone: boolean;
}

/** Install prompts never show inside the editor, on a preview, or once the app is already installed. */
export function installPromptsAllowed(ctx: InstallContext): boolean {
  return !ctx.inIframe && !ctx.standalone && !isPreviewHost(ctx.hostname) && ctx.hostname.toLowerCase() !== "localhost";
}

/** iPhone and iPad Safari have no install button: the person adds the app from the Share menu. */
export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * Where the home-screen icon lands. Only an open with ?source=pwa is routed; a normal visit to the
 * homepage returns null and stays there. A signed-in pro goes to the dashboard; a customer account
 * and anyone signed out go to Find a pro.
 */
export function pwaLandingPath(input: { search: string; signedIn: boolean; isCustomerAccount: boolean }): string | null {
  if (new URLSearchParams(input.search).get("source") !== PWA_SOURCE) return null;
  return input.signedIn && !input.isCustomerAccount ? "/app" : "/marketplace";
}

/** The browser facts the rules above need. */
export function readPwaEnvironment() {
  let inIframe = true;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  const standalone = !!window.matchMedia?.("(display-mode: standalone)")?.matches || (navigator as any).standalone === true;
  return { inIframe, standalone, hostname: window.location.hostname.toLowerCase(), search: window.location.search };
}

/** Sites a client login link may return to. Anything else falls back to the main site. */
const MAIN_SITE = "https://guzzl.pro";
const ALLOWED = new Set([MAIN_SITE, "https://www.guzzl.pro", "https://card-pilot-suite.lovable.app"]);
const PREVIEW = /^https:\/\/[a-z0-9-]*8d135371-349f-4cc6-923b-fa087fca0e52[a-z0-9-]*\.(lovable\.app|lovableproject\.com)$/;

export function clientRedirectBase(origin: unknown): string {
  if (typeof origin !== "string") return MAIN_SITE;
  const o = origin.trim().toLowerCase().replace(/\/$/, "");
  return ALLOWED.has(o) || PREVIEW.test(o) ? o : MAIN_SITE;
}

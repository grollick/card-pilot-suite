/**
 * What a shared card link shows in a preview (Facebook, iMessage, WhatsApp, LinkedIn, Google):
 * the pro's name, trade or company, city and photo.
 *
 * Preview robots read the page's first HTML and never run the app, so the build writes one
 * small page per public card with these tags already in it (vite-plugin-card-previews.ts).
 * The public card sets the same tags when it opens, from the same rules, so the two agree.
 */
export const SITE_URL = "https://guzzl.pro";
export const DEFAULT_SHARE_IMAGE = `${SITE_URL}/og-image.png`;
export const SHARE_IMAGE_WIDTH = 1200;
export const SHARE_IMAGE_HEIGHT = 630;

export interface CardShareRow {
  handle?: string | null;
  slug?: string | null;
  name?: string | null;
  company?: string | null;
  job_title?: string | null;
  city?: string | null;
  tagline?: string | null;
  photo_url?: string | null;
  cover_url?: string | null;
  /** The pro's logo as uploaded: the preview picture when the card has no cover or profile photo. */
  logo_url?: string | null;
  listed?: boolean | null;
  updated_at?: string | null;
}

export interface CardShareMeta {
  path: string;
  url: string;
  title: string;
  shareTitle: string;
  description: string;
  image: string;
  imageAlt: string;
}

const PATH_PART = /^[a-z0-9][a-z0-9_-]*$/i;
const clean = (v: unknown, max: number): string =>
  (typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, max);

/** /handle for a main card, /handle/slug for an extra card; null when either part is not a plain address. */
export function cardSharePath(handle: unknown, slug?: unknown): string | null {
  if (typeof handle !== "string" || !PATH_PART.test(handle)) return null;
  if (slug == null || slug === "") return `/${handle}`;
  if (typeof slug !== "string" || !PATH_PART.test(slug)) return null;
  return `/${handle}/${slug}`;
}

/**
 * A stored picture, cropped by the file service to the 1200 x 630 box previews expect
 * (a picture smaller than that is sent as it is). Any other https picture is used unchanged.
 */
export function shareImageUrl(url: unknown, /** "contain" shows a logo whole instead of cropping it. */ fit: "cover" | "contain" = "cover"): string | null {
  const value = typeof url === "string" ? url.trim() : "";
  if (!/^https:\/\//i.test(value)) return null;
  // Preview robots do not draw vector pictures.
  if (fit === "contain" && /\.svg(\?|$)/i.test(value)) return null;
  const marker = "/storage/v1/object/public/";
  const at = value.indexOf(marker);
  if (at === -1) return value;
  const [path, query = ""] = value.slice(at + marker.length).split("?");
  const version = new URLSearchParams(query).get("t");
  const params = new URLSearchParams({
    width: String(SHARE_IMAGE_WIDTH),
    height: String(SHARE_IMAGE_HEIGHT),
    resize: fit,
    quality: "80",
  });
  if (version) params.set("t", version);
  return `${value.slice(0, at)}/storage/v1/render/image/public/${path}?${params.toString()}`;
}

/** The preview for one card, or null when the row has no usable address. Only what the pro entered is used. */
export function cardShareMeta(row: CardShareRow): CardShareMeta | null {
  const path = cardSharePath(row.handle, row.slug);
  if (!path) return null;
  const name = clean(row.name, 80);
  const company = clean(row.company, 80);
  const job = clean(row.job_title, 80);
  const city = clean(row.city, 80);
  const tagline = clean(row.tagline, 160);

  const who = name || company || "Local service pro";
  const what = job || (company && company !== who ? company : "");
  const whatWhere = what ? (city ? `${what} in ${city}` : what) : city;
  const shareTitle = [who, whatWhere].filter(Boolean).join(" | ");
  const title = `${shareTitle} | guzzl.pro`;

  const business = company && company !== who ? company : "";
  const lead = [business, whatWhere].filter(Boolean).join(". ");
  const description = clean(
    tagline
      ? [lead, tagline].filter(Boolean).join(". ")
      : `${lead ? `${lead}. ` : ""}See services and get in touch with ${who} on guzzl.pro.`,
    200,
  );

  return {
    path,
    url: `${SITE_URL}${path}`,
    title,
    shareTitle,
    description,
    image: shareImageUrl(row.cover_url) ?? shareImageUrl(row.photo_url) ?? shareImageUrl(row.logo_url, "contain") ?? DEFAULT_SHARE_IMAGE,
    imageAlt: [who, whatWhere].filter(Boolean).join(", "),
  };
}

const escAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function setMeta(html: string, attr: "name" | "property", key: string, content: string): string {
  const tag = `<meta ${attr}="${key}" data-rh="true" content="${escAttr(content)}">`;
  const existing = new RegExp(`<meta\\s+${attr}="${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`, "i");
  return existing.test(html) ? html.replace(existing, () => tag) : html.replace(/<\/head>/i, () => `  ${tag}\n</head>`);
}

/** The site's own page with this card's preview tags in place of the general ones. */
export function applyShareMeta(html: string, meta: CardShareMeta): string {
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escAttr(meta.title)}</title>`);
  out = setMeta(out, "name", "description", meta.description);
  out = setMeta(out, "property", "og:type", "profile");
  out = setMeta(out, "property", "og:site_name", "guzzl.pro");
  out = setMeta(out, "property", "og:url", meta.url);
  out = setMeta(out, "property", "og:title", meta.shareTitle);
  out = setMeta(out, "property", "og:description", meta.description);
  out = setMeta(out, "property", "og:image", meta.image);
  out = setMeta(out, "property", "og:image:alt", meta.imageAlt);
  out = setMeta(out, "name", "twitter:card", "summary_large_image");
  out = setMeta(out, "name", "twitter:title", meta.shareTitle);
  out = setMeta(out, "name", "twitter:description", meta.description);
  out = setMeta(out, "name", "twitter:image", meta.image);
  const canonical = `<link rel="canonical" data-rh="true" href="${escAttr(meta.url)}">`;
  out = /<link\s+rel="canonical"[^>]*>/i.test(out)
    ? out.replace(/<link\s+rel="canonical"[^>]*>/i, () => canonical)
    : out.replace(/<\/head>/i, () => `  ${canonical}\n</head>`);
  return out;
}

/** First parts of the address the app itself uses; a card with one of these names gets no preview page. */
export const RESERVED_FIRST_PARTS: ReadonlySet<string> = new Set([
  "app", "auth", "assets", "blog", "book", "client", "confirm-email", "demo", "discover", "estimate", "for",
  "forgot-password", "get-started", "marketplace", "new-hero", "onboarding", "pay", "portal", "pricing", "privacy",
  "products", "project", "q", "ref", "request-service", "request-status", "reset-password", "security", "site",
  "terms", "about", "index", "sitemap", "robots", "favicon", "api", "functions", "storage",
]);

/**
 * The files the build writes: one per public card, newest first, never more than `max`
 * (publishing refuses a site with too many files), never over an address the app uses.
 */
export function cardPreviewPages(rows: CardShareRow[], indexHtml: string, max: number): { file: string; html: string; meta: CardShareMeta; listed: boolean }[] {
  const out: { file: string; html: string; meta: CardShareMeta; listed: boolean }[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (out.length >= max) break;
    const meta = cardShareMeta(row);
    if (!meta || seen.has(meta.path)) continue;
    const first = meta.path.split("/")[1].toLowerCase();
    // "trade-in-city" addresses open the search page for that trade, not a card.
    if (RESERVED_FIRST_PARTS.has(first) || /^.+-in-.+$/.test(first)) continue;
    seen.add(meta.path);
    out.push({ file: `${meta.path.slice(1)}/index.html`, html: applyShareMeta(indexHtml, meta), meta, listed: !!row.listed });
  }
  return out;
}

/** The site's sitemap with the listed cards added before the closing tag (cards already in it are not repeated). */
export function addCardsToSitemap(xml: string, pages: { meta: CardShareMeta; listed: boolean }[]): string {
  const lines = pages
    .filter((p) => p.listed && !xml.includes(`<loc>${p.meta.url}</loc>`))
    .map((p) => `  <url><loc>${p.meta.url}</loc></url>`);
  return lines.length ? xml.replace(/<\/urlset>/i, () => `${lines.join("\n")}\n</urlset>`) : xml;
}

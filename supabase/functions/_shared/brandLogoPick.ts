/**
 * Which copy of a pro's brand logo to draw on a given background. Pure, no imports: the same file runs
 * in the app and on the server (mirrored byte-for-byte in supabase/functions/_shared/brandLogoPick.ts).
 *
 * A brand logo is the upload as it was, plus, on paid plans, a cleaned copy (background removed), an
 * all-white copy and an all-dark copy. The choice is measured, never guessed: the logo's own average
 * drawn colour is compared with the background by WCAG contrast, and a one-colour copy is used only
 * when the logo would otherwise be hard to see and the copy is clearly easier.
 */
export interface BrandLogo {
  /** The upload exactly as it was. Always kept. */
  original: string;
  /** Background removed. */
  clean?: string | null;
  /** One colour, white. */
  white?: string | null;
  /** One colour, dark. */
  dark?: string | null;
  /** Average colour of the drawn parts of the main logo, #rrggbb. */
  ink?: string | null;
  /** The main logo has its own solid backing, so it reads on anything. */
  has_background?: boolean | null;
}

/** Graphics need 3:1 against what is behind them (WCAG 1.4.11). */
export const LOGO_MIN_CONTRAST = 3;
export const LOGO_WHITE = "#ffffff";
export const LOGO_DARK = "#0b1220";
/** What sits behind a logo in each place outside the card. */
export const LOGO_PLACE_BG = { invoice: "#ffffff", estimate: "#ffffff", email: "#ffffff", booking: "#ffffff", qr: "#ffffff", listing: "#ffffff", darkTop: "#0b1220" } as const;

function channels(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number | null {
  const c = channels(hex);
  if (!c) return null;
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast of two solid colours, 1 to 21. 1 when either is not a #rrggbb colour. */
export function logoContrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  if (la === null || lb === null) return 1;
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** The one logo used where a place has no background to measure: cleaned when there is one, else the upload. */
export function mainLogo(brand: BrandLogo | null | undefined): string | null {
  if (!brand || !brand.original) return null;
  return brand.clean || brand.original;
}

export type LogoVersion = "original" | "clean" | "white" | "dark";

/** Which copy reads on this background, and why. */
export function pickLogoVersion(brand: BrandLogo | null | undefined, background: string): { version: LogoVersion; url: string; contrast: number } | null {
  const main = mainLogo(brand);
  if (!brand || !main) return null;
  const mainVersion: LogoVersion = brand.clean ? "clean" : "original";
  const keep = (contrast: number) => ({ version: mainVersion, url: main, contrast });
  // A logo with its own backing, or one never measured, is drawn as it is.
  if (brand.has_background || !brand.ink || !channels(background)) return keep(0);
  const own = logoContrast(brand.ink, background);
  if (own >= LOGO_MIN_CONTRAST) return keep(own);
  const options: Array<{ version: LogoVersion; url: string; contrast: number }> = [];
  if (brand.white) options.push({ version: "white", url: brand.white, contrast: logoContrast(LOGO_WHITE, background) });
  if (brand.dark) options.push({ version: "dark", url: brand.dark, contrast: logoContrast(LOGO_DARK, background) });
  const best = options.sort((a, b) => b.contrast - a.contrast)[0];
  return best && best.contrast > own ? best : keep(own);
}

/** The address of the copy that reads on this background; null when the pro has no brand logo. */
export function pickLogo(brand: BrandLogo | null | undefined, background: string): string | null {
  return pickLogoVersion(brand, background)?.url ?? null;
}

/**
 * For a place that gives the logo its own small backing (a booking page, an invoice, an estimate, an email):
 * the copy to draw and the backing it reads on. White when the logo, or its dark copy, reads on white;
 * a dark backing when nothing readable on white exists (a pale logo with no dark copy, as on the Free plan).
 */
export function pickLogoOnPlate(brand: BrandLogo | null | undefined): { url: string; plate: string; version: LogoVersion } | null {
  const onWhite = pickLogoVersion(brand, LOGO_WHITE);
  if (!brand || !onWhite) return null;
  if (!brand.ink || brand.has_background || onWhite.contrast >= LOGO_MIN_CONTRAST) return { url: onWhite.url, plate: LOGO_WHITE, version: onWhite.version };
  const onDark = pickLogoVersion(brand, LOGO_DARK);
  return onDark && onDark.contrast > onWhite.contrast ? { url: onDark.url, plate: LOGO_DARK, version: onDark.version } : { url: onWhite.url, plate: LOGO_WHITE, version: onWhite.version };
}

/**
 * The copy to draw where the background cannot change (the middle of a QR code, a home-screen icon), or null
 * when no copy of the logo would be seen there, so the place goes without a logo rather than showing a blank.
 */
export function logoReadsOn(brand: BrandLogo | null | undefined, background: string): string | null {
  const v = pickLogoVersion(brand, background);
  if (!brand || !v) return null;
  return !brand.ink || brand.has_background || v.contrast >= LOGO_MIN_CONTRAST ? v.url : null;
}

/** What the database function get_brand_logo returned, made safe to use. */
export function brandLogoOf(value: unknown): BrandLogo | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const url = (x: unknown) => (typeof x === "string" && /^https:\/\//.test(x) ? x : null);
  const original = url(v.original);
  if (!original) return null;
  return {
    original, clean: url(v.clean), white: url(v.white), dark: url(v.dark),
    ink: typeof v.ink === "string" && channels(v.ink) ? v.ink.toLowerCase() : null,
    has_background: v.has_background === true,
  };
}

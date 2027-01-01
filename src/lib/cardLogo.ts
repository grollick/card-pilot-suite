/**
 * The company logo on a card. One place says how a card's saved logo settings are read
 * (theme_json.logo_*) and where each new template draws the logo, so the public card, the
 * editor preview and the picker slides cannot disagree.
 */

export type LogoSizeKey = "small" | "medium" | "large" | "xl" | "xxl";
export type LogoPositionKey = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "beside-name" | "beside-name-right";

export interface CardLogoSettings {
  position: LogoPositionKey;
  size: LogoSizeKey;
  /** 0 to 100. */
  opacity: number;
  /** A white plate behind the logo, so it reads on a dark or busy template. */
  frosted: boolean;
  glow: boolean;
}

export const DEFAULT_LOGO: CardLogoSettings = { position: "top-right", size: "medium", opacity: 100, frosted: true, glow: false };

/** S to XXL as a scale: each template has its own base size for the logo and grows or shrinks from it. */
export const LOGO_SCALE: Record<LogoSizeKey, number> = { small: 0.8, medium: 1, large: 1.25, xl: 1.5, xxl: 1.8 };

/** A card's saved logo settings, with the defaults for anything never chosen. */
export function logoSettingsOf(themeJson: Record<string, any> | null | undefined): CardLogoSettings {
  const t = themeJson ?? {};
  return {
    position: typeof t.logo_position === "string" ? (t.logo_position as LogoPositionKey) : DEFAULT_LOGO.position,
    size: t.logo_size in LOGO_SCALE ? t.logo_size : DEFAULT_LOGO.size,
    opacity: typeof t.logo_opacity === "number" ? Math.min(100, Math.max(10, t.logo_opacity)) : DEFAULT_LOGO.opacity,
    frosted: t.logo_frosted_bg !== false,
    glow: t.logo_glow === true,
  };
}

/**
 * Where a new template can hold the logo:
 * - "left" / "right": a badge in that top corner, where the corner is clear of the name, photo and buttons at every size;
 * - "name": a small mark on its own line just above the name (always clear, because it takes its own room);
 * - "own": the template has a spot built for the logo (Brand Studio's roundel, the Wallet Pass header, beside the company on Ledger, Panel and Work Truck).
 */
export type LogoSpot = "left" | "right" | "name" | "own";

interface TemplateLogo { corners?: Array<"left" | "right">; own?: boolean; /** How far down a corner badge sits (clear of a stripe or progress bars). */ top?: number }

/**
 * One entry per template in the second set. A corner is listed only where a browser check at phone width found it
 * clear of the name, photo, buttons and text at the largest logo size; a template with no free corner keeps the
 * logo above the name. Re-measure before adding a corner.
 */
export const TEMPLATE_LOGO: Record<string, TemplateLogo> = {
  horizon: { corners: ["left", "right"] },
  panel: { own: true },
  float: { corners: ["left", "right"] },
  backdrop: { corners: ["left", "right"] },
  ledger: { own: true },
  storefront: { corners: ["left", "right"] },
  work_truck: {},
  portfolio: {},
  luxe: { corners: ["right"] },
  aurora: {},
  magazine: {},
  bento: { own: true },
  blueprint: {},
  neon: {},
  cinematic: { corners: ["left", "right"] },
  reel: { own: true },
  "video-split": { own: true },
  "video-bubble": { own: true },
  letterbox: { own: true },
  "video-showcase": { own: true },
  before_after: { corners: ["left", "right"] },
  brand_studio: { own: true },
  live: {},
  story: { own: true },
  wallet_pass: { own: true },
  water: {},
  kinetic: {},
  tape: {},
  blob: {},
  stack: {},
  snow: {},
  spark: { corners: ["left", "right"] },
  pipeline: {},
  terminal: {},
  holo: {},
  lava: { corners: ["left", "right"] },
  radar: { corners: ["left", "right"] },
};

/**
 * The six older templates that had no logo, by header layout, and the full-width "modern" layout. Same rule as above:
 * a corner only where a browser check found it clear. (Classic and Bold Banner already draw the logo their own way.)
 */
export const OLDER_LAYOUT_LOGO: Record<string, TemplateLogo> = {
  split_pro: {},
  photo: { corners: ["left", "right"] },
  minimal: { own: true },
  compact: {},
  mosaic: { corners: ["left", "right"] },
  oncall: { own: true },
  modern: { corners: ["left", "right"] },
};

const logoPlaceOf = (id: string): TemplateLogo => TEMPLATE_LOGO[id] ?? OLDER_LAYOUT_LOGO[id] ?? {};

/** The spot a template uses for the pro's chosen position. A corner that is not free on this template falls back to the other corner, then to the name. */
export function logoSpotFor(templateId: string, position: LogoPositionKey | string | undefined): LogoSpot {
  const t = logoPlaceOf(templateId);
  if (t.own) return "own";
  if (position === "beside-name" || position === "beside-name-right") return "name";
  const want: "left" | "right" = position === "top-left" || position === "bottom-left" ? "left" : "right";
  const corners = t.corners ?? [];
  if (corners.includes(want)) return want;
  return corners[0] ?? "name";
}

/** The positions the editor offers on a new template (the template places the logo itself when this is empty). */
export function logoPositionsFor(templateId: string): LogoPositionKey[] {
  const t = logoPlaceOf(templateId);
  if (t.own) return [];
  const out: LogoPositionKey[] = [];
  if (t.corners?.includes("left")) out.push("top-left");
  if (t.corners?.includes("right")) out.push("top-right");
  return out.length ? [...out, "beside-name"] : [];
}

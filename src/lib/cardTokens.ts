import { fillOn, inkOn } from "@/lib/cardInk";
import { cardFontsOf } from "@/lib/cardText";
/**
 * Maps style pack themeTokens JSON to concrete CSS values / class names
 * used by card rendering components.
 */

// ─── Radius ───────────────────────────────────────────────
export function radiusStyle(px: number): string {
  return `${px}px`;
}

export function getRadii(tokens: Record<string, any>) {
  const r = tokens?.radius || {};
  return {
    card: radiusStyle(r.card ?? 16),
    button: radiusStyle(r.button ?? 12),
    input: radiusStyle(r.input ?? 12),
  };
}

// ─── Shadows ──────────────────────────────────────────────
const SHADOW_MAP: Record<string, string> = {
  none: "none",
  subtle: "0 1px 3px 0 rgba(0,0,0,0.06)",
  soft: "0 4px 20px -4px rgba(0,0,0,0.12)",
  strong: "0 8px 30px -6px rgba(0,0,0,0.25)",
};

export function getShadow(level: string): string {
  return SHADOW_MAP[level] || SHADOW_MAP.soft;
}

export function getShadows(tokens: Record<string, any>) {
  const s = tokens?.shadow || {};
  return {
    card: getShadow(s.card ?? "soft"),
    button: getShadow(s.button ?? "soft"),
  };
}

// ─── Spacing ──────────────────────────────────────────────
const SPACING_MAP: Record<string, { section: number; inner: number }> = {
  compact: { section: 16, inner: 12 },
  comfortable: { section: 24, inner: 16 },
  airy: { section: 32, inner: 20 },
};

export function getSpacing(tokens: Record<string, any>) {
  return SPACING_MAP[tokens?.spacingScale ?? "comfortable"] || SPACING_MAP.comfortable;
}

// ─── Button ───────────────────────────────────────────────
export type ButtonShape = "rounded" | "pill";
export type ButtonStyle = "filled" | "outline" | "gradient";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

/** How a template lays out the action buttons under the name. Unset on cards that never chose a template. */
export type ButtonLayout = "icons" | "stack" | "row" | "pills" | "links" | "call";

export function getButtonTokens(tokens: Record<string, any>) {
  const b = tokens?.button || {};
  return {
    shape: (b.shape ?? "rounded") as ButtonShape,
    style: (b.style ?? "filled") as ButtonStyle,
    size: (b.size ?? "lg") as ButtonSize,
    layout: (b.layout ?? undefined) as ButtonLayout | undefined,
  };
}

const BUTTON_SIZE_MAP: Record<ButtonSize, { height: number; px: number; text: string }> = {
  sm: { height: 36, px: 16, text: "13px" },
  md: { height: 42, px: 20, text: "14px" },
  lg: { height: 48, px: 24, text: "15px" },
  xl: { height: 56, px: 28, text: "16px" },
};

export function getButtonStyles(
  tokens: Record<string, any>,
  palette: { primary: string; accent: string; background: string; secondary: string }
) {
  const btn = getButtonTokens(tokens);
  const radii = getRadii(tokens);
  const shadows = getShadows(tokens);
  const size = BUTTON_SIZE_MAP[btn.size] || BUTTON_SIZE_MAP.lg;

  const base: React.CSSProperties = {
    borderRadius: btn.shape === "pill" ? "9999px" : radii.button,
    height: size.height,
    paddingLeft: size.px,
    paddingRight: size.px,
    fontSize: size.text,
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.2s ease",
    border: "none",
    boxShadow: shadows.button,
  };

  switch (btn.style) {
    case "filled":
      return { ...base, background: palette.primary, color: inkOn(palette.primary) };
    case "outline": {
      const c = inkOn(palette.background, { prefer: palette.primary });
      return { ...base, background: "transparent", color: c, border: `2px solid ${c}` };
    }
    case "gradient": {
      const f = fillOn([palette.primary, palette.accent]);
      return { ...base, background: f.background, color: f.color };
    }
    default:
      return { ...base, background: palette.primary, color: inkOn(palette.primary) };
  }
}

// ─── Header ───────────────────────────────────────────────
/** The four original layouts, drawn by CardHeader. */
export type BaseHeaderLayout = "cover" | "split" | "classic" | "hero";
/** Layouts added by the whole-card templates, drawn by CardTemplateHero. */
export type TemplateHeaderLayout = "split_pro" | "photo" | "banner" | "minimal" | "compact" | "mosaic" | "oncall";
export type HeaderLayout = BaseHeaderLayout | TemplateHeaderLayout | `v2_${string}`;

/** Layouts of the second template set, drawn whole by CardTemplateV2 ("v2_" + the template's id). */
export function isV2HeaderLayout(layout: string | undefined | null): boolean {
  return typeof layout === "string" && layout.startsWith("v2_");
}

const TEMPLATE_HEADER_LAYOUTS: string[] = ["split_pro", "photo", "banner", "minimal", "compact", "mosaic", "oncall"];
export function isTemplateHeaderLayout(layout: string | undefined | null): layout is TemplateHeaderLayout {
  return !!layout && TEMPLATE_HEADER_LAYOUTS.includes(layout);
}

export function getHeaderTokens(tokens: Record<string, any>) {
  const h = tokens?.header || {};
  return {
    layout: (h.layout ?? "classic") as HeaderLayout,
    avatarShape: (h.avatarShape ?? "circle") as "circle" | "rounded" | "square",
    titleWeight: (h.titleWeight ?? 700) as number,
  };
}

export function getAvatarRadius(shape: "circle" | "rounded" | "square"): string {
  switch (shape) {
    case "circle": return "9999px";
    case "rounded": return "16px";
    case "square": return "4px";
  }
}

// ─── Section ──────────────────────────────────────────────
/** "outlined" is a flat card with a thin border; "plain" has no card at all, only a thin line above it. */
export type SectionCardStyle = "solid" | "frosted" | "elevated" | "soft" | "glow" | "glass" | "outlined" | "plain";
export type SectionDivider = "none" | "hairline";
/** How a template writes section headings. Unset on cards that never chose a template. */
export type SectionHeadingStyle = "caps" | "bold" | "bar" | "plain";

export function getSectionTokens(tokens: Record<string, any>) {
  const s = tokens?.section || {};
  return {
    cardStyle: (s.cardStyle ?? "solid") as SectionCardStyle,
    divider: (s.divider ?? "none") as SectionDivider,
    dividerWidth: (s.dividerWidth ?? 100) as number,
    dividerColor: (s.dividerColor ?? "") as string,
    headingStyle: (s.headingStyle ?? undefined) as SectionHeadingStyle | undefined,
    /** Second template set: the colour of a section's card when it differs from the page behind it. */
    surface: (s.surface ?? undefined) as string | undefined,
  };
}

export function getSectionStyles(
  cardStyle: SectionCardStyle,
  palette: { primary: string; accent: string; background: string; secondary: string },
  tokens: Record<string, any>
): React.CSSProperties {
  const radii = getRadii(tokens);
  const shadows = getShadows(tokens);

  const base: React.CSSProperties = {
    borderRadius: radii.card,
    padding: getSpacing(tokens).inner,
    transition: "all 0.2s ease",
  };

  switch (cardStyle) {
    case "solid":
      return { ...base, background: palette.background, boxShadow: shadows.card };
    case "frosted":
      return {
        ...base,
        background: `${palette.background}CC`,
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        border: `1px solid ${palette.secondary}22`,
        boxShadow: shadows.card,
      };
    case "elevated":
      return {
        ...base,
        background: palette.background,
        boxShadow: `0 8px 32px -8px ${palette.primary}20`,
      };
    case "soft":
      return {
        ...base,
        background: `${palette.primary}08`,
        border: `1px solid ${palette.primary}12`,
      };
    case "glow":
      return {
        ...base,
        background: `${palette.background}E6`,
        boxShadow: `0 0 24px ${palette.primary}30, ${shadows.card}`,
        border: `1px solid ${palette.primary}20`,
      };
    case "glass":
      return {
        ...base,
        background: `${palette.background}1A`,
        backdropFilter: "blur(20px) saturate(1.4)",
        WebkitBackdropFilter: "blur(20px) saturate(1.4)",
        border: `1px solid ${palette.primary}18`,
        boxShadow: `0 8px 32px -8px rgba(0,0,0,0.12), inset 0 1px 0 ${palette.background}30`,
      };
    case "outlined":
      return { ...base, background: palette.background, border: `1px solid ${palette.secondary}33` };
    case "plain":
      return { ...base, borderRadius: 0, padding: `${getSpacing(tokens).inner}px 0 0`, borderTop: `1px solid ${palette.secondary}26` };
    default:
      return base;
  }
}

// ─── Contrast ─────────────────────────────────────────────
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})/i.exec(hex || "");
  if (!m) return 1;
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** WCAG contrast ratio between two hex colours. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or near-black, whichever reads better on the given colour. One of the two always passes AA. */
export function readableOn(bg: string): string {
  return contrastRatio("#FFFFFF", bg) >= contrastRatio("#0B1220", bg) ? "#FFFFFF" : "#0B1220";
}

/** The given colour if it reads at AA on the background, otherwise a dark or light stand-in that does. */
export function readableText(color: string, bg: string): string {
  return contrastRatio(color, bg) >= 4.5 ? color : readableOn(bg);
}

const hexChannels = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})/i.exec(hex || "");
  if (!m) return [255, 255, 255];
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};

/** Colour `a` moved `t` (0 to 1) of the way toward colour `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const x = hexChannels(a), y = hexChannels(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/** True when white text reads better on the colour than dark text does. */
export function isDarkHex(hex: string): boolean {
  return readableOn(hex) === "#FFFFFF";
}

/** The colour itself when it reads on the background, otherwise the same hue pushed lighter or darker until it does. */
export function legibleOn(color: string, bg: string, min = 4.5): string {
  if (contrastRatio(color, bg) >= min) return color;
  const toward = readableOn(bg);
  for (let t = 0.1; t < 1; t += 0.1) {
    const c = mixHex(color, toward, t);
    if (contrastRatio(c, bg) >= min) return c;
  }
  return toward;
}

// ─── Fonts ────────────────────────────────────────────────
export interface ResolvedFonts {
  primary: string;
  secondary: string;
  nameFont?: string;
  taglineFont?: string;
  sectionHeadingFont?: string;
  buttonFont?: string;
  nameFontSize?: number;
  taglineFontSize?: number;
  sectionHeadingFontSize?: number;
  bodyFontSize?: number;
  buttonFontSize?: number;
  nameFontWeight?: number;
  taglineFontWeight?: number;
  sectionHeadingFontWeight?: number;
  bodyFontWeight?: number;
  buttonFontWeight?: number;
  nameLetterSpacing?: number;
  taglineLetterSpacing?: number;
  bodyLineHeight?: number;
  nameTransform?: string;
  sectionHeadingTransform?: string;
  /** Size scales (0.8 to 1.4): every layout keeps its own proportions and grows or shrinks. */
  nameScale?: number;
  textScale?: number;
  buttonScale?: number;
  nameItalic?: boolean;
}

export function getFonts(tokens: Record<string, any>, fontOverrides?: Record<string, any>): ResolvedFonts {
  return {
    primary: tokens?.fontPrimary || "Inter",
    secondary: tokens?.fontSecondary || "Inter",
    ...(fontOverrides ? {
      nameFont: fontOverrides.nameFont,
      taglineFont: fontOverrides.taglineFont,
      sectionHeadingFont: fontOverrides.sectionHeadingFont,
      buttonFont: fontOverrides.buttonFont,
      nameFontSize: fontOverrides.nameFontSize,
      taglineFontSize: fontOverrides.taglineFontSize,
      sectionHeadingFontSize: fontOverrides.sectionHeadingFontSize,
      bodyFontSize: fontOverrides.bodyFontSize,
      buttonFontSize: fontOverrides.buttonFontSize,
      nameFontWeight: fontOverrides.nameFontWeight,
      taglineFontWeight: fontOverrides.taglineFontWeight,
      sectionHeadingFontWeight: fontOverrides.sectionHeadingFontWeight,
      bodyFontWeight: fontOverrides.bodyFontWeight,
      buttonFontWeight: fontOverrides.buttonFontWeight,
      nameLetterSpacing: fontOverrides.nameLetterSpacing,
      taglineLetterSpacing: fontOverrides.taglineLetterSpacing,
      bodyLineHeight: fontOverrides.bodyLineHeight,
      nameTransform: fontOverrides.nameTransform,
      sectionHeadingTransform: fontOverrides.sectionHeadingTransform,
      nameScale: fontOverrides.nameScale,
      textScale: fontOverrides.textScale,
      buttonScale: fontOverrides.buttonScale,
      nameItalic: fontOverrides.nameItalic,
    } : {}),
  };
}

/**
 * Returns a Google Fonts URL to load required fonts.
 * Includes per-element font overrides from CardFonts.
 */
export function getGoogleFontsUrl(tokens: Record<string, any>, fonts?: Record<string, any>): string | null {
  const baseFonts = getFonts(tokens);
  const needed = new Set<string>();
  if (baseFonts.primary !== "Inter") needed.add(baseFonts.primary);
  if (baseFonts.secondary !== "Inter") needed.add(baseFonts.secondary);
  // Include per-element font overrides
  if (fonts) {
    // extraFont: a template's one-off display font (Neon's sign).
    const overrideKeys = ["nameFont", "taglineFont", "sectionHeadingFont", "buttonFont", "extraFont"];
    for (const key of overrideKeys) {
      const val = fonts[key];
      if (val && val !== "Inter") needed.add(val);
    }
  }
  if (needed.size === 0) return null;
  const families = [...needed].map(f => `family=${f.replace(/ /g, "+")}:wght@300;400;500;600;700;800;900`).join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

// ─── Full resolved config ─────────────────────────────────
export interface ResolvedCardTheme {
  radii: ReturnType<typeof getRadii>;
  shadows: ReturnType<typeof getShadows>;
  spacing: ReturnType<typeof getSpacing>;
  button: ReturnType<typeof getButtonTokens>;
  header: ReturnType<typeof getHeaderTokens>;
  section: ReturnType<typeof getSectionTokens>;
  fonts: ResolvedFonts;
  palette: { primary: string; secondary: string; accent: string; background: string };
}

export function resolveCardTheme(
  tokens: Record<string, any>,
  palette: { primary: string; secondary: string; accent: string; background: string },
  fontOverrides?: Record<string, any>
): ResolvedCardTheme {
  // A few mid-tone colours take neither white nor dark text at AA. Those are nudged, just enough, here,
  // so every button and chip filled with the brand or accent colour can carry readable text.
  palette = { ...palette, primary: fillOn(palette.primary).stops[0], accent: fillOn(palette.accent || palette.primary).stops[0] };
  return {
    radii: getRadii(tokens),
    shadows: getShadows(tokens),
    spacing: getSpacing(tokens),
    button: getButtonTokens(tokens),
    header: getHeaderTokens(tokens),
    section: sectionFor(getSectionTokens(tokens), palette),
    fonts: getFonts(tokens, fontOverrides),
    palette,
  };
}

/**
 * A template's section-card colour belongs to the template's own colours. Once the pro picks a
 * background on the other side of light and dark, that colour is dropped (the layouts work one out
 * from the new background), so text is never written for a dark page onto a white card or the reverse.
 */
function sectionFor<T extends { surface?: string }>(section: T, palette: { background: string }): T {
  if (!section.surface || isDarkHex(section.surface) === isDarkHex(palette.background)) return section;
  return { ...section, surface: undefined };
}

/**
 * A card's saved look (theme_json) laid over its style pack: the one place that turns
 * saved choices into the theme a card is drawn with. Used for template thumbnails.
 */
export function resolveThemeFromJson(
  packTokens: Record<string, any> | null | undefined,
  basePalette: { primary: string; secondary: string; accent: string; background: string },
  themeJson: Record<string, any> | null | undefined,
): ResolvedCardTheme {
  const j = themeJson ?? {};
  const palette = j.palette ? { ...basePalette, ...j.palette } : basePalette;
  let merged: Record<string, any> = { ...(packTokens ?? {}) };
  const fonts = cardFontsOf(j);
  if (fonts) merged = { ...merged, fontPrimary: fonts.primary ?? merged.fontPrimary, fontSecondary: fonts.secondary ?? merged.fontSecondary };
  const t = j.tokens;
  if (t) {
    if (t.button) merged = { ...merged, button: { ...(merged.button ?? {}), ...t.button } };
    if (t.header) merged = { ...merged, header: { ...(merged.header ?? {}), ...t.header } };
    if (t.section) merged = { ...merged, section: { ...(merged.section ?? {}), ...t.section } };
    if (t.spacingScale) merged = { ...merged, spacingScale: t.spacingScale };
    if (t.shadow) merged = { ...merged, shadow: { ...(merged.shadow ?? {}), ...t.shadow } };
    if (t.radius) merged = { ...merged, radius: { ...(merged.radius ?? {}), ...t.radius } };
  }
  return resolveCardTheme(merged, palette, fonts);
}

import { contrastRatio, mixHex } from "@/lib/cardTokens";

/**
 * The one place a card decides what colour to write in.
 * Give it whatever sits behind the text (a colour, the stops of a gradient, a CSS background,
 * or a photo with its scrim) and it returns ink that reads there at WCAG AA.
 * A pro's colours are kept as fills; only the ink on top of them is adjusted.
 */

/** Minimum contrast for body text, and for large or bold text (24px, or 18.66px bold). */
export const AA = 4.5;
export const AA_LARGE = 3;
export const INK_LIGHT = "#FFFFFF";
export const INK_DARK = "#0B1220";

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;

/** One CSS colour as [r, g, b, alpha], or null when it is not a colour this reads. */
function channels(c: string): [number, number, number, number] | null {
  const s = c.trim();
  if (s[0] === "#") {
    const h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      const v = h.split("").map((x) => parseInt(x + x, 16));
      return v.some(Number.isNaN) ? null : [v[0], v[1], v[2], h.length === 4 ? v[3] / 255 : 1];
    }
    if (h.length === 6 || h.length === 8) {
      const v = [0, 2, 4, 6].slice(0, h.length / 2).map((i) => parseInt(h.slice(i, i + 2), 16));
      return v.some(Number.isNaN) ? null : [v[0], v[1], v[2], h.length === 8 ? v[3] / 255 : 1];
    }
    return null;
  }
  const m = /^rgba?\(([^)]*)\)$/i.exec(s);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map((x) => (x.endsWith("%") ? (parseFloat(x) / 100) * 255 : parseFloat(x)));
  if (p.length < 3 || p.slice(0, 3).some(Number.isNaN)) return null;
  const alpha = p.length > 3 ? (m[1].trim().endsWith("%") ? p[3] / 255 : p[3]) : 1;
  return [p[0], p[1], p[2], Number.isNaN(alpha) ? 1 : alpha];
}

/** A colour laid over another, as a solid hex. Solid colours come back unchanged. */
export function over(colour: string, under = "#FFFFFF"): string {
  const c = channels(colour);
  if (!c) return under;
  if (c[3] >= 1 && /^#[0-9a-f]{6}$/i.test(colour.trim())) return colour.trim();
  const u = channels(under) ?? [255, 255, 255, 1];
  const a = Math.max(0, Math.min(1, c[3]));
  return "#" + [0, 1, 2].map((i) => hex2(c[i] * a + u[i] * (1 - a))).join("");
}

/**
 * Every colour a background can show behind text, as solid hex: a single colour, a list of
 * gradient stops, or a CSS background such as "linear-gradient(135deg, #85A8F4, #0EA5E9)".
 * See-through colours are laid over `under`, the colour beneath them.
 */
export function backgroundStops(bg: string | string[] | null | undefined, under = "#FFFFFF"): string[] {
  const parts = Array.isArray(bg) ? bg : typeof bg === "string" ? bg.match(COLOUR) ?? [] : [];
  const base = over(under, "#FFFFFF");
  const out = parts.map((c) => over(c, base)).filter(Boolean);
  return out.length ? out : [base];
}

/** The lowest contrast a colour has against any of the stops: a gradient is only as readable as its worst end. */
export function worstContrast(ink: string, bg: string | string[], under?: string): number {
  return Math.min(...backgroundStops(bg, under).map((s) => contrastRatio(ink, s)));
}

export interface InkOptions {
  /** The colour you would like to write in (a brand colour, a muted grey). Kept when it passes, else moved lighter or darker. */
  prefer?: string;
  /** Contrast to reach: 4.5, or 3 for large or bold text. */
  min?: number;
  /** What lies under a see-through background. */
  under?: string;
}

/**
 * The text colour for any background. With `prefer`, that colour when it reads, otherwise the same
 * hue pushed lighter or darker until it does. Without it, white or near-black, whichever reads better
 * on the worst stop.
 */
export function inkOn(bg: string | string[] | null | undefined, opts: InkOptions = {}): string {
  const stops = backgroundStops(bg, opts.under);
  const min = opts.min ?? AA;
  const worst = (c: string) => Math.min(...stops.map((s) => contrastRatio(c, s)));
  const plain = worst(INK_LIGHT) >= worst(INK_DARK) ? INK_LIGHT : INK_DARK;
  const want = opts.prefer ? over(opts.prefer, stops[0]) : null;
  if (!want) return plain;
  if (worst(want) >= min) return want;
  for (let t = 0.08; t < 1; t += 0.08) {
    const c = mixHex(want, plain, t);
    if (worst(c) >= min) return c;
  }
  return plain;
}

/** A quieter version of a text colour (captions, "— Name", placeholders, small labels) that still reads on its surface. */
export function mutedOn(colour: string, bg: string | string[] | null | undefined, keep = 0.66, opts: Omit<InkOptions, "prefer"> = {}): string {
  const stops = backgroundStops(bg, opts.under);
  return inkOn(stops, { ...opts, prefer: mixHex(over(colour, stops[0]), stops[0], 1 - keep) });
}

export interface Fill {
  /** CSS background: the colour, or a gradient of the stops. */
  background: string;
  /** The ink that reads on every stop. */
  color: string;
  stops: string[];
}

/**
 * A filled button, chip or banner and the ink to write on it. The colours stay exactly as chosen
 * whenever white or near-black reads on every stop. Only a gradient that runs from very light to
 * very dark has its failing stops moved, and only as far as needed.
 */
export function fillOn(colours: string | string[], opts: { angle?: string; min?: number; ink?: string; under?: string } = {}): Fill {
  let stops = backgroundStops(colours, opts.under);
  const min = opts.min ?? AA;
  const color = opts.ink ?? inkOn(stops, { min });
  const away = contrastRatio(color, INK_DARK) > contrastRatio(color, INK_LIGHT) ? "#000000" : "#FFFFFF";
  for (let t = 0.06; t <= 1 && Math.min(...stops.map((s) => contrastRatio(color, s))) < min; t += 0.06) {
    stops = stops.map((s) => (contrastRatio(color, s) >= min ? s : mixHex(s, away, 0.06)));
  }
  const background = stops.length === 1 ? stops[0] : `linear-gradient(${opts.angle ?? "135deg"}, ${stops.join(", ")})`;
  return { background, color, stops };
}

/**
 * How dark a black scrim must be for white text to read on any photo, even a pure white one:
 * 0.56 for body text, 0.42 for large or bold text.
 */
export const PHOTO_SCRIM = 0.56;
export const PHOTO_SCRIM_LARGE = 0.42;

/**
 * A scrim to lay between a photo and white text. It holds full strength under the text
 * (the first `hold` percent from the edge the text sits on) and fades out beyond it.
 */
export function photoScrim(to: "top" | "bottom" | "left" | "right" = "top", opts: { large?: boolean; hold?: number; strength?: number } = {}): string {
  const a = opts.strength ?? (opts.large ? PHOTO_SCRIM_LARGE : PHOTO_SCRIM);
  const hold = opts.hold ?? 55;
  return `linear-gradient(to ${to}, rgba(0,0,0,${Math.min(0.92, a + 0.16)}) 0%, rgba(0,0,0,${a}) ${hold}%, rgba(0,0,0,0) 100%)`;
}

/** The colour white text is really sitting on when a photo of unknown brightness lies under a scrim: the worst case. */
export function photoStops(scrim = PHOTO_SCRIM): string[] {
  return [over(`rgba(0,0,0,${scrim})`, "#FFFFFF"), over(`rgba(0,0,0,${scrim})`, "#000000")];
}

export interface CardPalette { primary: string; secondary: string; accent: string; background: string }

/** The inks a card's sections write in, all checked against the surfaces the card really has. */
export interface CardInk {
  /** The brand colour as text (names, headings, links, prices). */
  primary: string;
  /** Body text. */
  secondary: string;
  /** Captions, "— Name", small labels, placeholders. */
  muted: string;
  /** The accent colour as text. */
  accent: string;
  /** Ink on a solid brand-coloured fill. */
  onPrimary: string;
  /** Ink on a solid accent-coloured fill. */
  onAccent: string;
  /** A brand-to-accent gradient fill with ink that reads on both ends. */
  gradient: Fill;
  /** The surfaces the inks were checked against. */
  surfaces: string[];
}

const inkCache = new Map<string, CardInk>();

/**
 * A card's inks, from its four colours. `surfaces` lists every colour section text may sit on
 * (the card background, a template's section card colour, the far end of a background gradient);
 * it defaults to the card background.
 */
export function cardInk(palette: CardPalette, surfaces?: Array<string | null | undefined>): CardInk {
  const base = over(palette.background || "#FFFFFF");
  const list = [base, ...(surfaces ?? []).filter(Boolean).map((s) => over(s as string, base))];
  const key = [palette.primary, palette.secondary, palette.accent, ...list].join("|");
  const hit = inkCache.get(key);
  if (hit) return hit;
  // Tinted panels (a wash of the brand colour over the surface) are part of nearly every section.
  const tinted = list.flatMap((s) => [s, mixHex(s, over(palette.primary || s, s), 0.1), mixHex(s, over(palette.primary || s, s), 0.2)]);
  // A little over the AA line, so a hover wash or a soft shadow behind the text never tips it under.
  const min = AA + 0.4;
  const secondary = inkOn(tinted, { prefer: palette.secondary, min });
  const ink: CardInk = {
    primary: inkOn(tinted, { prefer: palette.primary, min }),
    secondary,
    muted: mutedOn(secondary, tinted, 0.66, { min }),
    accent: inkOn(tinted, { prefer: palette.accent, min }),
    onPrimary: inkOn(palette.primary),
    onAccent: inkOn(palette.accent),
    gradient: fillOn([palette.primary, palette.accent || palette.primary]),
    surfaces: list,
  };
  if (inkCache.size > 200) inkCache.clear();
  inkCache.set(key, ink);
  return ink;
}

/** A resolved card theme's inks: checked against the card background and, on templates whose section cards have their own colour, that colour too. */
export function cardInkOf(theme: { palette: CardPalette; section?: { surface?: string } }, extraSurfaces: Array<string | null | undefined> = []): CardInk {
  return cardInk(theme.palette, [theme.section?.surface, ...extraSurfaces]);
}

/** CSS variables for a card's container, so stylesheet-only text (input placeholders) follows the card's inks. Pair with the "card-inks" class. */
export function inkVars(ink: CardInk): Record<string, string> {
  return { "--card-ink-muted": ink.muted, "--card-ink": ink.secondary };
}

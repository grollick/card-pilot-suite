import React, { createContext, useContext } from "react";

/**
 * One place for a card's text settings. Everything is saved in theme_json.fonts:
 * fonts (primary, secondary and the per-part overrides), three size scales (nameScale,
 * textScale, buttonScale) and the name's style (nameFontWeight, nameTransform,
 * nameLetterSpacing, nameItalic). Sizes are scales, not pixels, so every template keeps
 * its own proportions and only grows or shrinks.
 *
 * Older cards saved some of this elsewhere (name_font_size, name_font_weight, name_italic,
 * uppercase_name, name_letter_spacing at the top of theme_json, and pixel sizes in fonts).
 * `cardFontsOf` reads those too, so they keep working; the Text panel writes only
 * theme_json.fonts and clears the old keys.
 */

export const TEXT_SCALE = { min: 0.8, max: 1.4, step: 0.05 } as const;
export const TEXT_SIZE_STEPS = [
  { id: "S", value: 0.85 },
  { id: "M", value: 1 },
  { id: "L", value: 1.2 },
  { id: "XL", value: 1.4 },
] as const;
export const NAME_WEIGHTS = [
  { value: 400, label: "Regular" },
  { value: 500, label: "Medium" },
  { value: 600, label: "Semibold" },
  { value: 700, label: "Bold" },
  { value: 800, label: "Extra bold" },
  { value: 900, label: "Black" },
] as const;

/** The sizes the first card layouts drew at, used to turn an old pixel size into a scale. */
const LEGACY_BASE = { name: 22, text: 14, button: 14 } as const;
/** Old top-level theme_json keys the Text panel replaces. Cleared whenever the panel saves. */
export const LEGACY_TEXT_KEYS = ["name_font_size", "name_font_weight", "name_italic", "uppercase_name", "name_letter_spacing"] as const;
export const clearedLegacyText = (): Record<string, null> => Object.fromEntries(LEGACY_TEXT_KEYS.map((k) => [k, null]));

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
export const clampScale = (v: number): number => Math.round(Math.min(TEXT_SCALE.max, Math.max(TEXT_SCALE.min, v)) * 100) / 100;

/**
 * A card's text settings as one object, old keys folded in. Where an old top-level key is
 * still there it wins, because that is what the card shows today.
 */
export function cardFontsOf(themeJson: Record<string, any> | null | undefined, fonts?: Record<string, any> | null): Record<string, any> | undefined {
  const j = themeJson ?? {};
  const f: Record<string, any> = { ...(fonts ?? j.fonts ?? {}) };
  // Live edits (the theme sheet) already hold everything: the old keys must not win over them.
  if (!fonts) {
    const weight = num(j.name_font_weight);
    if (weight != null) f.nameFontWeight = weight;
    if (typeof j.name_italic === "boolean") f.nameItalic = j.name_italic;
    if (j.uppercase_name === true) f.nameTransform = "uppercase";
    const spacing = num(j.name_letter_spacing);
    if (spacing != null) f.nameLetterSpacing = spacing;
    const size = num(j.name_font_size);
    if (size != null) f.nameFontSize = size;
  }
  for (const k of ["nameScale", "textScale", "buttonScale"] as const) {
    const v = num(f[k]);
    if (v == null) delete f[k]; else f[k] = clampScale(v);
  }
  // A scale replaces the old pixel size it came from.
  if (f.nameScale != null) delete f.nameFontSize;
  if (f.textScale != null) { delete f.bodyFontSize; delete f.taglineFontSize; delete f.sectionHeadingFontSize; }
  if (f.buttonScale != null) delete f.buttonFontSize;
  for (const k of Object.keys(f)) if (f[k] == null) delete f[k];
  return Object.keys(f).length ? f : undefined;
}

export interface TextScales { name: number; text: number; button: number }

/**
 * The three scales a card is drawn with. A template that draws its own sizes (`ownSizes`)
 * turns an old pixel size into the matching scale; the first layouts keep using the pixels.
 */
export function textScalesOf(fonts: Record<string, any> | null | undefined, ownSizes = false): TextScales {
  const f = fonts ?? {};
  const one = (scale: unknown, px: unknown, base: number) => {
    const s = num(scale);
    if (s != null) return clampScale(s);
    const p = num(px);
    return ownSizes && p != null ? clampScale(p / base) : 1;
  };
  return {
    name: one(f.nameScale, f.nameFontSize, LEGACY_BASE.name),
    text: one(f.textScale, f.bodyFontSize, LEGACY_BASE.text),
    button: one(f.buttonScale, f.buttonFontSize, LEGACY_BASE.button),
  };
}

/** A size multiplied by a scale: numbers stay numbers, clamp() and friends are wrapped in calc(). */
export function scaleSize<T extends number | string | undefined>(size: T, k: number): T {
  if (size == null || k === 1) return size;
  if (typeof size === "number") return (Math.round(size * k * 10) / 10) as T;
  return (/(px|cqw|vw|rem)/.test(size) ? `calc(${size} * ${k})` : size) as T;
}

/** The name's own style, laid over a template's: only what the pro has set. */
export function nameStyleOf(fonts: Record<string, any> | null | undefined): React.CSSProperties {
  const f = fonts ?? {};
  const s: React.CSSProperties = {};
  if (num(f.nameFontWeight) != null) s.fontWeight = f.nameFontWeight;
  if (typeof f.nameTransform === "string") s.textTransform = f.nameTransform as any;
  if (f.nameItalic === true) s.fontStyle = "italic";
  if (num(f.nameLetterSpacing)) s.letterSpacing = `${f.nameLetterSpacing}px`;
  return s;
}

type Kind = "name" | "text" | "button";
export interface CardText {
  scales: TextScales;
  /** Font stacks for parts the pro gave their own font. */
  buttonFont?: string;
  buttonWeight?: number;
  headingFont?: string;
  headingWeight?: number;
  headingTransform?: string;
  taglineFont?: string;
  taglineWeight?: number;
  /** Mark headings (data-v2-heading), so a tap on one in the editor can open the Text settings. */
  mark?: boolean;
  /** The exact strings a template draws as section headings and as its tagline. */
  headings?: Set<string>;
  taglines?: Set<string>;
}

const stackOf = (name: unknown) => (typeof name === "string" && name ? `'${name}', system-ui, sans-serif` : undefined);

/** What the pro's settings mean for drawing: scales plus the per-part fonts. `ownSizes` as in textScalesOf. */
export function cardTextOf(fonts: Record<string, any> | null | undefined, ownSizes = false): CardText {
  const f = fonts ?? {};
  return {
    scales: textScalesOf(f, ownSizes),
    buttonFont: stackOf(f.buttonFont), buttonWeight: ownSizes ? num(f.buttonFontWeight) : undefined,
    headingFont: stackOf(f.sectionHeadingFont), headingWeight: num(f.sectionHeadingFontWeight),
    headingTransform: typeof f.sectionHeadingTransform === "string" ? f.sectionHeadingTransform : undefined,
    taglineFont: stackOf(f.taglineFont), taglineWeight: num(f.taglineFontWeight),
  };
}

const idle = (t: CardText) =>
  !(t.mark && t.headings?.size) && t.scales.name === 1 && t.scales.text === 1 && t.scales.button === 1 && !t.buttonFont && t.buttonWeight == null
  && !((t.headingFont || t.headingWeight != null || t.headingTransform) && t.headings?.size) && !((t.taglineFont || t.taglineWeight != null) && t.taglines?.size);

const FIELD = new Set(["input", "textarea", "select"]);

function walk(node: React.ReactNode, kind: Kind, t: CardText): React.ReactNode {
  if (Array.isArray(node)) {
    let changed = false;
    const out = node.map((n) => { const w = walk(n, kind, t); if (w !== n) changed = true; return w; });
    return changed ? out : node;
  }
  if (!React.isValidElement(node)) return node;
  const el = node as React.ReactElement<any>;
  const type = el.type as any;
  const props = el.props ?? {};
  let k = kind;
  let style: React.CSSProperties | undefined;
  let attrs: Record<string, string> | undefined;
  if (typeof type === "string") {
    // Typing fields keep their size: under 16px a phone zooms in on them.
    if (FIELD.has(type)) return node;
    const isButton = kind !== "button" && (type === "button" || props["data-card-action"] != null);
    if (isButton) k = "button";
    if (type === "h1" && kind === "text") k = "name";
    if (props["data-text-kind"]) k = props["data-text-kind"] as Kind;
    const s: React.CSSProperties | undefined = props.style;
    const patch: React.CSSProperties = {};
    const size = s?.fontSize as number | string | undefined;
    const scaled = scaleSize(size, t.scales[k]);
    if (scaled !== size) patch.fontSize = scaled;
    if (isButton) {
      if (t.buttonFont) patch.fontFamily = t.buttonFont;
      if (t.buttonWeight != null) patch.fontWeight = t.buttonWeight;
    } else if (k === "text" && typeof props.children === "string") {
      if (t.headings?.has(props.children)) {
        if (t.mark) attrs = { "data-v2-heading": "" };
        if (t.headingFont) patch.fontFamily = t.headingFont;
        if (t.headingWeight != null) patch.fontWeight = t.headingWeight;
        if (t.headingTransform) patch.textTransform = t.headingTransform as any;
      } else if (t.taglines?.has(props.children)) {
        if (t.taglineFont) patch.fontFamily = t.taglineFont;
        if (t.taglineWeight != null) patch.fontWeight = t.taglineWeight;
      }
    }
    if (Object.keys(patch).length) style = { ...(s ?? {}), ...patch };
  } else if (type !== React.Fragment) {
    // A component marked textOwn applies the settings to what it draws itself; any other
    // component is passed over, and the pieces handed to it as children are still done here.
    if (type.textOwn) return node;
    if (type.textKind) k = type.textKind as Kind;
  }
  const kids = props.children;
  const nextKids = kids == null ? kids : walk(kids, k, t);
  if (!style && !attrs && nextKids === kids) return node;
  const next: Record<string, any> = { ...attrs };
  if (style) next.style = style;
  if (nextKids === kids) return React.cloneElement(el, next);
  // Several children go back the way JSX passes them, so React does not ask a fixed set of children for keys.
  return Array.isArray(nextKids) && nextKids.length > 1 ? React.cloneElement(el, next, ...nextKids) : React.cloneElement(el, { ...next, children: nextKids });
}

/** Draws a piece of card with the pro's text sizes and per-part fonts applied. Nothing changes when none are set. */
export function scaleTextTree(node: React.ReactNode, t: CardText | null | undefined, kind: Kind = "text"): React.ReactNode {
  if (!t || idle(t)) return node;
  const out = walk(node, kind, t);
  // A changed list of children goes back as a fragment, which React reads exactly like the list it replaces.
  return Array.isArray(out) && out !== node ? React.createElement(React.Fragment, null, ...out) : out;
}

const CardTextContext = createContext<CardText | null>(null);
export const CardTextProvider = CardTextContext.Provider;
/** For a component inside a card that draws its own text: wrap what it returns. */
export function useScaledText(): <N extends React.ReactNode>(node: N, kind?: Kind) => N {
  const t = useContext(CardTextContext);
  return (node, kind) => scaleTextTree(node, t, kind) as typeof node;
}
export const useCardText = (): CardText | null => useContext(CardTextContext);

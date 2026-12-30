// What each "look" control in the card editor is allowed to change.
// A style preset, a colour preset and custom colours change colours (a style preset also the two
// fonts); they never touch the template, its layout, sizes, the logo or any other setting.
import { CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook, getWholeTemplate } from "@/lib/cardTemplates";

type Theme = Record<string, any>;
export interface LookPalette { primary: string; secondary: string; accent: string; background: string }
export interface LookPreset { id: string; palette: LookPalette; fonts: { primary: string; secondary: string } }

const ALL_TEMPLATES = [...CARD_TEMPLATES_V2, ...WHOLE_CARD_TEMPLATES];

/** The template that owns a hero layout token, or null for a layout no template draws. */
export function templateIdForLayout(layout: unknown): string | null {
  if (typeof layout !== "string") return null;
  return ALL_TEMPLATES.find((t) => t.tokens.header.layout === layout)?.id ?? null;
}

/**
 * The template_id that belongs with a theme's hero layout. The layout is what the card draws,
 * so the id follows it: a theme can never name one template and draw another.
 */
export function templateIdFor(theme: Theme | null | undefined): string | null {
  const layout = theme?.tokens?.header?.layout;
  // A card that never chose a layout keeps whatever id it has.
  if (layout === undefined || layout === null) return theme?.template_id ?? null;
  return templateIdForLayout(layout);
}

/** Adds the matching template_id to a set of fields about to be saved, when it would otherwise disagree. */
export function withSyncedTemplateId(current: Theme | null | undefined, fields: Theme): Theme {
  const next = { ...(current ?? {}), ...fields };
  const id = templateIdFor(next);
  return (next.template_id ?? null) === id ? fields : { ...fields, template_id: id };
}

/** The fields a style preset or colour change may touch. Undo puts exactly these back. */
export const PRESET_FIELDS = ["palette", "fonts", "style_preset_id"] as const;

export function pickPresetFields(theme: Theme | null | undefined): Theme {
  const out: Theme = {};
  for (const k of PRESET_FIELDS) out[k] = theme?.[k] ?? null;
  return out;
}

/** A style preset: its colours and its two fonts. Text sizes and name style stay as they are. */
export function stylePresetFields(theme: Theme | null | undefined, preset: LookPreset): Theme {
  const fonts: Theme = { ...((theme?.fonts ?? {}) as Theme), primary: preset.fonts.primary, secondary: preset.fonts.secondary };
  // A heading font picked for the name alone would hide the preset's heading font.
  delete fonts.nameFont;
  return { palette: { ...preset.palette }, fonts, style_preset_id: preset.id };
}

/** A colour preset or one custom colour: the palette only. */
export function paletteFields(theme: Theme | null | undefined, palette: Partial<LookPalette>): Theme {
  return { palette: { ...((theme?.palette ?? {}) as Theme), ...palette }, style_preset_id: null };
}

/**
 * "Reset" in the theme editor: back to the worn template's own colours, fonts and shapes (or the
 * style's defaults on a card with no template). The layout, photo size and badge are kept.
 */
export function resetLook(
  theme: Theme | null | undefined,
  fallback: { palette: LookPalette; fonts: { primary: string; secondary: string } },
): { palette: LookPalette; fonts: Theme; tokens: Theme } {
  const cur = theme ?? {};
  const tpl = getWholeTemplate(templateIdFor(cur));
  if (tpl) {
    const look = buildTemplateLook(tpl, { ...cur, fonts: {} }, { keepColours: false });
    return { palette: look.palette, fonts: look.fonts, tokens: look.tokens };
  }
  const header = cur.tokens?.header;
  return { palette: { ...fallback.palette }, fonts: { ...fallback.fonts }, tokens: header ? { header: { ...header } } : {} };
}

/** A colour as #rrggbb, which is the only form a colour input accepts. */
export function toHex6(colour: unknown): string {
  const c = String(colour ?? "").trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(c)) return ("#" + c.slice(1).split("").map((x) => x + x).join("")).toLowerCase();
  if (/^#[0-9a-f]{8}$/i.test(c)) return c.slice(0, 7).toLowerCase();
  return "#000000";
}

/** The style preset a card is wearing: the one it saved, while its colours and fonts are still that preset's. */
export function activeStylePresetId(theme: Theme | null | undefined, presets: LookPreset[]): string | null {
  const preset = presets.find((p) => p.id === theme?.style_preset_id);
  if (!preset) return null;
  const pal = (theme?.palette ?? {}) as Theme;
  const same = (["primary", "secondary", "accent", "background"] as const).every((k) => toHex6(pal[k]) === toHex6(preset.palette[k]));
  return same && theme?.fonts?.primary === preset.fonts.primary && theme?.fonts?.secondary === preset.fonts.secondary ? preset.id : null;
}

/** What setup may not replace on a card that already has a saved look. */
const SETUP_LOOK_FIELDS = ["palette", "cardLayout", "style_pack", "primary_color", "secondary_color", "accent_color"] as const;

/**
 * Running setup again (or the instant card page) on a card that already exists: the wording
 * setup wrote is updated, and everything about the card's look is kept: template, layout,
 * colours, fonts, logo, cover and every other setting. A brand-new card takes setup's look whole.
 */
export function keepSavedLook(existing: Theme | null | undefined, fresh: Theme): Theme {
  if (!existing || Object.keys(existing).length === 0) return fresh;
  const next: Theme = { ...existing, ...fresh };
  for (const k of SETUP_LOOK_FIELDS) {
    if (existing[k] !== undefined && existing[k] !== null) next[k] = existing[k];
    // A card wearing a template takes no layout or colours from setup at all.
    else if (existing.template_id || existing.tokens?.header?.layout) delete next[k];
  }
  return next;
}

import { useEffect, useMemo, useRef } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BRAND_FONT_PAIRS, CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES } from "@/lib/cardTemplates";
import { NAME_WEIGHTS, TEXT_SCALE, TEXT_SIZE_STEPS, clampScale, textScalesOf } from "@/lib/cardText";

/**
 * The one text editor for a card: fonts, sizes and the name's style. It reads and returns the
 * whole theme_json.fonts object, so the Style tab, the phone sheet and the theme sheet's Type
 * tab all show and save the same values.
 */

export type TextPart = "fonts" | "name" | "size";

const BASE_FONTS = [
  "Inter", "DM Sans", "Poppins", "Montserrat", "Outfit", "Raleway", "Space Grotesk", "Sora", "Josefin Sans", "Roboto", "Open Sans",
  "Lato", "Nunito", "Rubik", "Work Sans", "Barlow", "Karla", "Manrope", "Archivo", "Plus Jakarta Sans", "Bricolage Grotesque",
  "Lexend", "Figtree", "Geist", "DM Serif Display", "Playfair Display", "Lora", "Crimson Pro", "Libre Baskerville", "Merriweather",
  "Bitter", "Cormorant Garamond", "Instrument Serif", "Bebas Neue", "Oswald", "Abril Fatface", "Righteous", "Pacifico", "Caveat",
];
/** Every font a pro can pick: the long-standing list plus each template's and pairing's own fonts. */
export const TEXT_FONTS: string[] = Array.from(new Set([
  ...BASE_FONTS,
  ...[...CARD_TEMPLATES_V2, ...WHOLE_CARD_TEMPLATES].flatMap((t) => [t.fonts.primary, t.fonts.secondary]),
  ...BRAND_FONT_PAIRS.flatMap((p) => [p.primary, p.secondary]),
])).sort((a, b) => a.localeCompare(b));

const loaded = new Set<string>();
/** Loads just the letters of each font's own name, so a list can draw every option in its font without loading whole fonts. */
export function loadFontSamples(names: string[]) {
  if (typeof document === "undefined") return;
  for (const name of names) {
    if (!name || name === "Inter" || loaded.has(name)) continue;
    loaded.add(name);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.dataset.fontSample = name;
    link.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}&text=${encodeURIComponent(name + " +")}&display=swap`;
    document.head.appendChild(link);
  }
}

const DEFAULT = "__template__";
const face = (name: string) => ({ fontFamily: `'${name}', system-ui, sans-serif` });

export interface CardTextPanelProps {
  /** The card's text settings as saved (theme_json.fonts, old keys folded in). */
  fonts: Record<string, any>;
  /** The fonts the worn template (or the style) starts with. */
  defaults: { primary: string; secondary: string };
  onChange: (next: Record<string, any>) => void;
  /** Scroll to a part of the panel: changes when the pro taps the name or a heading on the card. */
  focus?: { part: TextPart; n: number } | null;
  onUndo?: () => void;
  /** Opens the fields where the name itself is typed. */
  onEditName?: () => void;
}

export default function CardTextPanel({ fonts, defaults, onChange, focus, onUndo, onEditName }: CardTextPanelProps) {
  const root = useRef<HTMLDivElement>(null);
  const f = fonts ?? {};
  const heading: string = f.nameFont || f.primary || defaults.primary;
  const body: string = f.secondary || defaults.secondary;
  const headingIsDefault = heading === defaults.primary;
  const bodyIsDefault = body === defaults.secondary;
  const scales = textScalesOf(f);
  const set = (patch: Record<string, any>) => {
    const next: Record<string, any> = { ...f, ...patch };
    for (const k of Object.keys(next)) if (next[k] == null) delete next[k];
    onChange(next);
  };
  const untouched = useMemo(() => {
    const keys = Object.keys(f).filter((k) => f[k] != null && k !== "primary" && k !== "secondary");
    return keys.length === 0 && headingIsDefault && bodyIsDefault;
  }, [f, headingIsDefault, bodyIsDefault]);

  useEffect(() => { loadFontSamples(BRAND_FONT_PAIRS.map((p) => p.primary)); }, []);
  useEffect(() => {
    if (!focus) return;
    const id = window.requestAnimationFrame(() => {
      const el = root.current?.querySelector<HTMLElement>(`[data-text-part="${focus.part}"]`);
      el?.scrollIntoView?.({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth" });
      el?.focus?.({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [focus?.n, focus?.part]);

  const label = "text-[11px] font-medium text-muted-foreground [[data-editor-sheet]_&]:text-xs";
  const block = "space-y-2.5 rounded-xl border border-border/20 p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const chip = (on: boolean) =>
    `min-h-[36px] rounded-lg border px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [[data-editor-sheet]_&]:min-h-[44px] [[data-editor-sheet]_&]:text-sm ${
      on ? "border-primary bg-primary text-primary-foreground" : "border-border/40 bg-background text-foreground hover:bg-accent/50"}`;

  const fontPicker = (id: "heading" | "body", value: string, isDefault: boolean, fallback: string, pick: (font: string | null) => void) => (
    <div className="space-y-1">
      <span className={label} id={`text-${id}-label`}>{id === "heading" ? "Heading font" : "Body font"}</span>
      <Select value={isDefault ? DEFAULT : value} onValueChange={(v) => pick(v === DEFAULT ? null : v)} onOpenChange={(open) => { if (open) loadFontSamples(TEXT_FONTS); }}>
        <SelectTrigger data-text-font={id} aria-labelledby={`text-${id}-label`} className="h-10 text-[13px] [[data-editor-sheet]_&]:h-11">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value={DEFAULT}><span style={face(fallback)}>Template default ({fallback})</span></SelectItem>
          {TEXT_FONTS.filter((x) => x !== fallback).map((font) => (
            <SelectItem key={font} value={font}><span style={face(font)}>{font}</span></SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const sizeRow = (key: "nameScale" | "textScale" | "buttonScale", id: "name" | "text" | "button", title: string) => {
    const value = scales[id];
    // Choosing a size replaces any old pixel size it came from.
    const clear = id === "name" ? { nameFontSize: null } : id === "text" ? { bodyFontSize: null, taglineFontSize: null, sectionHeadingFontSize: null } : { buttonFontSize: null };
    const pick = (v: number) => set({ ...clear, [key]: clampScale(v) === 1 ? null : clampScale(v) });
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className={label} id={`text-size-${id}`}>{title}</span>
          <span className="text-[11px] tabular-nums text-muted-foreground" data-text-size-value={id}>{Math.round(value * 100)}%</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-labelledby={`text-size-${id}`}>
          {TEXT_SIZE_STEPS.map((s) => (
            <button key={s.id} type="button" data-text-size={`${id}-${s.id}`} aria-pressed={Math.abs(value - s.value) < 0.001} className={chip(Math.abs(value - s.value) < 0.001)} onClick={() => pick(s.value)}>{s.id}</button>
          ))}
        </div>
        <Slider aria-label={`${title}, fine`} min={TEXT_SCALE.min} max={TEXT_SCALE.max} step={TEXT_SCALE.step} value={[value]} onValueChange={([v]) => pick(v)} className="py-2" />
      </div>
    );
  };

  const weight = typeof f.nameFontWeight === "number" ? String(f.nameFontWeight) : DEFAULT;
  const caseOf = f.nameTransform === "uppercase" ? "uppercase" : f.nameTransform === "none" ? "none" : DEFAULT;
  const spacing = typeof f.nameLetterSpacing === "number" ? f.nameLetterSpacing : 0;

  return (
    <div ref={root} data-text-panel className="space-y-3">
      <div data-text-part="fonts" tabIndex={-1} className={block}>
        <p className="text-[12px] font-semibold text-foreground [[data-editor-sheet]_&]:text-sm">Fonts</p>
        {fontPicker("heading", heading, headingIsDefault, defaults.primary, (font) => set({ primary: font ?? defaults.primary, nameFont: null }))}
        {fontPicker("body", body, bodyIsDefault, defaults.secondary, (font) => set({ secondary: font ?? defaults.secondary }))}
        <div className="space-y-1.5">
          <span className={label}>Pairings</span>
          <div className="flex flex-wrap gap-1.5">
            {BRAND_FONT_PAIRS.map((pair) => {
              const on = heading === pair.primary && body === pair.secondary;
              return (
                <button key={pair.id} type="button" data-text-pair={pair.id} aria-pressed={on} className={chip(on)} style={face(pair.primary)}
                  onClick={() => set({ primary: pair.primary, secondary: pair.secondary, nameFont: null })}>{pair.label}</button>
              );
            })}
          </div>
        </div>
      </div>

      <div data-text-part="size" tabIndex={-1} className={block}>
        <p className="text-[12px] font-semibold text-foreground [[data-editor-sheet]_&]:text-sm">Size</p>
        {sizeRow("nameScale", "name", "Name size")}
        {sizeRow("textScale", "text", "Text size")}
        {sizeRow("buttonScale", "button", "Button text")}
        <p className="text-[11px] leading-snug text-muted-foreground">A long name still shrinks to fit, so no word ever breaks.</p>
      </div>

      <div data-text-part="name" tabIndex={-1} className={block}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-semibold text-foreground [[data-editor-sheet]_&]:text-sm">Name style</p>
          {onEditName && <button type="button" onClick={onEditName} className="min-h-[36px] rounded px-1 text-[11px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [[data-editor-sheet]_&]:min-h-[44px]">Change the name</button>}
        </div>
        <div className="space-y-1">
          <span className={label} id="text-weight-label">Weight</span>
          <Select value={weight} onValueChange={(v) => set({ nameFontWeight: v === DEFAULT ? null : Number(v) })}>
            <SelectTrigger data-text-weight aria-labelledby="text-weight-label" className="h-10 text-[13px] [[data-editor-sheet]_&]:h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={DEFAULT}>Template default</SelectItem>
              {NAME_WEIGHTS.map((w) => <SelectItem key={w.value} value={String(w.value)}><span style={{ fontWeight: w.value }}>{w.label}</span></SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <span className={label} id="text-case-label">Case</span>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-labelledby="text-case-label">
            {([[DEFAULT, "Template"], ["none", "Normal"], ["uppercase", "UPPER"]] as const).map(([v, l]) => (
              <button key={v} type="button" data-text-case={v === DEFAULT ? "template" : v} aria-pressed={caseOf === v} className={chip(caseOf === v)} onClick={() => set({ nameTransform: v === DEFAULT ? null : v })}>{l}</button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={label}>Letter spacing</span>
            <span className="text-[11px] tabular-nums text-muted-foreground">{spacing === 0 ? "Template" : `${spacing > 0 ? "+" : ""}${spacing}px`}</span>
          </div>
          <Slider aria-label="Name letter spacing" min={-2} max={12} step={0.5} value={[spacing]} onValueChange={([v]) => set({ nameLetterSpacing: v === 0 ? null : v })} className="py-2" />
        </div>
        <label className="flex min-h-[44px] items-center justify-between gap-3">
          <span className={label}>Italic</span>
          <Switch data-text-italic aria-label="Italic name" checked={f.nameItalic === true} onCheckedChange={(v) => set({ nameItalic: v ? true : null })} />
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button type="button" data-text-reset disabled={untouched}
          onClick={() => onChange({ primary: defaults.primary, secondary: defaults.secondary })}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded px-1 text-[12px] font-medium text-primary hover:underline disabled:text-muted-foreground disabled:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset to template
        </button>
        {onUndo && (
          <button type="button" data-text-undo onClick={onUndo}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded px-1 text-[12px] font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Undo2 className="h-3.5 w-3.5" aria-hidden /> Undo
          </button>
        )}
      </div>
    </div>
  );
}

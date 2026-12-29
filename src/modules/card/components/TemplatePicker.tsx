import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  WHOLE_CARD_TEMPLATES,
  buildTemplateLook,
  applyTemplateSections,
  type WholeCardTemplate,
} from "@/lib/cardTemplates";
import { resolveThemeFromJson, isTemplateHeaderLayout, type ResolvedCardTheme } from "@/lib/cardTokens";
import CardHeader from "./CardHeader";
import CardSectionWrapper from "./CardSectionWrapper";
import CardTemplateHero, { CardActions, CardSectionHeading, templatePhotos, templateServiceNames, type CardAction } from "./CardTemplateHero";

/** What a thumbnail needs to draw the pro's own card in a template. */
export interface TemplateCardData {
  name: string;
  profession: string;
  company?: string | null;
  city?: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  logoUrl: string | null;
  actions: CardAction[];
  iconsOnly: boolean;
  sections: Array<{ id: string; label: string; enabled: boolean; content?: any }>;
  themeJson: Record<string, any>;
  packTokens?: Record<string, any> | null;
  basePalette: { primary: string; secondary: string; accent: string; background: string };
}

const THUMB_SCALE = 0.42;
const THUMB_HEIGHT = 210;
const TEMPLATE_FONTS_URL = "https://fonts.googleapis.com/css2?" +
  ["DM Sans", "Playfair Display", "Montserrat", "Space Grotesk", "Poppins", "Sora", "Barlow"]
    .map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700;800`).join("&") + "&display=swap";

/** One request for the fonts the templates use, the first time the picker shows. */
function useTemplateFonts() {
  useEffect(() => {
    if (document.querySelector(`link[href="${TEMPLATE_FONTS_URL}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = TEMPLATE_FONTS_URL;
    document.head.appendChild(link);
  }, []);
}

/** True once the element has been near the screen. Thumbnails off-screen stay empty until then. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); }
    }, { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

/** A small, still picture of the pro's own card in one template. Drawn once, shrunk with CSS. */
export function TemplateThumb({ template, data, keepColours }: { template: WholeCardTemplate; data: TemplateCardData; keepColours: boolean }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  const theme: ResolvedCardTheme = useMemo(
    () => resolveThemeFromJson(data.packTokens, data.basePalette, { ...data.themeJson, ...buildTemplateLook(template, data.themeJson, { keepColours }) }),
    [template, data.packTokens, data.basePalette, data.themeJson, keepColours],
  );
  const sections = useMemo(() => applyTemplateSections(template, data.sections).filter((s) => s.enabled && s.id !== "hero"), [template, data.sections]);
  const j = data.themeJson;

  return (
    <div
      ref={ref}
      data-template-thumb={template.id}
      aria-hidden
      className="relative w-full overflow-hidden rounded-lg border border-border bg-muted"
      style={{ height: THUMB_HEIGHT, contain: "strict" }}
    >
      {seen && (
        <div
          // @ts-expect-error inert is a valid attribute; older React types do not list it
          inert=""
          style={{
            width: `${100 / THUMB_SCALE}%`, transform: `scale(${THUMB_SCALE})`, transformOrigin: "top left",
            pointerEvents: "none", background: theme.palette.background, padding: 16, boxSizing: "border-box", minHeight: THUMB_HEIGHT / THUMB_SCALE,
          }}
        >
          {isTemplateHeaderLayout(theme.header.layout) ? (
            <CardTemplateHero
              theme={theme}
              name={data.name || "Your Name"}
              profession={data.profession}
              company={data.company}
              showCompany={j.show_company !== false}
              city={data.city}
              avatarUrl={data.avatarUrl}
              coverUrl={data.coverUrl}
              coverOffsetY={typeof j.cover_offset_y === "number" ? j.cover_offset_y : 0}
              coverFlipX={j.cover_flip_x === true}
              logoUrl={data.logoUrl}
              uppercaseName={j.uppercase_name === true}
              actions={data.actions}
              iconsOnly={data.iconsOnly}
              photos={templatePhotos(data.sections)}
              services={templateServiceNames(data.sections)}
              bookingOn={false}
            />
          ) : (
            <div style={{ borderRadius: theme.radii.card, boxShadow: theme.shadows.card, background: theme.palette.background, overflow: "hidden", padding: theme.spacing.inner }}>
              <div style={{ margin: `-${theme.spacing.inner}px`, marginBottom: 0 }}>
                <CardHeader
                  still
                  theme={theme}
                  name={data.name || "Your Name"}
                  profession={data.profession}
                  company={data.company ?? undefined}
                  showCompany={j.show_company !== false}
                  avatarUrl={data.avatarUrl}
                  coverUrl={data.coverUrl}
                  coverOffsetY={typeof j.cover_offset_y === "number" ? j.cover_offset_y : 0}
                  coverFlipX={j.cover_flip_x === true}
                  coverHeight={typeof j.cover_height === "number" ? j.cover_height : 144}
                  logoUrl={data.logoUrl}
                  uppercaseName={j.uppercase_name === true}
                />
              </div>
              <div style={{ marginTop: 12 }}>
                <CardActions theme={theme} actions={data.actions} iconsOnly={data.iconsOnly} />
              </div>
            </div>
          )}
          {/* The sections, in this template's order, as simple blocks */}
          <div style={{ display: "flex", flexDirection: "column", gap: theme.spacing.section, marginTop: theme.spacing.section }}>
            {sections.slice(0, 3).map((sec) => (
              <ThumbSection key={sec.id} theme={theme} label={sec.id === "quote_calculator" ? "Instant Quote" : sec.label} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ThumbSection({ theme, label }: { theme: ResolvedCardTheme; label: string }) {
  const bar = (w: string) => <div style={{ height: 8, width: w, borderRadius: 4, background: `${theme.palette.secondary}26`, marginTop: 8 }} />;
  const style: React.CSSProperties = theme.section.cardStyle === "plain"
    ? { borderTop: `1px solid ${theme.palette.secondary}26`, paddingTop: theme.spacing.inner }
    : theme.section.cardStyle === "outlined"
      ? { border: `1px solid ${theme.palette.secondary}33`, borderRadius: theme.radii.card, padding: theme.spacing.inner }
      : theme.section.cardStyle === "soft"
        ? { background: `${theme.palette.primary}08`, border: `1px solid ${theme.palette.primary}12`, borderRadius: theme.radii.card, padding: theme.spacing.inner }
        : { background: theme.palette.background, boxShadow: theme.shadows.card === "none" ? "0 4px 20px -4px rgba(0,0,0,0.12)" : theme.shadows.card, borderRadius: theme.radii.card, padding: theme.spacing.inner };
  return (
    <div style={style}>
      <CardSectionHeading theme={theme} label={label} />
      {bar("92%")}{bar("70%")}
    </div>
  );
}

interface PickerProps {
  data: TemplateCardData;
  activeId: string | null;
  suggestedIds: string[];
  keepColours: boolean;
  onKeepColoursChange: (v: boolean) => void;
  onApply: (id: string) => void;
  /** Desktop only: show a template on the big card while the mouse or keyboard focus is on it. */
  onPreview?: (id: string | null) => void;
}

function TemplateCardButton({ template, data, keepColours, active, suggested, onApply, onPreview, className = "" }: {
  template: WholeCardTemplate; data: TemplateCardData; keepColours: boolean; active: boolean; suggested: boolean;
  onApply: (id: string) => void; onPreview?: (id: string | null) => void; className?: string;
}) {
  return (
    // A div, not a button: the thumbnail inside draws the card's own buttons.
    <div
      role="button"
      tabIndex={0}
      data-template-card={template.id}
      aria-pressed={active}
      aria-label={`${template.name} template. ${template.description}.${suggested ? " Suggested for your trade." : ""}${active ? " In use." : ""}`}
      onClick={() => onApply(template.id)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onApply(template.id); } }}
      onMouseEnter={onPreview ? () => onPreview(template.id) : undefined}
      onMouseLeave={onPreview ? () => onPreview(null) : undefined}
      onFocus={onPreview ? () => onPreview(template.id) : undefined}
      onBlur={onPreview ? () => onPreview(null) : undefined}
      className={`group relative flex min-h-[44px] cursor-pointer flex-col rounded-xl border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
        active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"
      } ${className}`}
    >
      <TemplateThumb template={template} data={data} keepColours={keepColours} />
      {active && (
        <span aria-hidden className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
          <Check className="h-3.5 w-3.5" />
        </span>
      )}
      <span className="mt-2 block px-1 text-[13px] font-semibold leading-tight text-foreground">{template.name}</span>
      <span className="mt-0.5 block px-1 pb-1 text-[11px] leading-snug text-muted-foreground">{template.description}</span>
      {suggested && (
        <span className="mx-1 mb-1 mt-0.5 inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
          <Sparkles className="h-3 w-3" aria-hidden /> Suggested for your trade
        </span>
      )}
    </div>
  );
}

function KeepColours({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-foreground">Keep my colours</span>
        <span className="block text-[11px] leading-snug text-muted-foreground">Change the layout and style, not your brand colours</span>
      </span>
      <Switch checked={value} onCheckedChange={onChange} aria-label="Keep my colours" />
    </label>
  );
}

/** Suggested templates first, then the rest in their usual order. */
function ordered(suggestedIds: string[]) {
  return [...WHOLE_CARD_TEMPLATES].sort((a, b) => Number(suggestedIds.includes(b.id)) - Number(suggestedIds.includes(a.id)));
}

/** The full picker: every template in a grid. Desktop left panel, and the phone's "See all" sheet. */
export function TemplateGrid({ data, activeId, suggestedIds, keepColours, onKeepColoursChange, onApply, onPreview }: PickerProps) {
  useTemplateFonts();
  return (
    <div data-template-picker className="space-y-3">
      <p className="px-1 text-xs leading-snug text-muted-foreground">
        A template changes the layout, section order and style. Your wording and photos are never deleted.
      </p>
      <KeepColours value={keepColours} onChange={onKeepColoursChange} />
      <div className="grid grid-cols-2 gap-2" onMouseLeave={onPreview ? () => onPreview(null) : undefined}>
        {ordered(suggestedIds).map((t) => (
          <TemplateCardButton
            key={t.id} template={t} data={data} keepColours={keepColours}
            active={activeId === t.id} suggested={suggestedIds.includes(t.id)}
            onApply={onApply} onPreview={onPreview}
          />
        ))}
      </div>
    </div>
  );
}

/** Phone and tablet: a row of templates to swipe through, at the top of the Style sheet. */
export function TemplateRow({ data, activeId, suggestedIds, keepColours, onApply, onSeeAll }: Omit<PickerProps, "onPreview" | "onKeepColoursChange"> & { onSeeAll: () => void }) {
  useTemplateFonts();
  return (
    <div data-template-row>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Templates</h3>
        <Button variant="ghost" size="sm" className="h-11 px-3 text-sm font-semibold text-primary" onClick={onSeeAll}>See all</Button>
      </div>
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pb-2" role="list" aria-label="Templates">
        {ordered(suggestedIds).map((t) => (
          <div key={t.id} role="listitem" className="w-[150px] shrink-0 snap-start">
            <TemplateCardButton
              template={t} data={data} keepColours={keepColours} className="h-full w-full"
              active={activeId === t.id} suggested={suggestedIds.includes(t.id)} onApply={onApply}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

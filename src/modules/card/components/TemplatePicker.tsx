import { logoSettingsOf } from "@/lib/cardLogo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Lock, Sparkles, Wand2, X } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import AskForMoreRoom from "@/components/beta/AskForMoreRoom";
import {
  CARD_TEMPLATES_V2, applyTemplateSections, buildTemplateLook, isProTemplate, templateTextOf, templateSettingsFor, walletButtonsFor, isVideoTemplate,
  type WholeCardTemplate,
} from "@/lib/cardTemplates";
import { resolveThemeFromJson, getGoogleFontsUrl, type ResolvedCardTheme } from "@/lib/cardTokens";
import { PLAN_DISPLAY } from "@/modules/billing/config/planDisplay";
import CardTemplateV2 from "./CardTemplateV2";
import type { CardAction } from "./CardTemplateHero";

/** What a slide needs to draw the pro's own card in a template. */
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
  isOnDuty?: boolean;
  verified?: boolean;
  canBook?: boolean;
  slots?: string[] | null;
  hours?: string | null;
  handle?: string | null;
}

/** The mockups were drawn on a 390 x 844 phone; a slide is that, shrunk. */
const CARD_W = 390;
const CARD_H = 844;

/** Loads a template's fonts the first time one of its slides is drawn. */
function useFontLink(url: string | null) {
  useEffect(() => {
    if (!url || document.querySelector(`link[href="${url}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    document.head.appendChild(link);
  }, [url]);
}

/**
 * A small picture of the pro's own card in one template. Drawn once at full size, shrunk with CSS.
 * It is a still picture unless `moving` is set: only the carousel's middle slide moves, and only for a Motion template.
 */
export function TemplateSlide({ template, data, keepColours, width, height, moving }: { template: WholeCardTemplate; data: TemplateCardData; keepColours: boolean; width: number; height?: number; moving?: boolean }) {
  const look = useMemo(() => buildTemplateLook(template, data.themeJson, { keepColours }), [template, data.themeJson, keepColours]);
  const theme: ResolvedCardTheme = useMemo(
    () => resolveThemeFromJson(data.packTokens, data.basePalette, { ...data.themeJson, ...look }),
    [look, data.packTokens, data.basePalette, data.themeJson],
  );
  useFontLink(getGoogleFontsUrl({ fontPrimary: theme.fonts.primary, fontSecondary: theme.fonts.secondary }, { ...(theme.fonts as any), extraFont: template.extraFont }));
  const scale = width / CARD_W;
  // Preview the same non-destructive section application as the editor, without changing the card.
  const sections = applyTemplateSections(template, data.sections);
  return (
    <div
      data-template-thumb={template.id}
      aria-hidden
      className="relative overflow-hidden rounded-[18px] border border-border shadow-md"
      style={{ width, height: height ?? Math.round(CARD_H * scale), background: theme.palette.background, contain: "strict" }}
    >
      <div
        // @ts-expect-error inert is a valid attribute; older React types do not list it
        inert=""
        style={{ width: CARD_W, minHeight: CARD_H, transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none" }}
      >
        <CardTemplateV2
          still={!(moving && template.kind === "motion")}
          theme={theme}
          name={data.name || "Your Name"}
          profession={data.profession}
          company={data.themeJson.show_company !== false ? data.company : null}
          city={data.city}
          avatarUrl={data.avatarUrl}
          coverUrl={data.coverUrl}
          coverOffsetY={typeof data.themeJson.cover_offset_y === "number" ? data.themeJson.cover_offset_y : 0}
          coverFlipX={data.themeJson.cover_flip_x === true}
          isOnDuty={data.isOnDuty}
          verified={data.verified}
          actions={data.actions}
          sections={sections}
          canBook={data.canBook}
          slots={data.slots}
          hours={data.hours}
          text={templateTextOf(data.themeJson, template.id)}
          settings={templateSettingsFor(data.themeJson, template.id)}
          logoUrl={data.logoUrl}
          logo={logoSettingsOf(data.themeJson)}
          cardUrl={data.handle ? `${window.location.origin}/${data.handle}` : null}
          wallet={walletButtonsFor(navigator.userAgent)}
        />
      </div>
    </div>
  );
}

export type TemplateFilter = "all" | "free" | "pro" | "video" | "motion";
type Filter = TemplateFilter;
/** The last "show this filter" request a carousel acted on, so a picker opened later starts on All again. */
let lastShown = 0;
/** Which templates a filter chip shows. Video lists Cinematic and the video heroes; they are Pro, so the Pro chip lists them too. */
export const templateInFilter = (t: WholeCardTemplate, filter: TemplateFilter): boolean =>
  filter === "all" ? true : filter === "video" ? isVideoTemplate(t) : filter === "motion" ? t.kind === "motion" : filter === "pro" ? isProTemplate(t) && t.kind !== "motion" : !isProTemplate(t);
const TOUCHED_KEY = "guzzl:template-carousel-touched";
const wasTouched = () => { try { return localStorage.getItem(TOUCHED_KEY) === "1"; } catch { return false; } };

export interface TemplateCarouselProps {
  data: TemplateCardData;
  /** The template the card is wearing now. */
  activeId: string | null;
  suggestedIds: string[];
  keepColours: boolean;
  onKeepColoursChange: (v: boolean) => void;
  /** The pro's plan includes Pro templates. */
  hasPro: boolean;
  onApply: (id: string) => void;
  /** The slide in the middle shows on the big card, without saving. Null puts the saved look back. */
  onPreview?: (id: string | null) => void;
  templates?: WholeCardTemplate[];
  /** The tallest a slide may be. A phone sheet passes less, so the button under the carousel stays in reach; the slide then shows the top of the card. */
  maxSlideHeight?: number;
  /** The desktop Templates panel: arrows sit beside the slides, not on them, and the name and button stay in view at the bottom. */
  roomy?: boolean;
  /** Jump to a filter from outside (the "Try a Video template" hint). A new `n` shows it again. */
  show?: { filter: TemplateFilter; n: number } | null;
}

/**
 * The Templates picker: a carousel where the slide in the middle is in focus and also
 * shows on the big card. Swipe or drag, arrow buttons, Left and Right keys, and dots.
 */
export function TemplateCarousel({ data, activeId, suggestedIds, keepColours, onKeepColoursChange, hasPro, onApply, onPreview, templates = CARD_TEMPLATES_V2, maxSlideHeight = 440, roomy = false, show = null }: TemplateCarouselProps) {
  const calm = !!useReducedMotion();
  // Opened by "Try a Video template": it starts on that filter. Each request is used once.
  const asked = !!show && show.n > lastShown;
  const [filter, setFilter] = useState<Filter>(asked ? show!.filter : "all");
  const hasMotion = templates.some((t) => t.kind === "motion");
  const hasVideo = templates.some(isVideoTemplate);
  const list = useMemo(() => templates.filter((t) => templateInFilter(t, filter)), [templates, filter]);

  const [index, setIndex] = useState(() => (asked ? 0 : Math.max(0, templates.findIndex((t) => t.id === (activeId ?? suggestedIds[0])))));
  const at = Math.min(index, Math.max(0, list.length - 1));
  const current = list[at];

  // ── Size: the middle slide is a little over half the panel wide ──
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(280);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const read = () => setBoxW(el.clientWidth || 280);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Desktop panel: the slide is as tall as the window allows, so the button under it never drops out of view.
  const [winH, setWinH] = useState(() => (typeof window === "undefined" ? 900 : window.innerHeight));
  useEffect(() => {
    if (!roomy) return;
    const read = () => setWinH(window.innerHeight);
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [roomy]);
  const maxH = roomy ? Math.min(maxSlideHeight, Math.max(220, winH - 500)) : maxSlideHeight;
  const slideW = Math.round(Math.max(132, Math.min(210, boxW * (roomy ? 0.56 : 0.52))));
  const slideH = Math.min(maxH, Math.round((CARD_H * slideW) / CARD_W));
  // Desktop panel: the slides on each side stay whole inside the track, tucked behind the middle one.
  const step = Math.round(roomy ? Math.max(40, Math.min(slideW * 0.78, (boxW - slideW * 0.8) / 2)) : slideW * 0.78);

  // ── Turning by itself, until the pro touches it; then never again ──
  const [touched, setTouched] = useState(wasTouched);
  // The big card follows the middle slide only once the pro has moved the carousel themselves, this time it is open.
  // Until then it keeps showing their own card, however the carousel turns.
  const [engaged, setEngaged] = useState(false);
  const touch = useCallback(() => {
    setTouched(true);
    setEngaged(true);
    try { localStorage.setItem(TOUCHED_KEY, "1"); } catch { /* private mode: it just turns again next time */ }
  }, []);
  useEffect(() => {
    if (touched || calm || list.length < 2) return;
    const t = window.setInterval(() => setIndex((i) => (Math.min(i, list.length - 1) + 1) % list.length), 4000);
    return () => window.clearInterval(t);
  }, [touched, calm, list.length]);

  // ── The middle slide shows on the big card ──
  const previewRef = useRef(onPreview);
  previewRef.current = onPreview;
  const lastActive = useRef(activeId);
  useEffect(() => {
    // The template in the middle was just taken off the card (Undo): show the card as it is, until the pro moves on.
    const undone = !!current && lastActive.current === current.id && activeId !== current.id;
    lastActive.current = activeId;
    previewRef.current?.(engaged && current && current.id !== activeId && !undone ? current.id : null);
  }, [current, activeId, engaged]);
  useEffect(() => () => previewRef.current?.(null), []);

  const go = (to: number) => { touch(); setIndex(Math.max(0, Math.min(list.length - 1, to))); };
  const pick = (f: Filter) => { touch(); setFilter(f); setIndex(0); };
  // Asked for from outside: show that filter from its first template.
  useEffect(() => {
    if (!show || show.n <= lastShown) return;
    lastShown = show.n;
    setTouched(true); setEngaged(true); setFilter(show.filter); setIndex(0);
  }, [show]);

  // ── Drag or swipe ──
  const drag = useRef<{ x: number; id: number } | null>(null);
  const [dragX, setDragX] = useState(0);
  const moved = useRef(false);
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { x: e.clientX, id: e.pointerId };
    moved.current = false;
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 6 && !moved.current) { moved.current = true; (e.currentTarget as HTMLElement).setPointerCapture?.(drag.current.id); }
    if (moved.current) setDragX(dx);
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    const dx = dragX;
    setDragX(0);
    if (!moved.current) return;
    const jump = Math.abs(dx) > 36 ? Math.max(1, Math.round(Math.abs(dx) / step)) : 0;
    if (jump) go(at - Math.sign(dx) * jump);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); }
  };

  const locked = !!current && isProTemplate(current) && !hasPro;
  const inUse = !!current && current.id === activeId;
  const chips: Array<[Filter, string]> = [["all", "All"], ["free", "Free"], ["pro", "Pro"], ...(hasVideo ? [["video", "Video"] as [Filter, string]] : []), ...(hasMotion ? [["motion", "Motion"] as [Filter, string]] : [])];
  const arrow = (roomy ? "relative shrink-0" : "absolute top-1/2 z-20 -translate-y-1/2") + " flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-md transition-opacity hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-0";

  const prevBtn = (
    <button type="button" aria-label="Previous template" disabled={at === 0} onClick={() => go(at - 1)} onPointerDown={(e) => e.stopPropagation()} className={`${arrow}${roomy ? "" : " left-1"}`}>
      <ChevronLeft className="h-5 w-5" />
    </button>
  );
  const nextBtn = (
    <button type="button" aria-label="Next template" disabled={at >= list.length - 1} onClick={() => go(at + 1)} onPointerDown={(e) => e.stopPropagation()} className={`${arrow}${roomy ? "" : " right-1"}`}>
      <ChevronRight className="h-5 w-5" />
    </button>
  );

  return (
    <div data-template-picker className="space-y-3">
      <p className="px-1 text-[13px] leading-snug text-muted-foreground">Pick a look. You can change the words, photos and colours anytime.</p>

      <div className="flex flex-nowrap gap-1.5 px-1" role="group" aria-label="Show templates" data-template-filters>
        {chips.map(([f, label]) => (
          <button
            key={f} type="button" data-template-filter={f} aria-pressed={filter === f} onClick={() => pick(f)}
            className={`min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              filter === f ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={roomy ? "flex items-center gap-1" : "relative"}>
      {roomy && prevBtn}
      <div
        ref={boxRef}
        role="group"
        aria-roledescription="carousel"
        aria-label="Templates. Use the Left and Right arrow keys to move."
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        data-template-carousel
        className="relative min-w-0 flex-1 select-none overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ height: slideH + 16, touchAction: "pan-y" }}
      >
        {list.map((t, i) => {
          const d = i - at;
          const far = Math.abs(d);
          if (far > 3) return null;
          const x = d * step + dragX;
          return (
            <div
              key={t.id}
              data-template-slide={t.id}
              data-centre={d === 0 ? "" : undefined}
              onClick={d !== 0 ? () => { if (!moved.current) go(i); } : undefined}
              className={d !== 0 ? "cursor-pointer" : ""}
              style={{
                position: "absolute", top: 8, left: "50%", width: slideW, marginLeft: -slideW / 2,
                transform: `translateX(${x}px) scale(${d === 0 ? 1 : 0.8})`,
                opacity: far === 0 ? 1 : far === 1 ? 0.55 : far === 2 ? 0.22 : 0,
                zIndex: 10 - far,
                transition: calm || dragX ? "none" : "transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease",
                willChange: "transform, opacity",
              }}
            >
              {/* Only the slides near the middle are drawn. */}
              {far <= 2
                ? <TemplateSlide template={t} data={data} keepColours={keepColours} width={slideW} height={slideH} moving={d === 0} />
                : <div className="rounded-[18px] border border-border bg-muted" style={{ width: slideW, height: slideH }} />}
              {isVideoTemplate(t) && far <= 2 && (
                <span data-template-video className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white shadow" aria-hidden>
                  ▶ Video
                </span>
              )}
              {t.id === activeId && (
                <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow" aria-hidden>
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          );
        })}
      </div>
      {roomy ? nextBtn : <>{prevBtn}{nextBtn}</>}
      </div>

      {/* A few templates: a dot each. Many: a plain count, since that many dots are too small to tap. */}
      {list.length > 8 ? (
        <p data-template-count className="text-center text-xs font-medium tabular-nums text-muted-foreground" aria-live="polite">{at + 1} of {list.length}</p>
      ) : (
      <div className="flex justify-center" role="group" aria-label="Choose a template">
        {list.map((t, i) => (
          <button
            key={t.id} type="button" aria-label={`${t.name} template`} aria-current={i === at ? "true" : undefined} onClick={() => go(i)}
            className="flex h-11 min-w-0 flex-1 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            style={{ maxWidth: 28 }}
          >
            <span className={`block h-2 rounded-full transition-all ${i === at ? "w-4 bg-primary" : "w-2 bg-muted-foreground/40"}`} />
          </button>
        ))}
      </div>
      )}

      <div className={roomy ? "sticky bottom-0 z-30 -mx-2 space-y-3 border-t border-border/60 bg-background px-2 pb-2 pt-3" : "space-y-3"} data-template-footer>
      {current && (
        <div className="px-1 text-center" aria-live="polite">
          <p className="flex flex-wrap items-center justify-center gap-1.5 text-[15px] font-semibold text-foreground" data-template-name>
            {current.name}
            {/* The Pro and Motion labels sit here, beside the name, so they never cover the card in the slide. */}
            {isProTemplate(current) && (
              <span data-template-pro className="flex items-center gap-1 rounded-full bg-[hsl(var(--brand-orange))] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                {locked && <Lock className="h-3 w-3" aria-label="Needs Pro" />} Pro
              </span>
            )}
            {current.kind === "motion" && (
              <span data-template-motion className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
                <Wand2 className="h-3 w-3" aria-hidden /> Motion
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{current.description}</p>
          {suggestedIds.includes(current.id) && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" aria-hidden /> Suggested for your trade
            </span>
          )}
        </div>
      )}

      <Button
        type="button" size="lg" data-template-apply
        className="h-12 w-full gap-2 text-[15px] font-semibold active:scale-[0.97]"
        disabled={!current || inUse}
        onClick={() => { if (current) { touch(); onApply(current.id); } }}
      >
        {locked && <Lock className="h-4 w-4" aria-hidden />}
        {inUse ? "This is your template" : locked ? "Unlock with Pro" : "Use this template"}
      </Button>
      </div>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2">
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-foreground">Keep my colours</span>
          <span className="block text-[11px] leading-snug text-muted-foreground">Change the layout and style, not your brand colours</span>
        </span>
        <Switch checked={keepColours} onCheckedChange={onKeepColoursChange} aria-label="Keep my colours" />
      </label>
    </div>
  );
}

/** What Pro adds over Free, from the same list the Plans page shows. */
function proBullets(): string[] {
  const free = PLAN_DISPLAY.find((p) => p.key === "free");
  const pro = PLAN_DISPLAY.find((p) => p.key === "growth");
  if (!pro) return [];
  const freeBullets = new Set((free?.features ?? []).map((f) => f.bullet));
  return pro.features.filter((f) => f.value !== false && !freeBullets.has(f.bullet)).map((f) => f.bullet).slice(0, 5);
}

/** Shown when a pro on the Free plan asks to use a Pro template. Nothing is applied. */
export function UpgradeTemplateSheet({ template, data, keepColours, onClose }: { template: WholeCardTemplate | null; data: TemplateCardData; keepColours: boolean; onClose: () => void }) {
  const pro = PLAN_DISPLAY.find((p) => p.key === "growth");
  return (
    <Dialog open={!!template} onOpenChange={(open) => { if (!open) onClose(); }} modal={false}>
      <DialogContent data-template-upgrade className="max-h-[92vh] max-w-md overflow-y-auto">
        {template && (
          <>
            <DialogHeader>
              <DialogTitle>{template.name} is a Pro template</DialogTitle>
              <DialogDescription>This is your own card in {template.name}. Upgrade to {pro?.name ?? "Pro"} to use it; your card stays as it is until then.</DialogDescription>
            </DialogHeader>
            <div className="flex justify-center py-1">
              <TemplateSlide template={template} data={data} keepColours={keepColours} width={170} />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{pro?.name ?? "Pro"} includes</p>
              <ul className="mt-2 space-y-1.5">
                {["Every Pro template", ...proBullets()].map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <AskForMoreRoom size="lg" className="h-12 w-full text-[15px] font-semibold" label={`Upgrade to ${pro?.name ?? "Pro"}`} limit="Pro templates" />
              <Button type="button" variant="outline" size="lg" className="h-12 w-full" onClick={onClose}>Keep previewing</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The wording that belongs to the template the card is wearing, edited like any other field. */
export function TemplateTextFields({ template, values, startingText, onChange }: {
  template: WholeCardTemplate;
  /** What the pro has written so far. */
  values: Record<string, string>;
  /** What each field shows until the pro writes their own (taken from their card, never invented). */
  startingText: (key: string) => string;
  onChange: (key: string, value: string) => void;
}) {
  if (!template.textFields?.length) return null;
  return (
    <div data-template-text className="space-y-3">
      <p className="text-xs leading-snug text-muted-foreground">Wording that belongs to the {template.name} template. Leave a field empty to use what is shown in grey.</p>
      {template.textFields.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={`tpl-text-${f.key}`} className="text-xs font-medium">{f.label}</Label>
          <Input
            id={`tpl-text-${f.key}`} value={values[f.key] ?? ""} maxLength={f.max}
            placeholder={startingText(f.key) || f.placeholder || ""}
            onChange={(e) => onChange(f.key, e.target.value)}
            className="h-11"
          />
        </div>
      ))}
    </div>
  );
}

const COACH_KEY = "guzzl:template-coach-done";
export const coachSeen = () => { try { return localStorage.getItem(COACH_KEY) === "1"; } catch { return true; } };
const COACH_STEPS = [
  ["Tap to edit text", "Tap any part of your card to change its words, photos or buttons."],
  ["Change colours in Style", "Open Style to pick your colours and fonts."],
  ["Reorder in Sections", "Open Sections to move parts up or down, or switch them off."],
];

/** Three short tips, shown once, the first time a template is applied. Never blocks the card. */
export function TemplateCoach({ open, onDone }: { open: boolean; onDone: () => void }) {
  const [stepAt, setStepAt] = useState(0);
  useEffect(() => { if (open) setStepAt(0); }, [open]);
  if (!open) return null;
  const done = () => { try { localStorage.setItem(COACH_KEY, "1"); } catch { /* shown again next time */ } onDone(); };
  const [title, body] = COACH_STEPS[stepAt];
  const last = stepAt === COACH_STEPS.length - 1;
  return (
    <div data-template-coach role="dialog" aria-label="Tips for editing your card" className="fixed bottom-24 left-1/2 z-50 w-[min(320px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-xl lg:bottom-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Tip {stepAt + 1} of {COACH_STEPS.length}</p>
          <p className="mt-1 text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{body}</p>
        </div>
        <button type="button" onClick={done} aria-label="Close tips" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <X className="h-4 w-4" />
        </button>
      </div>
      <Button type="button" className="mt-3 h-11 w-full" onClick={last ? done : () => setStepAt(stepAt + 1)}>{last ? "Got it" : "Next"}</Button>
    </div>
  );
}

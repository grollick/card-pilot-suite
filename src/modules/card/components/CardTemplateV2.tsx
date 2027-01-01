import { useWholeWords } from "@/lib/wholeWords";
import { AA_LARGE, fillOn, inkOn, over } from "@/lib/cardInk";
import React from "react";
import {
  Phone, MessageSquare, Mail, Calendar, FileText, Download, Globe, MapPin, ImagePlus, Clock, Check,
  ChevronRight, ArrowUpRight, ArrowRight, Instagram, Facebook, Linkedin, Twitter, Youtube, BadgeCheck, type LucideIcon,
} from "lucide-react";
import { type ResolvedCardTheme, contrastRatio, isDarkHex, legibleOn, mixHex, readableOn } from "@/lib/cardTokens";
import { QRCodeSVG } from "qrcode.react";
import { CardTextProvider, cardTextOf, nameStyleOf, scaleSize, scaleTextTree } from "@/lib/cardText";
import { templateForLayout, templateStartingText, storySlidesOf, brandShapeOf, type BrandShapeId } from "@/lib/cardTemplates";
import { DEFAULT_LOGO, LOGO_SCALE, TEMPLATE_LOGO, logoSpotFor, type CardLogoSettings } from "@/lib/cardLogo";
import { LogoImg } from "./BrandLogoContext";
import GalleryLightbox from "./GalleryLightbox";
import { WatchRow, CompareSlider, StoryDeck, CoveredAsk, FitName, nameWords, type ComparePair, type StorySlide } from "./CardTemplateV2Parts";
import type { CardAction } from "./CardTemplateHero";
import { useMotionGate } from "./CardMotionCanvas";
import { drawMotionTemplate, stageMix } from "./CardTemplateV2Motion";
import { SKIN_HERO_TEMPLATES, skinFacts, skinLook, wearsTemplateColours, type BookingPick } from "@/lib/cardSkins";
import { ExampleCardContext } from "@/lib/exampleCard";
import { drawVideoTemplate, useVideoBus, VideoFrame, SoundPill } from "./CardTemplateV2Video";
import { SkinBackdrop, SkinFacts } from "../skins/CardSkin";

/**
 * The second template set. One component draws the whole top of the card for a template,
 * from the pro's own card data: name, photos, buttons, and the sections the template lays
 * out itself (its `owns` list). The public card, the editor preview and the picker's slides
 * all draw this same component from the same values, so a template looks the same in all
 * three. Everything is plain inline-styled markup; the only motion is a few CSS classes
 * (transform and opacity only) that switch off with reduced motion.
 *
 * Adding a template: one entry in CARD_TEMPLATES_V2 and one case in the switch below.
 */

export interface CardTemplateV2Props {
  theme: ResolvedCardTheme;
  name: string;
  profession?: string;
  company?: string | null;
  city?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  coverOffsetY?: number;
  coverFlipX?: boolean;
  isOnDuty?: boolean;
  /** The pro passed a verification check. Never shown otherwise. */
  verified?: boolean;
  actions: CardAction[];
  onAction?: (id: string) => void;
  sections: Array<{ id: string; enabled?: boolean; content?: any }>;
  /** Booking is switched on and the pro has set hours. */
  canBook?: boolean;
  /** The next open times ("Today, 2:30 PM"), or null when there are none to show. */
  slots?: string[] | null;
  onBook?: () => void;
  /** Opening hours in one line, or null. */
  hours?: string | null;
  /** Premium skins: the next open days and times, for the facts strip. */
  picks?: BookingPick[] | null;
  /** The pro's own wording for this template (theme_json.template_text[id]). */
  text?: Record<string, string>;
  /** The template's own settings (theme_json.template_settings[id]): Cinematic's video, Brand Studio's shape, Story's slides. */
  settings?: Record<string, any>;
  logoUrl?: string | null;
  /** The saved logo settings (size, corner, opacity, white backing, glow). */
  logo?: Partial<CardLogoSettings>;
  /** Editor only: opens the logo settings from the logo, or from "Add your logo". */
  onEditLogo?: () => void;
  /** The card's public link, for the Wallet Pass QR code. */
  cardUrl?: string | null;
  /** Live: "Am I covered?" hands the visitor's postal code or ZIP to the quote request. Absent when the card has no quote request. */
  onCovered?: (code: string) => void;
  /** Wallet Pass: which wallet buttons to show, and what they do. */
  wallet?: { apple?: boolean; google?: boolean };
  onWallet?: (platform: "apple" | "google") => void;
  /** Editor only: friendly hints where something is still to add, and click-to-edit parts. */
  editor?: boolean;
  onEditPart?: (id: string) => void;
  activePart?: string | null;
  /** Picker slides: a still picture, no animation. */
  still?: boolean;
  /** Public card: tapping a photo opens it full screen. */
  lightbox?: boolean;
}

const ICONS: Record<string, LucideIcon> = {
  call: Phone, text: MessageSquare, email: Mail, book: Calendar, quote: FileText, vcard: Download, website: Globe,
};
const SOCIAL: Record<string, LucideIcon> = {
  instagram: Instagram, facebook: Facebook, linkedin: Linkedin, twitter: Twitter, youtube: Youtube,
};
const PART_LABEL: Record<string, string> = { about: "About", services: "Services", gallery: "Gallery", booking: "Booking", social: "Social Links", projects: "Before / After Projects" };

/** Brand Studio: one of four simple shapes, as a repeating background, for a pro with no logo. */
const SHAPE_PATHS: Record<BrandShapeId, string> = {
  drop: "M28 12c6 9 11 15 11 21a11 11 0 0 1-22 0c0-6 5-12 11-21z",
  circle: "M28 15a13 13 0 1 0 0.01 0z",
  diamond: "M28 12l14 16-14 16-14-16z",
  bolt: "M31 10L17 31h9l-3 15 15-22h-9z",
};
const brandShapeImage = (shape: BrandShapeId, color: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'><path d='${SHAPE_PATHS[shape]}' fill='${color}'/></svg>`)}")`;

const stack = (name: string | undefined, kind: "sans" | "serif" | "mono" | "display" = "sans") =>
  `'${name || "Inter"}', ${kind === "serif" ? "Georgia, serif" : kind === "mono" ? "ui-monospace, monospace" : kind === "display" ? "Impact, sans-serif" : "system-ui, sans-serif"}`;
const rgba = (hex: string, a: number) => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex) ?? ["", "000000"];
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
/** White when it reads as large text on the colour, otherwise whichever of white and near-black reads best. */
const onLarge = (bg: string) => (contrastRatio("#FFFFFF", bg) >= 3 ? "#FFFFFF" : readableOn(bg));
const reset: React.CSSProperties = { marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0 };

/** The colour behind a template's top part: the pro's background, deepened only when the template is drawn for a dark stage and theirs is light. */
export function stageFor(templateBackground: string | undefined, background: string): string {
  if (!templateBackground || !isDarkHex(templateBackground) || isDarkHex(background)) return background;
  for (let t = 0.5; t < 1; t += 0.05) {
    const c = mixHex(background, "#060A14", t);
    if (contrastRatio("#FFFFFF", c) >= 13) return c;
  }
  return "#060A14";
}

/** Page-wide background a template needs behind the standard sections too (Blueprint's grid). */
export function v2PageBackground(theme: ResolvedCardTheme): React.CSSProperties | null {
  if (theme.header.layout !== "v2_blueprint") return null;
  const l = (a: number) => `rgba(255,255,255,${a})`;
  return {
    backgroundColor: theme.palette.background,
    backgroundImage: `linear-gradient(${l(0.09)} 1px, transparent 1px), linear-gradient(90deg, ${l(0.09)} 1px, transparent 1px), linear-gradient(${l(0.04)} 1px, transparent 1px), linear-gradient(90deg, ${l(0.04)} 1px, transparent 1px)`,
    backgroundSize: "60px 60px, 60px 60px, 12px 12px, 12px 12px",
  };
}

export default function CardTemplateV2(p: CardTemplateV2Props) {
  const { theme, name, city } = p;
  const { palette, fonts } = theme;
  const tpl = templateForLayout(theme.header.layout);
  const id = tpl?.id ?? "horizon";
  // Motion templates stop moving while the card is off screen or the tab is hidden.
  const gate = useMotionGate();
  // Short labels in small boxes are shrunk rather than broken in the middle of a word.
  const whole = useWholeWords();
  const motion = tpl?.kind === "motion";
  // Video templates: the player's parts (frame, sound button, progress) share one small store.
  const videoBus = useVideoBus();
  // An example card (a demo account) keeps the reference's "Example" label.
  const example = React.useContext(ExampleCardContext);
  const skinHero = SKIN_HERO_TEMPLATES.includes(id);
  const topRef = React.useCallback((el: HTMLDivElement | null) => { if (motion || skinHero) gate(el); whole(el); }, [motion, skinHero, gate, whole]);
  const owns = tpl?.owns ?? [];

  // ── Colours, all worked out from the card's four ──
  // A template drawn for a dark stage (white type, glows, snow) keeps a dark stage: when the pro picks a light
  // background, the top of the card uses that same colour deepened until white reads on it. Sections below keep it as chosen.
  const bg = stageFor(tpl?.palette?.background, palette.background), brand = palette.primary, acc = palette.accent;
  const dark = isDarkHex(bg);
  const surface = theme.section.surface ?? (dark ? mixHex(bg, "#FFFFFF", 0.07) : "#FFFFFF");
  const strong = dark ? "#FFFFFF" : mixHex("#0B1220", brand, 0.14);
  // Body and muted text sit on the stage and on its cards, so they are checked against both.
  const text = inkOn([bg, surface], { prefer: palette.secondary });
  const muted = inkOn([bg, surface], { prefer: mixHex(palette.secondary, bg, 0.22) });
  const line = mixHex(palette.secondary, bg, 0.82);
  const brandInk = legibleOn(brand, surface);
  const tint = mixHex(brand, surface, 0.9);
  const tintInk = legibleOn(mixHex(brand, "#0B1220", 0.3), tint);
  const accTint = mixHex(acc, surface, 0.9);
  const accInk = legibleOn(mixHex(acc, "#0B1220", 0.25), accTint);
  const deep = mixHex(brand, "#050B1A", 0.72);
  const F1 = stack(fonts.nameFont || fonts.primary, id === "ledger" || id === "luxe" ? "serif" : id === "magazine" ? "display" : "sans");
  const F2 = stack(fonts.secondary, id === "blueprint" ? "mono" : "sans");
  // The pro's text settings: size scales, the name's own style, and fonts for single parts.
  // A template says which of its strings are section headings and taglines as it draws them.
  const cardText = cardTextOf(fonts, true);
  cardText.headings = new Set<string>();
  cardText.taglines = new Set<string>();
  cardText.mark = true;
  const nameStyle = nameStyleOf(fonts);

  // ── The pro's own content ──
  const sec = (sid: string) => p.sections.find((s) => s.id === sid);
  const on = (sid: string) => !!sec(sid)?.enabled && owns.includes(sid);
  const aboutText = ((sec("about")?.enabled && sec("about")?.content?.text) || "").trim() as string;
  const services = (sec("services")?.enabled ? (sec("services")?.content?.items as Array<{ name?: string; description?: string; price?: string }> | undefined) ?? [] : [])
    .filter((s) => (s?.name ?? "").trim());
  const gallery = (sec("gallery")?.enabled ? (sec("gallery")?.content?.images as Array<{ url?: string; caption?: string }> | undefined) ?? [] : [])
    .filter((g) => g?.url) as Array<{ url: string; caption?: string }>;
  const socials = (sec("social")?.enabled ? (sec("social")?.content?.links as Array<{ platform?: string; url?: string }> | undefined) ?? [] : []).filter((l) => l?.url);
  const bookingOn = !!sec("booking")?.enabled && (p.editor || !!p.canBook);
  const company = p.company && p.company.trim() && p.company.trim().toLowerCase() !== name.trim().toLowerCase() ? p.company.trim() : "";
  const profession = (p.profession ?? "").trim();
  const words = name.trim().split(/\s+/);
  const dot = (...parts: Array<string | null | undefined>) => {
    const line = parts.filter(Boolean).join(" · ");
    if (profession && parts.includes(profession)) cardText.taglines!.add(line);
    return line;
  };
  if (profession) cardText.taglines.add(profession);

  /** The pro's wording for a template field, else where the field says its starting text comes from. */
  const txt = (key: string): string => {
    const out = txtOf(key);
    if (out && /Heading$/.test(key)) cardText.headings!.add(out);
    if (out && key === "tagline") cardText.taglines!.add(out);
    return out;
  };
  const txtOf = (key: string): string => {
    const own = (p.text?.[key] ?? "").trim();
    if (own) return own;
    return templateStartingText(tpl?.textFields?.find((x) => x.key === key), { about: aboutText, city, name, services: services.map((x) => x.name ?? ""), company, profession });
  };

  // ── Buttons ──
  // The main button always comes first, so "Set primary" in the editor moves it into the template's big spot.
  const main = p.actions.find((a) => a.isPrimary) ?? p.actions[0];
  const acts = main ? [main, ...p.actions.filter((a) => a !== main)] : p.actions;
  const primary = main;
  const act = (aid: string) => acts.find((a) => a.id === aid);
  // The big button is the one the pro chose as their main button (Call unless they changed it).
  const callAct = primary ?? act("call");
  const quoteAct = act("quote");
  const callLabel = (a: CardAction) => (a.id === "call" && a.label.trim().toLowerCase() === "call" ? "Call now" : a.label);
  const icon = (aid: string, size: number, color: string, strokeWidth = 2) => {
    const I = ICONS[aid];
    return I ? <I size={size} color={color} strokeWidth={strokeWidth} aria-hidden /> : null;
  };
  // With bigger button text a fixed-height button grows instead of cutting a two-line label.
  const grow = (style: React.CSSProperties): React.CSSProperties =>
    cardText.scales.button > 1 && typeof style.height === "number" && typeof style.width !== "number" ? { height: "auto", minHeight: Math.max(44, style.height) } : {};
  const btn = (a: CardAction, style: React.CSSProperties, children: React.ReactNode, label?: string) => (
    <button key={a.id} type="button" data-card-action={a.id} aria-label={label} title={label} onClick={p.onAction ? () => p.onAction!(a.id) : undefined}
      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, cursor: "pointer", border: "none", background: "transparent", padding: 0, margin: 0, color: "inherit", fontFamily: "inherit", fontSize: 15, fontWeight: 700, lineHeight: 1.15, textAlign: "center", boxSizing: "border-box", ...style, ...grow(style) }}>
      {children}
    </button>
  );
  const bookBtn = (key: string, style: React.CSSProperties, children: React.ReactNode) => (
    <button key={key} type="button" data-book-slot onClick={p.onBook}
      style={{ minHeight: 44, cursor: "pointer", border: "none", background: "transparent", padding: 0, margin: 0, color: "inherit", fontFamily: "inherit", boxSizing: "border-box", ...style }}>
      {children}
    </button>
  );

  // ── Pieces ──
  const img = (src: string, style: React.CSSProperties, alt = "") => <img src={src} alt={alt} loading="lazy" style={{ objectFit: "cover", display: "block", ...style }} />;
  const cover = (style: React.CSSProperties, fallbackSrc?: string | null) => {
    const src = p.coverUrl || fallbackSrc;
    return src
      ? img(src, { ...style, objectPosition: p.coverUrl ? `center ${p.coverOffsetY ?? 0}%` : "center", transform: p.coverUrl && p.coverFlipX ? "scaleX(-1)" : undefined })
      : <div aria-hidden style={{ ...style, background: `linear-gradient(135deg, ${dark ? mixHex(bg, "#FFFFFF", 0.12) : brand}, ${dark ? mixHex(bg, "#FFFFFF", 0.04) : deep})` }} />;
  };
  const avatar = (size: number | string, style: React.CSSProperties = {}) => {
    const box: React.CSSProperties = { width: size, height: size, borderRadius: "50%", flexShrink: 0, boxSizing: "border-box", ...style };
    return p.avatarUrl
      ? <img data-card-avatar src={p.avatarUrl} alt={name} loading="lazy" style={{ objectFit: "cover", display: "block", ...box }} />
      : <div data-card-avatar aria-hidden style={{ display: "flex", alignItems: "center", justifyContent: "center", background: dark ? mixHex(bg, "#FFFFFF", 0.14) : tint, color: dark ? "#FFFFFF" : tintInk, fontFamily: F1, fontWeight: 700, fontSize: typeof size === "number" ? Math.round(size * 0.4) : 32, ...box }}>{name.charAt(0).toUpperCase() || "?"}</div>;
  };
  // ── The company logo ──
  // Where it goes is the template's call (cardLogo.ts); its size, corner, opacity and white backing are the pro's.
  const logoCfg = { ...DEFAULT_LOGO, ...(p.logo ?? {}) };
  const logoSpot = logoSpotFor(id, logoCfg.position);
  const logoEdit = p.editor && p.onEditLogo ? p.onEditLogo : null;
  const logoOpen = logoEdit ? {
    role: "button" as const, tabIndex: 0,
    onClick: (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); logoEdit(); },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); logoEdit(); } },
  } : {};
  /** The logo at this template's base size, scaled by the pro's S to XXL. A white plate keeps it readable on dark and busy templates. */
  const logo = (base: number, o: { round?: boolean; plate?: boolean; /** Widest it may be, as a multiple of its height. */ wide?: number; style?: React.CSSProperties } = {}) => {
    if (!p.logoUrl) return null;
    const px = Math.round(base * (LOGO_SCALE[logoCfg.size] ?? 1));
    const plate = o.plate ?? logoCfg.frosted;
    const pad = plate ? Math.max(2, Math.round(px * (o.round ? 0.08 : 0.12))) : 0;
    return (
      <span data-card-logo data-logo-spot={logoSpot} {...logoOpen} {...(logoEdit ? { "aria-label": "Edit logo", className: "v2-part" } : {})}
        style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none", boxSizing: "border-box", verticalAlign: "top",
          height: px, minWidth: px, maxWidth: o.round ? px : `min(${Math.round(px * (o.wide ?? 2.4))}px, 46cqw)`, padding: pad, lineHeight: 0, overflow: "hidden",
          borderRadius: o.round ? "50%" : Math.max(5, Math.round(px * 0.2)),
          background: plate ? "rgba(255,255,255,0.94)" : "transparent",
          boxShadow: [plate ? "0 2px 10px rgba(5,11,26,0.18)" : "", logoCfg.glow ? `0 0 0 2px ${rgba(brand, 0.45)}, 0 0 18px ${rgba(brand, 0.55)}` : ""].filter(Boolean).join(", ") || undefined,
          opacity: logoCfg.opacity / 100, cursor: logoEdit ? "pointer" : undefined, ...o.style,
        }}>
        {/* The copy of the brand logo that reads here: on its white plate, or straight on the template. */}
        <LogoImg saved={p.logoUrl} background={plate ? "#ffffff" : dark ? "#0b1220" : "#ffffff"} alt={company ? `${company} logo` : "Logo"} style={{ display: "block", height: "100%", width: "auto", maxWidth: "100%", objectFit: "contain" }} />
      </span>
    );
  };
  /** Editor only, when no logo is set: a small prompt where the logo would go. */
  const logoHint = (ink: string = dark ? "#FFFFFF" : brandInk, style: React.CSSProperties = {}) => !p.logoUrl && logoEdit ? (
    <span data-logo-hint {...logoOpen} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 32, padding: "0 10px", boxSizing: "border-box", border: `1.5px dashed ${ink}`, borderRadius: 8, color: ink, fontFamily: F2, fontSize: 12, fontWeight: 600, lineHeight: 1.2, letterSpacing: 0, textTransform: "none", whiteSpace: "nowrap", cursor: "pointer", ...style }}>
      <ImagePlus size={14} aria-hidden style={{ flexShrink: 0 }} /> Add your logo
    </span>
  ) : null;
  /** A logo or hint in a template's own spot. */
  const logoOr = (base: number, o: Parameters<typeof logo>[1] = {}, ink?: string, hintStyle?: React.CSSProperties) => logo(base, o) ?? logoHint(ink, hintStyle);
  const hint = (label: string, ink: string = dark ? "#FFFFFF" : brandInk, style: React.CSSProperties = {}) => p.editor ? (
    <div data-editor-hint style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, border: `1.5px dashed ${ink}`, borderRadius: 10, color: ink, fontFamily: F2, fontSize: 13, fontWeight: 600, lineHeight: 1.3, padding: "8px 12px", textAlign: "center", textTransform: "none", letterSpacing: 0, ...style }}>
      <ImagePlus size={16} aria-hidden style={{ flexShrink: 0 }} /> {label}
    </div>
  ) : null;
  /** Editor only, and always there: a note about something the public card never shows (not a prompt to fill something in). */
  const note = (label: string, ink: string, style: React.CSSProperties = {}) => p.editor ? (
    <div data-editor-note style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 52, border: `1.5px dashed ${ink}`, borderRadius: 10, color: ink, fontFamily: F2, fontSize: 13, fontWeight: 600, lineHeight: 1.3, padding: "8px 12px", textAlign: "center", ...style }}>{label}</div>
  ) : null;
  /** A part of the template that belongs to a section: in the editor, clicking it opens that section's settings. */
  const part = (sid: string, children: React.ReactNode, style: React.CSSProperties = {}) => {
    if (!p.editor || !p.onEditPart) return <div data-card-section={sid} style={style}>{children}</div>;
    const open = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); p.onEditPart!(sid); };
    return (
      <div data-card-section={sid} style={style} role="button" tabIndex={0} aria-label={`Edit ${PART_LABEL[sid] ?? sid}`}
        className={`v2-part${p.activePart === sid ? " v2-part-on" : ""}`} onClick={open}
        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) open(e); }}>
        {children}
      </div>
    );
  };
  const photos = (o: { h: number; radius: number; gap: number; border?: string; filter?: string }) => {
    const count = gallery.length >= 6 ? 6 : Math.min(gallery.length, 3);
    if (!count) return hint("Add photos of your work and they show here");
    const tile: React.CSSProperties = { borderRadius: o.radius, border: o.border, filter: o.filter, boxSizing: "border-box" };
    return (
      <div data-v2-photos={count}>
        {p.lightbox
          ? <GalleryLightbox images={gallery} radii={`${o.radius}px`} palette={{ ...palette, background: bg }} columns={3} tileHeight={o.h} gap={o.gap} max={count} tileStyle={tile} />
          : <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: o.gap }}>
              {gallery.slice(0, count).map((g, i) => img(g.url, { width: "100%", height: o.h, ...tile }, g.caption || "")).map((el, i) => <React.Fragment key={i}>{el}</React.Fragment>)}
            </div>}
      </div>
    );
  };
  const dutyPill = (bgc: string, ink: string, dotc: string, label = "On duty") => p.isOnDuty ? (
    <span data-card-duty style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 6, background: bgc, color: ink, fontSize: 12, fontWeight: 700, lineHeight: 1, padding: "6px 10px", borderRadius: 999 }}>
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: "50%", background: dotc }} />{label}
    </span>
  ) : null;
  const slotParts = (slot: string): [string, string] => { const i = slot.lastIndexOf(", "); return i === -1 ? ["", slot] : [slot.slice(0, i), slot.slice(i + 2)]; };
  const top = (style: React.CSSProperties, children: React.ReactNode, className?: string) => (
    <div ref={topRef} className={className} data-tone={className ? "dark" : undefined} data-v2-top={id} data-v2-motion={motion ? "" : undefined} data-v2-still={p.still ? "" : undefined} style={{ position: "relative", containerType: "inline-size", background: bg, fontFamily: F2, color: strong, lineHeight: 1.3, ...style }}>
      <CardTextProvider value={cardText}>{scaleTextTree(children, cardText)}</CardTextProvider>
      {(logoSpot === "left" || logoSpot === "right") && logo(40, { wide: 2, style: { position: "absolute", top: TEMPLATE_LOGO[id]?.top ?? 14, [logoSpot]: 14, zIndex: 6 } })}
    </div>
  );
  // The colour is always set here: the app's own heading colour must not leak onto a card.
  // A word of the name never breaks in the middle: the name shrinks until its longest word fits (FitName).
  const h1 = (style: React.CSSProperties, children: React.ReactNode, label?: string) => {
    // The logo's fallback spot is its own line just above the name, so it can never sit on the name; the editor's "Add your logo" prompt goes there too.
    const lead = logoSpot === "own" ? null : logoSpot === "name" ? logoOr(30, {}, style.color as string | undefined) : logoHint(style.color as string | undefined);
    let own = style, row: React.CSSProperties | null = null;
    if (lead) {
      const m = typeof style.margin === "string" ? style.margin.trim().split(/\s+/) : null;
      const side = m ? { marginRight: m[1] ?? m[0], marginLeft: m[3] ?? m[1] ?? m[0] } : { marginRight: style.marginRight, marginLeft: style.marginLeft };
      row = { marginTop: m ? m[0] : style.marginTop, ...side, marginBottom: 12, lineHeight: 0 };
      own = { ...style, margin: undefined, marginTop: 0, ...side, marginBottom: m ? m[2] ?? m[0] : style.marginBottom };
    }
    const el = (
      <FitName label={label} watch={typeof children === "string" ? children : name} style={{ ...reset, fontFamily: F1, overflowWrap: "normal", wordBreak: "normal", hyphens: "manual", color: dark ? "#FFFFFF" : strong, ...own, ...nameStyle, fontSize: scaleSize(style.fontSize as number | string | undefined, cardText.scales.name) }}>
        {typeof children === "string" ? nameWords(children) : children}
      </FitName>
    );
    return row ? <><div data-logo-row style={row}>{lead}</div>{el}</> : el;
  };
  // A short line (a label, a stat, a title) is marked so its words stay whole; long text may still break an over-long word.
  const para = (style: React.CSSProperties, children: React.ReactNode) => <p data-fit={typeof children === "string" && children.length <= 40 ? "" : undefined} style={{ ...reset, overflowWrap: "anywhere", ...style }}>{children}</p>;
  const capsHeading = (label: string, color: string, style: React.CSSProperties = {}) => (cardText.headings!.add(label), para({ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color, ...style }, label));

  if (motion) {
    return drawMotionTemplate({
      p, id, top, h1, para, btn, avatar, hint, part, photos, icon, txt, on, callLabel, dot, rgba,
      c: { bg, brand, acc, surface, strong, text, muted, line, brandInk, tint, tintInk, accInk, deep },
      F1, F2, name, company, profession, city, aboutText, services, gallery, acts, callAct, quoteAct,
    });
  }

  if (tpl?.video && id !== "cinematic") {
    return drawVideoTemplate({
      p, id, bus: videoBus, exact: wearsTemplateColours(theme), example, top, h1, para, btn, avatar, hint, part, logoOr, txt, on, dot,
      c: { bg, brand, acc, surface, strong, text, muted, line, brandInk, tint, tintInk, accInk, deep },
      F1, F2, name, company, profession, city, aboutText, services, gallery, acts,
    });
  }

  switch (id) {
    // ─── Horizon: wave under the photo, round photo, round icon buttons, soft cards ───
    case "horizon": {
      const big = acts.length > 1 ? quoteAct : undefined;
      const row = acts.filter((a) => a !== big);
      const card: React.CSSProperties = { background: surface, borderRadius: 20, padding: 18, boxShadow: "0 2px 10px rgba(15,30,61,0.06)" };
      return top({}, <>
        <div style={{ position: "relative", height: 250, overflow: "hidden" }}>
          {cover({ width: "100%", height: "100%" })}
          <svg aria-hidden viewBox="0 0 390 70" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: -1, width: "100%", height: 70 }}>
            <path d="M0 40 C 90 70 140 10 210 22 C 290 36 330 70 390 30 L390 70 L0 70 Z" fill={bg} />
          </svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginTop: -64, position: "relative", padding: "0 24px" }}>
          {avatar(104, { border: `4px solid ${surface}`, boxShadow: "0 10px 24px rgba(15,30,61,0.18)" })}
          {h1({ marginTop: 14, fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em" }, name)}
          {dot(profession, company) && para({ marginTop: 4, fontSize: 15, color: text }, dot(profession, company))}
          {city && para({ marginTop: 6, fontSize: 13, color: muted, display: "flex", alignItems: "center", gap: 5 }, <><MapPin size={14} aria-hidden />{city}</>)}
          {row.length > 0 && (
            <div data-card-actions="v2" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "clamp(8px, 3cqw, 14px)", marginTop: 18 }}>
              {row.map((a, i) => btn(a, i === 0
                ? { width: "clamp(44px, 14cqw, 52px)", height: "auto", aspectRatio: "1 / 1", borderRadius: "50%", background: brand, boxShadow: `0 8px 18px ${rgba(brand, 0.35)}` }
                : { width: "clamp(44px, 14cqw, 52px)", height: "auto", aspectRatio: "1 / 1", borderRadius: "50%", background: surface, border: `1.5px solid ${mixHex(brand, surface, 0.75)}` },
                icon(a.id, 22, i === 0 ? readableOn(brand) : brandInk) ?? <span style={{ color: i === 0 ? readableOn(brand) : brandInk }}>{a.label.charAt(0)}</span>, a.label))}
            </div>
          )}
        </div>
        <div style={{ padding: "22px 18px 0", display: "flex", flexDirection: "column", gap: 12 }}>
          {on("about") && (aboutText || p.editor) && part("about", <>
            {capsHeading("About", brandInk)}
            {aboutText ? para({ marginTop: 8, fontSize: 14, lineHeight: 1.5, color: text }, aboutText) : hint("Add a few lines about your work", brandInk, { marginTop: 8 })}
          </>, card)}
          {on("services") && (services.length > 0 || p.editor) && part("services", <>
            {capsHeading("Services", brandInk)}
            {services.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                {services.map((s, i) => <span key={i} style={{ background: tint, color: tintInk, fontSize: 13, fontWeight: 600, padding: "7px 12px", borderRadius: 999 }}>{s.name}</span>)}
              </div>
            ) : hint("Add your services", brandInk, { marginTop: 8 })}
          </>, card)}
          {big && btn(big, { height: 52, borderRadius: 16, background: acc, color: readableOn(acc), fontSize: 16 }, big.label)}
        </div>
      </>);
    }

    // ─── Panel: slanted navy block, big round photo, every way to reach the pro as a row ───
    case "panel": {
      const big = acts.length > 1 ? quoteAct : undefined;
      const rows = acts.filter((a) => a !== big);
      const sky = mixHex(brand, "#FFFFFF", 0.6);
      return top({}, <>
        <div style={{ position: "relative", minHeight: 290, background: deep, clipPath: "polygon(0 0, 100% 0, 100% 78%, 0 100%)", padding: "22px 24px 84px", boxSizing: "border-box" }}>
          {(company || logoOr(28, {}, sky)) && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 17 }}>
              {logoOr(28, {}, sky)}
              {company && para({ minWidth: 0, fontSize: 13, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: sky }, company)}
            </div>
          )}
          <div style={{ width: "54%" }}>
            {h1({ marginTop: company || logoOr(28) ? 44 : 62, fontSize: "clamp(26px, 8.7cqw, 34px)", lineHeight: 1.05, fontWeight: 800, color: "#FFFFFF", letterSpacing: "-0.02em" }, name)}
            {profession && para({ marginTop: 10, fontSize: 15, color: mixHex(brand, "#FFFFFF", 0.78) }, profession)}
            {city && para({ marginTop: 4, fontSize: 13, color: mixHex(deep, "#FFFFFF", 0.62) }, city)}
          </div>
        </div>
        <div style={{ position: "absolute", right: 22, top: 118 }}>
          {avatar("min(138px, 35cqw)", { aspectRatio: "1 / 1", height: "auto", border: "5px solid #FFFFFF", boxShadow: "0 14px 30px rgba(15,30,61,0.3)" })}
        </div>
        <div data-card-actions="v2" style={{ padding: "6px 20px 0", display: "flex", flexDirection: "column" }}>
          {rows.map((a, i) => btn(a, { justifyContent: "flex-start", gap: 14, padding: "13px 0", borderBottom: `1px solid ${line}`, textAlign: "left", width: "100%" }, <>
            <span style={{ flex: "none", width: 40, height: 40, borderRadius: 12, background: i === 0 ? brand : tint, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {icon(a.id, 19, i === 0 ? readableOn(brand) : brandInk)}
            </span>
            <span style={{ flex: 1, fontSize: 15, fontWeight: 700, color: strong }}>{a.label}</span>
            <ChevronRight size={18} color={muted} aria-hidden />
          </>))}
        </div>
        <div style={{ padding: "20px 20px 0" }}>
          {on("services") && (services.length > 0 || p.editor) && part("services", <>
            {para({ marginBottom: 10, fontSize: 13, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: muted }, txt("servicesHeading"))}
            {services.length ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                {services.map((s, i) => (
                  <span key={i} style={{ border: `1.5px solid ${line}`, borderRadius: 14, padding: 12, fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>
                    {s.name}{s.price && <span style={{ display: "block", fontSize: 12, fontWeight: 500, color: muted, marginTop: 2 }}>{s.price}</span>}
                  </span>
                ))}
              </div>
            ) : hint("Add your services")}
          </>)}
          {big && btn(big, { marginTop: 14, height: 52, width: "100%", borderRadius: 14, background: brand, color: readableOn(brand), fontSize: 16 }, big.label)}
        </div>
      </>);
    }

    // ─── Float: tall photo, a white card floating over its lower edge, recent work under it ───
    case "float": {
      const second = acts.find((a) => a !== primary && a.id === "quote") ?? acts.find((a) => a !== primary);
      const small = acts.filter((a) => a !== primary && a !== second);
      return top({}, <>
        <div style={{ height: "min(370px, 95cqw)" }}>{cover({ width: "100%", height: "100%" })}</div>
        <div style={{ position: "relative", margin: "-86px 16px 0", background: surface, borderRadius: 26, padding: 20, boxShadow: "0 20px 40px rgba(15,30,61,0.16)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              {h1({ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em" }, name)}
              {dot(profession, company) && para({ marginTop: 3, fontSize: 14, color: text }, dot(profession, company))}
            </div>
            {dutyPill(tint, tintInk, tintInk)}
          </div>
          {primary && (
            <div data-card-actions="v2">
              <div style={{ display: "grid", gridTemplateColumns: second ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 10, marginTop: 16 }}>
                {btn(primary, { height: 48, borderRadius: 14, background: brand, color: readableOn(brand) }, <>{icon(primary.id, 17, readableOn(brand), 2.2)}{primary.label}</>)}
                {second && btn(second, { height: 48, borderRadius: 14, background: accTint, color: accInk }, second.label)}
              </div>
              {small.length > 0 && (
                <div style={{ display: "flex", justifyContent: "space-around", marginTop: 14, paddingTop: 14, borderTop: `1px solid ${line}` }}>
                  {small.map((a) => btn(a, { flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: text, minWidth: 56, minHeight: 48 }, <>{icon(a.id, 20, brandInk)}{a.label}</>))}
                </div>
              )}
            </div>
          )}
        </div>
        {on("gallery") && (gallery.length > 0 || p.editor) && (
          <div style={{ padding: "20px 16px 0" }}>
            {part("gallery", <>
              <h2 style={{ ...reset, fontFamily: F1, fontSize: 17, fontWeight: 800, marginBottom: 10, color: strong }}>{txt("galleryHeading")}</h2>
              {photos({ h: 104, radius: 16, gap: 8 })}
            </>)}
          </div>
        )}
      </>);
    }

    // ─── Backdrop: the photo fills the card, everything sits over a dark fade at the bottom ───
    case "backdrop": {
      const glass: React.CSSProperties = { background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.35)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", color: "#FFFFFF" };
      return top({ color: "#FFFFFF", overflow: "hidden" }, <>
        {cover({ position: "absolute", inset: 0, width: "100%", height: "100%" })}
        <div style={{ position: "relative", display: "flex", flexDirection: "column" }}>
          <div aria-hidden style={{ height: "min(250px, 60cqw)" }} />
          {/* Text starts below the first 72px of this fade, where it is already at least 88% dark: white reads at AA on any photo. */}
          <div data-photo-fade style={{ background: `linear-gradient(180deg, ${rgba(bg, 0)} 0px, ${rgba(bg, 0.88)} 72px, ${rgba(bg, 0.97)} 100%)`, padding: "84px 24px 30px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
            {avatar(78, { border: "3px solid rgba(255,255,255,0.9)" })}
            {h1({ marginTop: 12, fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", color: "#FFFFFF" }, name)}
            {dot(profession, city) && para({ marginTop: 4, fontSize: 15, color: text }, dot(profession, city))}
            {on("about") && (aboutText || p.editor) && part("about", aboutText
              ? para({ fontSize: 14, lineHeight: 1.45, color: mixHex(text, "#FFFFFF", 0.4), maxWidth: 300 }, aboutText)
              : hint("Add a line or two about your work"), { marginTop: 10 })}
            {acts.length > 0 && (
              <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", marginTop: 20 }}>
                {acts.map((a, i) => btn(a, i === 0
                  ? { height: 52, borderRadius: 999, background: "#FFFFFF", color: "#0F1E3D", fontSize: 16, fontWeight: 800 }
                  : { height: 52, borderRadius: 999, fontSize: 16, ...glass }, i === 0 ? callLabel(a) : a.label))}
              </div>
            )}
            {on("social") && (socials.length > 0 || p.editor) && part("social", socials.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
                {socials.map((l, i) => {
                  const I = SOCIAL[(l.platform ?? "").toLowerCase()] ?? Globe;
                  return <a key={i} data-social-link={(l.platform || "website").toLowerCase()} href={l.url} target="_blank" rel="noopener noreferrer" aria-label={l.platform || "Link"} style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF" }}><I size={22} color="#FFFFFF" /></a>;
                })}
              </div>
            ) : hint("Add social links"), { marginTop: 14 })}
          </div>
        </div>
      </>);
    }

    // ─── Ledger: big serif name, numbered rows, a price list with dotted leaders ───
    case "ledger": {
      return top({ padding: "28px 26px 0", color: strong }, <>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {avatar(48, { borderRadius: 10 })}
          {logoOr(32, {}, muted)}
          {company && <span style={{ minWidth: 0, overflowWrap: "anywhere", fontSize: 12, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", color: muted }}>{company}</span>}
        </div>
        {h1({ marginTop: 34, fontSize: "clamp(40px, 14.4cqw, 56px)", lineHeight: 0.98, fontWeight: 600, letterSpacing: "-0.03em" }, nameWords(name, <span aria-hidden style={{ color: brandInk }}>.</span>))}
        {on("about") && (aboutText || p.editor) && part("about", aboutText
          ? para({ fontSize: 16, lineHeight: 1.5, color: text }, aboutText)
          : hint("Add a line or two about your work"), { marginTop: 16 })}
        {!on("about") && profession && para({ marginTop: 16, fontSize: 16, color: text }, dot(profession, city))}
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ marginTop: 24, borderTop: `1.5px solid ${strong}` }}>
            {acts.map((a, i) => {
              const hot = a.id === "quote" || a.id === "book";
              return btn(a, { width: "100%", justifyContent: "flex-start", gap: 14, padding: "15px 0", borderBottom: `1px solid ${line}`, textAlign: "left" }, <>
                <span style={{ fontSize: 12, fontWeight: 600, color: muted, width: 20 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ flex: 1, fontSize: 16, fontWeight: 600, color: hot ? brandInk : strong }}>{a.label}</span>
                <ArrowUpRight size={16} color={hot ? brandInk : strong} aria-hidden />
              </>);
            })}
          </div>
        )}
        {on("services") && (services.length > 0 || p.editor) && part("services", <>
          {para({ marginBottom: 8, fontFamily: F1, fontSize: 22, fontWeight: 500 }, txt("servicesHeading"))}
          {services.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 15 }}>
              {services.map((s, i) => (
                <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <span style={{ overflowWrap: "anywhere" }}>{s.name}</span>
                  <span aria-hidden style={{ flex: 1, minWidth: 12, borderBottom: `1.5px dotted ${mixHex(palette.secondary, bg, 0.7)}` }} />
                  {s.price && <span style={{ color: muted, flex: "none" }}>{s.price}</span>}
                </div>
              ))}
            </div>
          ) : hint("Add your services and prices")}
        </>, { marginTop: 28 })}
        {(p.hours || city || p.editor) && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16, marginTop: 28, paddingTop: 18, borderTop: `1px solid ${line}` }}>
            {(p.hours || p.editor) && <div>{capsHeading("Hours", muted, { fontWeight: 600, letterSpacing: "0.14em" })}{p.hours ? para({ marginTop: 6, fontSize: 14, lineHeight: 1.45 }, p.hours) : hint("Set your hours", brandInk, { marginTop: 6 })}</div>}
            {city && <div>{capsHeading("Area", muted, { fontWeight: 600, letterSpacing: "0.14em" })}{para({ marginTop: 6, fontSize: 14, lineHeight: 1.45 }, city)}</div>}
          </div>
        )}
      </>);
    }

    // ─── Storefront: business name first, next open times, services with a button each ───
    case "storefront": {
      const wide = act("book") ?? primary;
      const others = acts.filter((a) => a !== wide);
      const slots = (p.slots ?? []).slice(0, 3);
      const perService = p.canBook ? "book" : quoteAct ? "quote" : null;
      return top({}, <>
        <div style={{ height: 150 }}>{cover({ width: "100%", height: "100%", borderRadius: "0 0 28px 28px" })}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "0 20px", marginTop: -30, position: "relative" }}>
          {avatar(76, { borderRadius: 22, border: `4px solid ${bg}` })}
          <div style={{ paddingTop: 26, minWidth: 0 }}>
            {h1({ fontSize: 22, fontWeight: 800, letterSpacing: "-0.01em" }, company || name)}
            {dot(company ? name : "", profession) && para({ marginTop: 2, fontSize: 14, color: muted }, dot(company ? name : "", profession))}
          </div>
        </div>
        {bookingOn && owns.includes("booking") && (slots.length > 0 || p.editor) && (
          <div style={{ padding: "18px 20px 0" }}>
            {part("booking", <>
              {para({ fontSize: 14, fontWeight: 700 }, txt("slotsHeading"))}
              {slots.length ? (
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  {slots.map((slot, i) => {
                    const [day, time] = slotParts(slot);
                    return bookBtn(slot, i === 0
                      ? { flex: 1, minWidth: 0, textAlign: "center", padding: "10px 2px", borderRadius: 14, background: brand, color: readableOn(brand) }
                      : { flex: 1, minWidth: 0, textAlign: "center", padding: "10px 2px", borderRadius: 14, background: surface, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, color: strong }, <>
                      <span style={{ display: "block", fontSize: 11, color: i === 0 ? "inherit" : muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{day}</span>
                      <span style={{ display: "block", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>{time}</span>
                    </>);
                  })}
                  {bookBtn("more", { flex: 1, minWidth: 0, borderRadius: 14, background: surface, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, color: brandInk, fontSize: 14, fontWeight: 700 }, "More")}
                </div>
              ) : hint("Set your hours and your open times show here", brandInk, { marginTop: 10 })}
            </>)}
          </div>
        )}
        {on("services") && (services.length > 0 || p.editor) && (
          <div style={{ padding: "22px 20px 0" }}>
            {part("services", <>
              {para({ marginBottom: 10, fontSize: 14, fontWeight: 700 }, txt("servicesHeading"))}
              {services.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {services.map((s, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, background: surface, borderRadius: 18, padding: 14, boxShadow: "0 1px 4px rgba(15,30,61,0.06)" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {para({ fontSize: 16, fontWeight: 700 }, s.name)}
                        {dot(s.description, s.price) && para({ marginTop: 2, fontSize: 13, color: muted }, dot(s.description, s.price))}
                      </div>
                      {perService === "book" && bookBtn(`b${i}`, { padding: "0 16px", borderRadius: 999, background: tint, color: tintInk, fontSize: 14, fontWeight: 700 }, "Book")}
                      {perService === "quote" && btn({ ...quoteAct!, id: "quote" }, { padding: "0 16px", borderRadius: 999, background: accTint, color: accInk, fontSize: 14 }, "Quote")}
                    </div>
                  ))}
                </div>
              ) : hint("Add your services and prices")}
            </>)}
          </div>
        )}
        {(p.hours || city) && (
          <div style={{ display: "grid", gridTemplateColumns: p.hours && city ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 10, padding: "14px 20px 0" }}>
            {p.hours && <div style={{ background: surface, borderRadius: 16, padding: "12px 14px" }}>{para({ fontSize: 12, color: muted }, "Hours")}{para({ marginTop: 2, fontSize: 14, fontWeight: 700 }, p.hours)}</div>}
            {city && <div style={{ background: surface, borderRadius: 16, padding: "12px 14px" }}>{para({ fontSize: 12, color: muted }, "Serves")}{para({ marginTop: 2, fontSize: 14, fontWeight: 700 }, city)}</div>}
          </div>
        )}
        {wide && (
          <div data-card-actions="v2" style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "18px 20px 0" }}>
            {others.map((a) => btn(a, { flex: "none", width: 52, height: 52, borderRadius: 16, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, background: surface }, icon(a.id, 21, brandInk) ?? <span style={{ color: brandInk }}>{a.label.charAt(0)}</span>, a.label))}
            {btn(wide, { flex: "1 1 140px", height: 52, borderRadius: 16, background: brand, color: readableOn(brand), fontSize: 17 }, wide.label)}
          </div>
        )}
      </>);
    }

    // ─── Work Truck: hazard stripe, big condensed name, one huge Call button ───
    case "work_truck": {
      const rest = acts.filter((a) => a !== callAct);
      const cond = (size: number | string, extra: React.CSSProperties = {}): React.CSSProperties => ({ fontFamily: F1, fontSize: size, fontWeight: 700, textTransform: "uppercase", ...extra });
      const tagline = txt("tagline");
      return top({ color: "#FFFFFF" }, <>
        <div aria-hidden style={{ height: 14, background: `repeating-linear-gradient(-45deg, ${acc} 0 14px, ${bg} 14px 28px)` }} />
        <div style={{ padding: "20px 22px 0" }}>
          {p.isOnDuty && (
            <span data-card-duty style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 600, color: legibleOn(brand, bg), marginBottom: 18 }}>
              <span aria-hidden style={{ width: 9, height: 9, borderRadius: "50%", background: brand, boxShadow: `0 0 0 4px ${rgba(brand, 0.25)}` }} />On duty now
            </span>
          )}
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}>
            {avatar("min(112px, 30cqw)", { height: "auto", aspectRatio: "112 / 132", borderRadius: 6, border: `3px solid ${acc}` })}
            <div style={{ paddingBottom: 2, minWidth: 0 }}>
              {h1(cond("clamp(30px, 11.8cqw, 46px)", { lineHeight: 0.9, fontWeight: 800, letterSpacing: "0.01em" }), company || name)}
              {(company || profession) && para({ marginTop: 8, fontSize: 15, color: text }, company ? [name, profession].filter(Boolean).join(", ") : profession)}
            </div>
          </div>
          {tagline
            ? para({ marginTop: 18, ...cond(17, { letterSpacing: "0.12em", color: muted }) }, tagline)
            : hint("Add a line under your name in the template wording", "#FFFFFF", { marginTop: 18 })}
          {callAct && (
            <div data-card-actions="v2">
              {btn(callAct, { marginTop: 18, width: "100%", minHeight: 76, borderRadius: 10, background: acc, color: onLarge(acc), ...cond(30, { fontWeight: 800, letterSpacing: "0.03em", lineHeight: 1 }) }, callLabel(callAct))}
              {rest.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: rest.length > 1 ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 10, marginTop: 10 }}>
                  {rest.map((a, i) => btn(a, { height: 52, borderRadius: 10, border: `2px solid ${i === 0 ? "#FFFFFF" : mixHex(bg, "#FFFFFF", 0.3)}`, color: i === 0 ? "#FFFFFF" : text, ...cond(20) }, a.label))}
                </div>
              )}
            </div>
          )}
          {on("services") && (services.length > 0 || p.editor) && part("services", <>
            {para({ marginBottom: 10, ...cond(20, { letterSpacing: "0.06em" }) }, txt("servicesHeading"))}
            {services.length ? (
              <div style={{ display: "flex", flexDirection: "column", borderBottom: `1px solid ${mixHex(bg, "#FFFFFF", 0.12)}` }}>
                {services.map((s, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0", borderTop: `1px solid ${mixHex(bg, "#FFFFFF", 0.12)}` }}>
                    <Check size={18} color={brand} strokeWidth={2.4} aria-hidden style={{ flexShrink: 0 }} />
                    <span style={{ flex: 1, fontSize: 16, fontWeight: 500, overflowWrap: "anywhere" }}>{s.name}</span>
                    {s.price && <span style={{ fontSize: 14, color: text, flex: "none" }}>{s.price}</span>}
                  </div>
                ))}
              </div>
            ) : hint("Add your services", "#FFFFFF")}
          </>, { marginTop: 26 })}
          {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", <>
            {para({ marginBottom: 10, ...cond(20, { letterSpacing: "0.06em" }) }, txt("galleryHeading"))}
            {photos({ h: 92, radius: 6, gap: 6 })}
          </>, { marginTop: 22 })}
        </div>
      </>);
    }

    // ─── Portfolio: three photos of the work up top, name and buttons under them ───
    case "portfolio": {
      const shots = [p.coverUrl, ...gallery.map((g) => g.url)].filter(Boolean).slice(0, 3) as string[];
      const wide = quoteAct ?? primary;
      const side = acts.filter((a) => a !== wide).slice(0, 2);
      const extra = acts.filter((a) => a !== wide && !side.includes(a));
      const rowH = "min(150px, 38cqw)";
      return top({}, <>
        <div style={{ position: "relative", padding: 4 }}>
          {shots.length === 3 ? (
            <div data-mosaic style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridTemplateRows: `${rowH} ${rowH}`, gap: 4 }}>
              {img(shots[0], { gridRow: "span 2", width: "100%", height: "100%", borderRadius: "18px 4px 4px 18px" })}
              {img(shots[1], { width: "100%", height: "100%", borderRadius: "4px 18px 4px 4px" })}
              {img(shots[2], { width: "100%", height: "100%", borderRadius: "4px 4px 18px 4px" })}
            </div>
          ) : (
            <div style={{ position: "relative", height: "min(304px, 78cqw)" }}>
              {cover({ width: "100%", height: "100%", borderRadius: 18 }, shots[0])}
              {p.editor && <div style={{ position: "absolute", left: 12, right: 12, bottom: 12 }}>{hint("Add a cover photo and two gallery photos to fill this space", "#0B1220", { background: "#FFFFFF" })}</div>}
            </div>
          )}
          {gallery.length > 0 && <span style={{ position: "absolute", bottom: 14, right: 14, background: "rgba(15,30,61,0.82)", color: "#FFFFFF", fontSize: 12, fontWeight: 600, padding: "6px 10px", borderRadius: 999 }}>{gallery.length} {gallery.length === 1 ? "photo" : "photos"}</span>}
        </div>
        <div style={{ padding: "18px 20px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {avatar(52)}
            <div style={{ minWidth: 0 }}>
              {h1({ fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }, name)}
              {dot(profession, company) && para({ marginTop: 1, fontSize: 14, color: muted }, dot(profession, company))}
            </div>
          </div>
          {wide && (
            <div data-card-actions="v2" style={{ display: "grid", gridTemplateColumns: `1fr ${side.map(() => "52px").join(" ")}`.trim(), gap: 8, marginTop: 16 }}>
              {btn(wide, { height: 50, borderRadius: 14, background: deep, color: "#FFFFFF", fontWeight: 600 }, wide.label)}
              {side.map((a) => btn(a, { height: 50, borderRadius: 14, border: `1.5px solid ${line}` }, icon(a.id, 20, strong) ?? <span>{a.label.charAt(0)}</span>, a.label))}
              {extra.length > 0 && (
                <div style={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {extra.map((a) => btn(a, { flex: "1 1 auto", padding: "0 14px", borderRadius: 14, border: `1.5px solid ${line}`, fontSize: 14, fontWeight: 600, color: strong }, <>{icon(a.id, 16, strong)}{a.label}</>))}
                </div>
              )}
            </div>
          )}
        </div>
      </>);
    }

    // ─── Luxe: arched portrait, letter-spaced serif, thin gold lines ───
    case "luxe": {
      // Luxe gold, as in the owner's reference: the styles are the reference's own (cardSkins.css).
      const look = skinLook(theme)!;
      const initials = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
      const portrait = p.coverUrl || p.avatarUrl;
      const tagline = txt("tagline") || String(sec("hero")?.content?.tagline ?? "").trim();
      if (tagline) cardText.taglines!.add(tagline);
      const seal = [company || name, city].filter(Boolean).join(" · ").toUpperCase();
      const sealText = `${seal.length < 14 ? `${seal} · ${seal}` : seal} · `;
      const status = bookingOn && (p.canBook || p.editor) ? "Taking bookings" : p.isOnDuty ? "On duty" : "";
      const lead = acts.slice(0, 2);
      const quick = [...acts.slice(2).map((a) => ({ id: a.id, label: a.label })), ...(acts.some((a) => a.id === "vcard") ? [] : [{ id: "vcard", label: "Save" }]), { id: "share", label: "Share" }];
      const kicker = [company, city].filter(Boolean).join(" \u00a0·\u00a0 ") || profession;
      return top({ background: look.bg, color: undefined, fontFamily: undefined, lineHeight: "normal", ...(look.vars as React.CSSProperties) }, <>
        <div className="sk-grain" aria-hidden />
        <div className="lx-cover" data-card-cover>
          {portrait
            ? <img className="lx-cover-img" src={portrait} alt={name} style={{ objectPosition: p.coverUrl ? `center ${p.coverOffsetY ?? 0}%` : "center", transform: p.coverUrl && p.coverFlipX ? "scaleX(-1)" : undefined }} />
            : <div className="lx-cover-none" aria-hidden />}
          <div className="lx-shade" aria-hidden />
          <div className="lx-frame" aria-hidden />
          <div className="lx-top">
            <div className="lx-seal" aria-hidden>
              <svg viewBox="0 0 64 64" width="64" height="64"><defs><path id="lx-seal-c" d="M32,32 m-25,0 a25,25 0 1,1 50,0 a25,25 0 1,1 -50,0" /></defs><text fontSize="6.4" fill="#e7d6b4" fontFamily="Inter" textLength="154" lengthAdjust="spacing"><textPath href="#lx-seal-c" textLength="154" lengthAdjust="spacing">{sealText}</textPath></text></svg>
              <span className="sk-serif">{initials}</span>
            </div>
          </div>
          {!portrait && hint("Add a cover photo", "#e7d6b4", { position: "absolute", left: 40, right: 40, top: 130 })}
          <div className="lx-title">
            {status && <span className="lx-status sk-rise" data-card-duty={p.isOnDuty ? "" : undefined}><i className="sk-pulse" aria-hidden />{status}</span>}
            {h1({ margin: "14px 0 0", fontSize: 58, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", lineHeight: 0.92, color: "transparent" },
              words.length > 1 ? <>{nameWords(words[0])}{" "}<br />{nameWords(words.slice(1).join(" "))}</> : name)}
          </div>
        </div>
        <div className="lx-intro">
          {kicker && <p className="sk-kick sk-rise sk-d2" data-fit="">{kicker}</p>}
          <div className="sk-rule" style={{ marginTop: 18 }} aria-hidden><i /><b /><i /></div>
          {tagline && <p className="lx-tagline sk-serif sk-rise sk-d3" data-card-tagline>{tagline}</p>}
        </div>
        {lead.length > 0 && (
          <div className="lx-cta" data-card-actions="v2" data-n={lead.length}>
            {lead.map((a, i) => (
              <button key={a.id} type="button" data-card-action={a.id} className={i === 0 ? "lx-btn lx-btn-main sk-shine sk-foilbg" : "lx-btn lx-btn-line"} onClick={p.onAction ? () => p.onAction!(a.id) : undefined}>{a.label}</button>
            ))}
          </div>
        )}
        <div className="sk-quick" data-skin-section="quick" style={{ ["--sk-n" as any]: Math.min(quick.length, 4) }}>
          {quick.map((q) => <button key={q.id} type="button" className="sk-quick-i" data-card-action={q.id} onClick={p.onAction ? () => p.onAction!(q.id) : undefined}>{q.label}</button>)}
        </div>
      </>, "sk sk-luxe sk-hero");
    }

    // ─── Aurora: Glass glow, as in the owner's reference (cardSkins.css) ───
    case "aurora": {
      const look = skinLook(theme)!;
      const facts = skinFacts({ city, hours: p.hours, picks: bookingOn ? p.picks : null, serviceCount: services.length, prefer: "opening" });
      const lead = acts[0];
      const extra = [...(acts.some((a) => a.id === "vcard") ? [] : [{ id: "vcard", label: "Save" }]), { id: "share", label: "Share" }];
      const tiles = [...acts.slice(1).map((a) => ({ id: a.id, label: a.label })), ...extra].slice(0, Math.max(4, acts.length - 1));
      const sub = dot(company || profession, city);
      return top({ background: look.bg, color: undefined, fontFamily: undefined, lineHeight: "normal", ...(look.vars as React.CSSProperties) }, <>
        <SkinBackdrop look={look} part="hero" />
        <div className="au-hero sk-card sk-rise sk-hero-in">
          <div className="au-av">
            <div className="au-ringglow" aria-hidden /><div className="au-ring" aria-hidden />
            {avatar(118, { position: "relative" })}
            {p.isOnDuty && <span className="au-live" aria-hidden />}
          </div>
          {p.verified && (
            <span className="au-duty" style={{ marginTop: 16 }}><BadgeCheck size={13} aria-hidden />Verified pro</span>
          )}
          {h1({ margin: "18px 0 0", fontSize: 40, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1, color: "transparent" }, name)}
          {sub && <p className="au-sub" data-card-tagline>{sub}</p>}
          {p.isOnDuty && <span className="au-duty" data-card-duty><i aria-hidden />On duty now</span>}
          {facts.length > 0 && <div data-skin-section="facts"><SkinFacts facts={facts} /></div>}
          {lead && (
            <div className="sk-beam" data-card-actions="v2">
              <button type="button" className="au-main" data-card-action={lead.id} onClick={p.onAction ? () => p.onAction!(lead.id) : undefined}>{lead.label} <span aria-hidden style={{ opacity: 0.8 }}>→</span></button>
            </div>
          )}
          <div className="sk-quick" data-skin-section="quick" style={{ ["--sk-n" as any]: Math.min(tiles.length, 4) }}>
            {tiles.map((q) => <button key={q.id} type="button" className="sk-quick-i" data-card-action={q.id} onClick={p.onAction ? () => p.onAction!(q.id) : undefined}>{q.label}</button>)}
          </div>
        </div>
      </>, "sk sk-glass sk-hero");
    }

    // ─── Magazine: the pro on the cover, a huge masthead, cover lines, a round sticker ───
    case "magazine": {
      const masthead = txt("masthead").toUpperCase();
      const lines = [txt("coverLine"), txt("line2"), txt("line3")];
      const sticker = callAct;
      const rest = acts.filter((a) => a !== sticker);
      const big: React.CSSProperties = { fontFamily: F1, fontWeight: 400, textTransform: "uppercase" };
      return top({ color: "#FFFFFF", overflow: "hidden" }, <>
        <div style={{ position: "relative", minHeight: "min(700px, 180cqw)", display: "flex", flexDirection: "column" }}>
          {cover({ position: "absolute", inset: 0, width: "100%", height: "100%" })}
          {/* Darker at the top for the title and down the left for the cover lines, so white reads on any photo. */}
          <div aria-hidden data-photo-fade style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${rgba(bg, 0.72)} 0%, ${rgba(bg, 0.6)} 22%, ${rgba(bg, 0)} 36%), linear-gradient(90deg, ${rgba(bg, 0.74)} 0%, ${rgba(bg, 0.66)} 46%, ${rgba(bg, 0)} 72%)` }} />
          <div style={{ position: "relative", padding: "14px 18px 0" }}>
            {txt("strip") && para({ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }, txt("strip"))}
            {masthead && para({ ...big, marginTop: 8, fontSize: `min(112px, ${Math.round(170 / Math.max(masthead.length, 4))}cqw)`, lineHeight: 1, textAlign: "center", textShadow: "0 4px 24px rgba(0,0,0,0.25)" }, masthead)}
            {profession && para({ marginTop: 6, textAlign: "center", fontSize: 12, fontWeight: 800, letterSpacing: "0.5em", textTransform: "uppercase" }, profession)}
          </div>
          <div style={{ position: "relative", flex: 1, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, padding: "40px 18px 0" }}>
            <div style={{ width: "46%", alignSelf: "flex-start", display: "flex", flexDirection: "column", gap: 16, textShadow: "0 2px 10px rgba(0,0,0,0.55)" }}>
              {lines[0] ? para({ ...big, fontSize: 30, lineHeight: 0.95, color: mixHex(acc, "#FFFFFF", 0.6) }, lines[0]) : hint("Add your main cover line in the template wording", "#FFFFFF")}
              {lines[1] && para({ fontSize: 14, fontWeight: 800, lineHeight: 1.2 }, lines[1])}
              {lines[2] && para({ fontSize: 14, fontWeight: 800, lineHeight: 1.2 }, lines[2])}
            </div>
            {sticker && (
              <div data-card-actions="v2">
                {btn(sticker, { width: 104, height: 104, borderRadius: "50%", background: acc, color: onLarge(acc), transform: "rotate(10deg)", boxShadow: "0 10px 24px rgba(0,0,0,0.35)", ...big, fontSize: sticker.label.length > 6 ? 18 : 26, lineHeight: 1, padding: 8 }, sticker.label)}
              </div>
            )}
          </div>
          {/* The name block has its own fade: text starts where it is at least 90% dark. */}
          <div style={{ position: "relative", marginTop: 24, padding: "56px 18px 0", background: `linear-gradient(180deg, ${rgba(bg, 0)} 0px, ${rgba(bg, 0.9)} 48px, ${bg} 100%)` }}>
            {para({ fontSize: 12, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: mixHex("#1D4ED8", "#FFFFFF", 0.6) }, txt("storyLabel"))}
            {h1({ ...big, marginTop: 4, fontSize: 34, lineHeight: 1, color: "#FFFFFF" }, name)}
            {company && para({ marginTop: 4, fontSize: 14, color: text }, company)}
            {rest.length > 0 && (
              <div data-card-actions="v2" style={{ display: "grid", gridTemplateColumns: rest.length > 1 ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 10, marginTop: 16 }}>
                {rest.map((a, i) => btn(a, { height: 52, fontFamily: F2, fontSize: 15, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", ...(i === 0 ? { background: "#FFFFFF", color: bg } : { border: "2px solid #FFFFFF", color: "#FFFFFF" }) }, a.label))}
              </div>
            )}
          </div>
        </div>
      </>);
    }

    // ─── Bento: everything in rounded tiles ───
    case "bento": {
      const callTile = callAct;
      const quoteTile = acts.find((a) => a !== callTile && a.id === "quote") ?? acts.find((a) => a !== callTile);
      const more = acts.filter((a) => a !== callTile && a !== quoteTile);
      const tile: React.CSSProperties = { borderRadius: 24, background: surface, padding: "14px 16px", boxSizing: "border-box", minWidth: 0, overflow: "hidden" };
      const today = (p.slots ?? []).filter((s) => s.startsWith("Today")).slice(0, 2).map((s) => slotParts(s)[1]);
      const next = p.slots?.[0];
      const shown = services.slice(0, 6);
      return top({ padding: "14px 14px 0" }, <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridAutoRows: 84, gridAutoFlow: "dense", gap: 10 }}>
          <div style={{ ...tile, gridColumn: "span 2", display: "flex", alignItems: "center", gap: 12 }}>
            {avatar(56, { borderRadius: 18 })}
            <div style={{ flex: 1, minWidth: 0 }}>
              {h1({ fontSize: 21, fontWeight: 800, letterSpacing: "-0.02em" }, name)}
              {dot(profession, company) && para({ marginTop: 2, fontSize: 13, color: muted }, dot(profession, company))}
            </div>
          </div>
          <div style={{ gridRow: "span 3", borderRadius: 24, overflow: "hidden", position: "relative" }}>
            {cover({ width: "100%", height: "100%" }, p.avatarUrl)}
            {/* The logo has the top of the photo tile to itself; the On duty label keeps the bottom. */}
            <span style={{ position: "absolute", left: 10, top: 10, right: 10, lineHeight: 0 }}>{logoOr(30, { wide: 2 }, "#FFFFFF", { background: "rgba(5,11,26,0.55)" })}</span>
            <span style={{ position: "absolute", left: 10, bottom: 10 }}>{dutyPill("rgba(255,255,255,0.92)", "#0F1E3D", "#1D4ED8")}</span>
          </div>
          {callTile && btn(callTile, { gridRow: "span 2", borderRadius: 24, padding: 16, background: brand, color: readableOn(brand), flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between", textAlign: "left" }, <>
            {icon(callTile.id, 28, readableOn(brand)) ?? <span />}
            <span style={{ fontSize: 22, fontWeight: 800 }}>{callTile.label}</span>
          </>)}
          {quoteTile && btn(quoteTile, { borderRadius: 24, padding: "14px 16px", background: accTint, color: accInk, justifyContent: "space-between", fontSize: 17, fontWeight: 800, textAlign: "left" }, <>{quoteTile.label}<ArrowUpRight size={20} color={accInk} strokeWidth={2.4} aria-hidden /></>)}
          {city && (
            <div style={{ ...tile, position: "relative" }}>
              <svg aria-hidden viewBox="0 0 180 84" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}><path d="M0 30 L180 48 M30 0 L70 84 M120 0 L140 84" stroke={mixHex(bg, surface, 0.35)} strokeWidth="5" fill="none" /></svg>
              <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700 }}><MapPin size={14} aria-hidden color={brandInk} />{city}</span>
            </div>
          )}
          {bookingOn && (today.length > 0 || next) && bookBtn("open", { ...tile, background: deep, color: "#FFFFFF", textAlign: "left" }, <>
            <span style={{ display: "block", fontSize: 12, color: mixHex(deep, "#FFFFFF", 0.62) }}>{today.length ? "Open today" : "Next open time"}</span>
            <span style={{ display: "block", marginTop: 3, fontSize: today.length ? 18 : 14, fontWeight: 800 }}>{today.length ? today.join(" · ") : next}</span>
          </>)}
        </div>
        {on("services") && (shown.length > 0 || p.editor) && part("services", <>
          {para({ fontSize: 13, fontWeight: 700, color: muted }, txt("servicesHeading"))}
          {shown.length ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginTop: 10 }}>
              {shown.map((s, i) => (
                <span key={i} style={{ background: mixHex(bg, surface, 0.35), borderRadius: 14, padding: 12, fontSize: 15, fontWeight: 700, minHeight: 58, boxSizing: "border-box", overflow: "hidden", overflowWrap: "anywhere" }}>
                  {s.name}{s.price && <span style={{ display: "block", fontSize: 12, fontWeight: 500, color: muted, marginTop: 2 }}>{s.price}</span>}
                </span>
              ))}
            </div>
          ) : hint("Add your services", brandInk, { marginTop: 10 })}
        </>, { ...tile, padding: 16, marginTop: 10 })}
        {(gallery[0] || more.length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridAutoRows: 84, gap: 10, marginTop: 10 }}>
          {gallery[0] && <div style={{ borderRadius: 24, overflow: "hidden" }}>{img(gallery[0].url, { width: "100%", height: "100%" }, gallery[0].caption || "")}</div>}
          {more.map((a) => btn(a, { ...tile, flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between", textAlign: "left", color: strong }, <>{icon(a.id, 22, brandInk) ?? <span />}<span style={{ fontSize: 15, fontWeight: 700 }}>{a.label}</span></>))}
        </div>
        )}
      </>);
    }

    // ─── Blueprint: a drawing sheet, with a title block at the bottom ───
    case "blueprint": {
      // Small type over a ruled grid: a little more than the AA minimum, since the lines lighten what is behind it.
      const sky = legibleOn(acc, bg, 8);
      const white = (a: number) => `rgba(255,255,255,${a})`;
      const cells = [
        ["Drawn by", name],
        txt("license") ? ["License no.", txt("license")] : null,
        city ? ["Area", city] : null,
        p.hours ? ["Hours", p.hours] : null,
      ].filter(Boolean) as string[][];
      const cell = (label: string, value: React.ReactNode, i: number, n: number): React.ReactNode => (
        <div key={label} style={{ padding: "7px 8px", borderRight: i % 2 === 0 && i < n - 1 ? `1px solid ${white(0.5)}` : undefined, borderTop: i > 1 ? `1px solid ${white(0.5)}` : undefined, gridColumn: i === n - 1 && n % 2 === 1 ? "span 2" : undefined, overflowWrap: "anywhere" }}>
          <span style={{ color: sky }}>{label}</span><br />{value}
        </div>
      );
      const showLicenseHint = p.editor && !txt("license");
      const n = cells.length + (showLicenseHint ? 1 : 0);
      return top({ ...(v2PageBackground(theme) ?? {}), backgroundColor: bg, color: "#FFFFFF", padding: "18px 18px 0" }, <>
        <div style={{ border: `1.5px solid ${white(0.8)}`, padding: 14 }}>
          {para({ fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", color: sky }, txt("sheet"))}
          {h1({ marginTop: 18, fontSize: "clamp(34px, 13.3cqw, 52px)", lineHeight: 0.92, fontWeight: 700, letterSpacing: "0.01em", textTransform: "uppercase", color: "#FFFFFF" }, company || name)}
          {para({ marginTop: 8, fontSize: 12, textTransform: "uppercase", color: text }, [company ? name : "", profession].filter(Boolean).join(" — ") || name)}
          <div style={{ marginTop: 18, display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ width: "42%", flex: "none" }}>
              <div style={{ padding: 5, border: "1.5px solid #FFFFFF" }}>
                {avatar("100%", { height: "auto", aspectRatio: "130 / 150", borderRadius: 0, filter: "grayscale(0.2) contrast(1.05)" })}
              </div>
              {para({ marginTop: 6, paddingTop: 6, borderTop: `1px solid ${sky}`, textAlign: "center", fontSize: 9, color: sky }, "FIG. 1")}
            </div>
            <div style={{ flex: 1, minWidth: 0, fontSize: 11, lineHeight: 1.7, color: text, textTransform: "uppercase" }}>
              {on("services") && (services.length > 0 || p.editor) && part("services", <>
                {para({ color: sky }, txt("scopeHeading"))}
                {services.length
                  ? services.slice(0, 8).map((s, i) => <p key={i} style={{ ...reset, marginTop: i === 0 ? 4 : 0, overflowWrap: "anywhere" }}>{String(i + 1).padStart(2, "0")} · {s.name}</p>)
                  : hint("Add your services", "#FFFFFF", { marginTop: 4 })}
              </>)}
              {txt("note") && <>{para({ marginTop: 8, color: sky }, "Note")}{para({ marginTop: 4 }, txt("note"))}</>}
            </div>
          </div>
          {acts.length > 0 && (
            <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 22 }}>
              {acts.map((a, i) => btn(a, {
                justifyContent: "space-between", height: 52, padding: "0 16px", fontSize: 14, letterSpacing: "0.06em", textTransform: "uppercase", textAlign: "left",
                ...(i === 0 ? { background: "#FFFFFF", color: bg, fontWeight: 700 } : { border: `1.5px ${i === 1 ? "solid" : "dashed"} ${white(i === 1 ? 1 : 0.7)}`, color: "#FFFFFF", fontWeight: 600 }),
              }, <>{a.label}<ArrowRight size={16} aria-hidden /></>))}
            </div>
          )}
          {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", <>
            {photos({ h: 64, radius: 0, gap: 6, border: `1px solid ${white(0.7)}`, filter: "grayscale(0.3)" })}
            {gallery.length > 0 && para({ marginTop: 6, fontSize: 9, color: sky, textTransform: "uppercase" }, `Fig. 2–${1 + Math.min(gallery.length, 3)} · ${txt("galleryHeading") || "Recent jobs"}`)}
          </>, { marginTop: 16 })}
          <div style={{ marginTop: 18, border: `1.5px solid ${white(0.8)}`, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}>
            {[...cells.slice(0, 1).map(([l, v]) => [l, v as React.ReactNode] as [string, React.ReactNode]),
              ...(showLicenseHint ? [["License no.", <span key="h" data-editor-hint style={{ color: white(0.75) }}>Add your license number</span>] as [string, React.ReactNode]] : []),
              ...cells.slice(1).map(([l, v]) => [l, v as React.ReactNode] as [string, React.ReactNode]),
            ].map(([l, v], i) => cell(l, v, i, n))}
          </div>
        </div>
      </>);
    }

    // ─── Cinematic: tall cover with a slow zoom (or the pro's short video), big name over it, a sweep of light on Call ───
    case "cinematic": {
      // The card's cover video; one saved on Cinematic before the other video templates existed still counts.
      const video = (p.settings?.video?.cover?.url as string | undefined) || (typeof p.settings?.video_url === "string" ? p.settings.video_url.trim() : "");
      const three = acts.filter((a) => a !== callAct);
      const glass: React.CSSProperties = { background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.16)", color: "#FFFFFF" };
      const sky = mixHex(brand, "#FFFFFF", 0.6);
      return top({ color: "#FFFFFF", overflow: "hidden" }, <>
        <div style={{ position: "relative", overflow: "hidden" }}>
          <div className="v2-kb" style={{ position: "absolute", inset: 0 }}>{cover({ width: "100%", height: "100%" })}</div>
          {video && <VideoFrame bus={videoBus} media={[{ video, fit: p.settings?.video?.cover?.fit, photo: p.coverUrl || null, position: `center ${p.coverOffsetY ?? 0}%`, flip: !!p.coverFlipX }]} lead bare still={p.still} blank="transparent" />}
          <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: 120, background: `linear-gradient(180deg, ${rgba(bg, 0.55)}, ${rgba(bg, 0)})` }} />
          <div style={{ position: "relative", display: "flex", flexDirection: "column" }}>
            <div style={{ height: "min(300px, 77cqw)", position: "relative" }}>
              {video && <SoundPill bus={videoBus} style={{ position: "absolute", top: 14, [logoSpot === "left" ? "right" : "left"]: 14, zIndex: 5 }} />}
            </div>
            {/* Text starts below the first 72px of this fade, where it is already at least 88% dark: white reads at AA on any photo or video. */}
            <div data-photo-fade className="v2-rise" style={{ background: `linear-gradient(180deg, ${rgba(bg, 0)} 0px, ${rgba(bg, 0.88)} 72px, ${bg} 100%)`, padding: "84px 24px 0" }}>
              {company && para({ fontSize: 13, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase", color: sky }, company)}
              {h1({ marginTop: 8, fontSize: "clamp(36px, 12.8cqw, 50px)", lineHeight: 0.95, fontWeight: 800, letterSpacing: "-0.035em", color: "#FFFFFF" },
                words.length === 2 ? <>{nameWords(words[0])}{" "}<br />{nameWords(words[1])}</> : name)}
              {on("about") && (aboutText || p.editor) && part("about", aboutText
                ? para({ fontSize: 15, lineHeight: 1.5, color: text, maxWidth: 320 }, aboutText)
                : hint("Add a line or two about your work"), { marginTop: 12 })}
              {!on("about") && dot(profession, city) && para({ marginTop: 12, fontSize: 15, color: text }, dot(profession, city))}
            </div>
          </div>
        </div>
        <div style={{ padding: "22px 24px 0", display: "flex", flexDirection: "column", gap: 10 }}>
          {callAct && (
            <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {btn(callAct, { position: "relative", overflow: "hidden", height: 56, borderRadius: 18, background: brand, color: readableOn(brand), fontSize: 16 }, <>
                <span aria-hidden className="v2-sweep" style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "40%", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.28), rgba(255,255,255,0))", transform: "translateX(-120%)", pointerEvents: "none" }} />
                {icon(callAct.id, 18, readableOn(brand), 2.2)}{callLabel(callAct)}
              </>)}
              {three.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(three.length, 3)}, minmax(0, 1fr))`, gap: 10 }}>
                  {three.map((a) => btn(a, { height: 50, borderRadius: 16, fontSize: 14, fontWeight: 600, padding: "0 6px", ...glass }, a.label))}
                </div>
              )}
            </div>
          )}
          {video
            ? <WatchRow src={video} thumb={gallery[0]?.url || p.coverUrl} title={txt("watchTitle")} note={txt("watchNote")} disabled={p.editor || p.still} ink="#FFFFFF" muted={muted} bg="rgba(255,255,255,0.06)" />
            : note("Add a cover video in your card's details and a Watch row shows here", "#FFFFFF")}
        </div>
      </>);
    }

    // ─── Before and After: a slider to drag across the latest job, the pro and their buttons, the other jobs under it ───
    case "before_after": {
      const projectsOn = !!sec("projects")?.enabled;
      const pairs: ComparePair[] = (projectsOn ? (sec("projects")?.content?.items as Array<{ title?: string; description?: string; beforeImage?: string; afterImage?: string }> | undefined) ?? [] : [])
        .filter((x) => x?.beforeImage && x?.afterImage)
        .map((x) => ({ before: x.beforeImage!, after: x.afterImage!, title: (x.title ?? "").trim(), description: (x.description ?? "").trim() }));
      const wide = quoteAct ?? primary;
      const side = acts.filter((a) => a !== wide).slice(0, 2);
      const extra = acts.filter((a) => a !== wide && !side.includes(a));
      const who = (
        <>
          <div style={{ margin: "18px 20px 0", paddingTop: 16, borderTop: `1px solid ${line}`, display: "flex", alignItems: "center", gap: 12 }}>
            {avatar(56)}
            <div style={{ flex: 1, minWidth: 0 }}>
              {h1({ fontSize: 20, fontWeight: 800 }, name)}
              {dot(company || profession, city) && para({ marginTop: 2, fontSize: 14, color: muted }, dot(company || profession, city))}
            </div>
          </div>
          {wide && (
            <div data-card-actions="v2" style={{ display: "grid", gridTemplateColumns: `1fr ${side.map(() => "52px").join(" ")}`.trim(), gap: 8, padding: "16px 20px 0" }}>
              {btn(wide, { height: 52, borderRadius: 16, background: brand, color: readableOn(brand), fontSize: 16, padding: "0 8px" }, wide.label)}
              {side.map((a) => btn(a, { height: 52, borderRadius: 16, border: `1.5px solid ${mixHex(brand, surface, 0.82)}` }, icon(a.id, 20, brandInk) ?? <span style={{ color: brandInk }}>{a.label.charAt(0)}</span>, a.label))}
              {extra.length > 0 && (
                <div style={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {extra.map((a) => btn(a, { flex: "1 1 auto", padding: "0 14px", borderRadius: 16, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, fontSize: 14, fontWeight: 600, color: strong }, <>{icon(a.id, 16, brandInk)}{a.label}</>))}
                </div>
              )}
            </div>
          )}
        </>
      );
      return top({}, pairs.length
        ? part("projects", <CompareSlider pairs={pairs} kicker={txt("kicker")} moreHeading={txt("moreHeading")} headingFont={F1}
            c={{ brand, onBrand: readableOn(brand), brandInk, deep, strong, muted, line }}>{who}</CompareSlider>, { borderRadius: 0 })
        : <>
            <div style={{ position: "relative", height: "min(420px, 108cqw)" }}>
              {cover({ width: "100%", height: "100%" })}
              {p.editor && part("projects", hint("Add a before and after", "#0B1220", { background: "#FFFFFF" }), { position: "absolute", left: 16, right: 16, bottom: 16 })}
            </div>
            {who}
          </>);
    }

    // ─── Brand Studio: the brand colour edge to edge, a pattern of the pro's logo, a huge headline, a cream sheet ───
    case "brand_studio": {
      const ink = readableOn(brand);
      const soft = legibleOn(mixHex(ink, brand, 0.16), mixHex(brand, "#FFFFFF", 0.15), 4.9);
      const headline = txt("headline") || name;
      const who = dot(headline.toLowerCase() === name.toLowerCase() ? "" : name, profession, city);
      const others = acts.filter((a) => a !== callAct && a.id !== "quote");
      const quoteTile = quoteAct && quoteAct !== callAct ? quoteAct : undefined;
      const pattern = p.logoUrl ? `url("${p.logoUrl}")` : brandShapeImage(brandShapeOf(p.settings), ink);
      return top({ background: brand, color: ink, overflow: "hidden" }, <>
        <div aria-hidden data-v2-pattern={p.logoUrl ? "logo" : brandShapeOf(p.settings)} style={{ position: "absolute", inset: 0, backgroundImage: pattern, backgroundSize: p.logoUrl ? "34px 34px" : "56px 56px", backgroundRepeat: p.logoUrl ? "space" : "repeat", opacity: 0.13, pointerEvents: "none" }} />
        <div style={{ position: "relative", padding: "46px 24px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {p.logoUrl
              ? logo(46, { round: true, plate: true })
              : <span aria-hidden style={{ width: 46, height: 46, borderRadius: "50%", background: ink, flex: "none", backgroundImage: brandShapeImage(brandShapeOf(p.settings), brand), backgroundSize: "40px 40px", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />}
            {company && <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", overflowWrap: "anywhere" }}>{company}</span>}
          </div>
          {h1({ marginTop: 22, fontSize: "clamp(40px, 16.4cqw, 64px)", lineHeight: 0.9, fontWeight: 800, letterSpacing: "-0.04em", color: ink }, headline)}
          {who && para({ marginTop: 14, fontSize: 16, color: soft }, who)}
          {callAct && (
            <div data-card-actions="v2" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
              {btn(callAct, { flex: "1 1 150px", height: 54, borderRadius: 999, background: ink, color: legibleOn(brand, ink), fontSize: 16, fontWeight: 800, padding: "0 14px" }, callLabel(callAct))}
              {others.map((a) => btn(a, { flex: "none", width: 54, height: 54, borderRadius: "50%", border: `2px solid ${ink}` }, icon(a.id, 21, ink) ?? <span style={{ color: ink }}>{a.label.charAt(0)}</span>, a.label))}
            </div>
          )}
        </div>
        <div style={{ position: "relative", marginTop: 30, background: bg, borderRadius: "30px 30px 0 0", padding: "22px 22px 0", color: strong }}>
          {on("about") && (aboutText || p.editor) && part("about", (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {avatar(54, { borderRadius: 16 })}
              {aboutText ? para({ flex: 1, fontSize: 15, lineHeight: 1.4, color: text }, aboutText) : <div style={{ flex: 1 }}>{hint("Add a line or two about your work", brandInk)}</div>}
            </div>
          ))}
          {on("services") && (services.length > 0 || p.editor) && part("services", services.length ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
              {services.map((s, i) => (
                <div key={i} style={{ background: surface, borderRadius: 18, padding: 14, minWidth: 0 }}>
                  {para({ fontSize: 17, fontWeight: 800 }, s.name)}
                  {(s.price || s.description) && para({ marginTop: 3, fontSize: 13, color: muted }, s.price || s.description)}
                </div>
              ))}
            </div>
          ) : hint("Add your services", brandInk), { marginTop: 18 })}
          {quoteTile && (
            <div data-card-actions="v2" style={{ marginTop: 10 }}>
              {btn(quoteTile, { width: "100%", minHeight: 56, borderRadius: 18, padding: 14, background: brand, color: ink, fontSize: 17, fontWeight: 800 }, quoteTile.label)}
            </div>
          )}
        </div>
      </>);
    }

    // ─── Live: who is on now, a drawn map of the service area, today's open times ───
    case "live": {
      const slots = (p.slots ?? []).slice(0, 6);
      const today = slots.filter((x) => x.startsWith("Today, "));
      const shown = (today.length ? today : slots).slice(0, 3);
      const bookAct = act("book");
      const firstTime = today.length ? slotParts(today[0])[1] : "";
      const rest = acts.filter((a) => a !== callAct && a !== bookAct);
      const sky = mixHex(brand, "#FFFFFF", 0.55);
      const hasStatus = p.isOnDuty || slots.length > 0;
      const card: React.CSSProperties = { background: surface, borderRadius: 22, overflow: "hidden", boxShadow: "0 1px 4px rgba(15,30,61,0.06)" };
      return top({}, <>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "18px 20px 0" }}>
          <div style={{ position: "relative", flex: "none" }}>
            {avatar(60, { border: `3px solid ${surface}`, boxShadow: "0 4px 12px rgba(15,30,61,0.15)" })}
            {p.isOnDuty && <span aria-hidden style={{ position: "absolute", right: 2, bottom: 2, width: 14, height: 14, borderRadius: "50%", background: brand, border: `2.5px solid ${surface}`, boxSizing: "border-box" }} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {h1({ fontSize: 21, fontWeight: 800 }, name)}
            {dot(company, profession) && para({ marginTop: 1, fontSize: 13, color: muted }, dot(company, profession))}
          </div>
        </div>
        {hasStatus ? (
          <div data-v2-status style={{ margin: "16px 16px 0", background: deep, color: "#FFFFFF", borderRadius: 22, padding: "16px 18px" }}>
            {p.isOnDuty && (
              <div data-card-duty style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span aria-hidden style={{ position: "relative", width: 10, height: 10, flex: "none" }}>
                  <span className="v2-ping" style={{ position: "absolute", inset: 0, borderRadius: "50%", background: sky }} />
                  <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: sky }} />
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: mixHex(brand, "#FFFFFF", 0.75) }}>Live now</span>
              </div>
            )}
            {p.isOnDuty && para({ marginTop: 8, fontSize: 19, fontWeight: 700, color: "#FFFFFF" }, "On duty")}
            {slots.length > 0 && para(p.isOnDuty ? { marginTop: 2, fontSize: 14, color: "#CBD5E1" } : { fontSize: 19, fontWeight: 700, color: "#FFFFFF" }, `Next open: ${slots[0]}`)}
          </div>
        ) : p.editor ? <div style={{ margin: "16px 16px 0" }}>{hint("Go on duty or set your hours and your status shows here", brandInk)}</div> : null}
        {(city || p.editor) && (
          <div data-v2-map style={{ margin: "12px 16px 0", ...card }}>
            <div aria-hidden style={{ position: "relative", height: 170, background: mixHex(brand, surface, 0.9), overflow: "hidden" }}>
              <svg viewBox="0 0 358 170" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
                <path d="M0 120 C 60 110 90 140 150 128 C 220 114 260 150 358 132 L358 170 L0 170 Z" fill={mixHex(brand, surface, 0.78)} />
                <path d="M-10 60 C 80 40 150 90 230 62 S 340 30 370 54" fill="none" stroke={surface} strokeWidth="7" />
                <path d="M60 -10 C 80 60 40 110 90 180" fill="none" stroke={surface} strokeWidth="5" />
                <path d="M270 -10 C 250 50 300 100 280 180" fill="none" stroke={surface} strokeWidth="5" />
                <path d="M-10 100 L 370 20" fill="none" stroke={surface} strokeWidth="3" />
              </svg>
              <div style={{ position: "absolute", left: "50%", top: "50%", width: 140, height: 140, margin: "-70px 0 0 -70px" }}>
                <span className="v2-radar" style={{ position: "absolute", inset: 10, borderRadius: "50%", border: `2px solid ${brand}` }} />
                <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: rgba(brand, 0.14), border: `1.5px dashed ${brand}` }} />
                <span style={{ position: "absolute", left: 58, top: 58, width: 24, height: 24, borderRadius: "50%", background: brand, border: `4px solid ${surface}`, boxSizing: "border-box", boxShadow: `0 4px 10px ${rgba(brand, 0.4)}` }} />
              </div>
            </div>
            <CoveredAsk
              left={<>
                <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: strong }}>{txt("areaHeading")}</span>
                {city ? <span style={{ display: "block", fontSize: 13, color: muted }}>{city}</span> : <span data-editor-hint style={{ display: "block", fontSize: 13, color: muted }}>Add your city in your profile</span>}
              </>}
              canAsk={p.editor || !!p.onCovered} onAsk={p.onCovered} ink={brandInk} line={line} strong={strong} brand={brand} onBrand={readableOn(brand)} />
          </div>
        )}
        <div style={{ padding: "16px 16px 0" }}>
          {bookingOn && owns.includes("booking") && (shown.length > 0 || p.editor) && part("booking", <>
            {para({ marginBottom: 8, fontSize: 14, fontWeight: 700 }, today.length ? "Open today" : "Next open times")}
            {shown.length ? (
              <div style={{ display: "flex", gap: 8 }}>
                {shown.map((slot) => {
                  const [day, time] = slotParts(slot);
                  return bookBtn(slot, { flex: 1, minWidth: 0, textAlign: "center", padding: "8px 2px", borderRadius: 14, background: surface, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, color: strong }, <>
                    {!today.length && <span style={{ display: "block", fontSize: 11, color: muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{day}</span>}
                    <span style={{ display: "block", fontSize: today.length ? 15 : 13, fontWeight: 700, whiteSpace: "nowrap" }}>{time}</span>
                  </>);
                })}
              </div>
            ) : hint("Set your hours and your open times show here", brandInk)}
          </>)}
          {note("Connect Google reviews (coming soon)", muted, { marginTop: 12, borderColor: line })}
          {acts.length > 0 && (
            <div data-card-actions="v2" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
              {callAct && callAct !== bookAct && btn(callAct, { flex: "1 1 120px", height: 52, borderRadius: 16, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, background: surface, color: brandInk }, callAct.label)}
              {bookAct && btn(bookAct, { flex: "1 1 120px", height: 52, borderRadius: 16, background: brand, color: readableOn(brand), padding: "0 8px" }, firstTime ? `Book ${firstTime}` : bookAct.label)}
              {rest.map((a) => btn(a, { flex: "none", width: 52, height: 52, borderRadius: 16, border: `1.5px solid ${mixHex(brand, surface, 0.82)}`, background: surface }, icon(a.id, 20, brandInk) ?? <span style={{ color: brandInk }}>{a.label.charAt(0)}</span>, a.label))}
            </div>
          )}
        </div>
      </>);
    }

    // ─── Story: full-height slides built from the card, a bar of buttons that never leaves ───
    case "story": {
      const order = storySlidesOf(p.settings).filter((x) => !x.hidden);
      const slideHint = (label: string) => hint(label, "#FFFFFF");
      const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
      const firstSlot = (p.slots ?? [])[0];
      const build = (sid: string): StorySlide | null => {
        switch (sid) {
          case "intro": return { id: sid, bg: p.coverUrl, bgPosition: `center ${p.coverOffsetY ?? 0}%`, kicker: txt("introKicker"), title: txt("introTitle") || name, text: order.length > 1 ? txt("introNote") : "" };
          case "services": return services.length || p.editor ? { id: sid, bg: gallery[1]?.url || p.coverUrl, title: txt("servicesTitle"), chips: services.slice(0, 6).map((x) => x.name ?? ""), hint: services.length ? null : slideHint("Add your services") } : null;
          case "photo": return gallery[0] || p.editor ? { id: sid, bg: gallery[0]?.url || p.coverUrl, kicker: txt("photoKicker"), kickerColor: mixHex(acc, "#FFFFFF", 0.6), title: txt("photoTitle") || (gallery[0]?.caption ?? "").trim(), hint: gallery[0] ? null : slideHint("Add a photo of a recent job") } : null;
          case "photo2": return gallery[1] || p.editor ? { id: sid, bg: gallery[1]?.url || p.coverUrl, kicker: txt("photoKicker"), kickerColor: mixHex(acc, "#FFFFFF", 0.6), title: (gallery[1]?.caption ?? "").trim(), hint: gallery[1] ? null : slideHint("Add a second photo to your gallery") } : null;
          case "about": return aboutText || p.editor ? { id: sid, bg: p.coverUrl, title: txt("aboutTitle"), text: cut(aboutText, 220), hint: aboutText ? null : slideHint("Add a few lines about your work") } : null;
          case "book": return { id: sid, bg: p.coverUrl, bgPosition: `center ${p.coverOffsetY ?? 0}%`, title: txt("bookTitle"), text: firstSlot && bookingOn ? `Next open: ${firstSlot}` : "" };
          default: return null;
        }
      };
      const built = order.map((x) => build(x.id)).filter(Boolean) as StorySlide[];
      const slides = built.length ? built : [build("intro")!];
      const first = quoteAct ?? primary;
      const second = act("book") && act("book") !== first ? act("book") : acts.find((a) => a !== first && a.id !== "call");
      const round = acts.filter((a) => a !== first && a !== second).slice(0, 2);
      const bar = first ? (
        <div data-card-actions="v2" style={{ display: "grid", gridTemplateColumns: [second ? "1fr 1fr" : "1fr", ...round.map(() => "52px")].join(" "), gap: 8 }}>
          {btn(first, { height: 52, borderRadius: 999, background: "#FFFFFF", color: "#05080F", fontWeight: 800, padding: "0 8px" }, first === callAct ? callLabel(first) : first.label)}
          {second && btn(second, { height: 52, borderRadius: 999, border: "1.5px solid rgba(255,255,255,0.75)", background: "rgba(5,8,15,0.35)", color: "#FFFFFF", padding: "0 8px" }, second.label)}
          {round.map((a) => btn(a, { height: 52, borderRadius: "50%", background: brand }, icon(a.id, 20, readableOn(brand), 2.2) ?? <span style={{ color: readableOn(brand) }}>{a.label.charAt(0)}</span>, a.label))}
        </div>
      ) : null;
      return top({ color: "#FFFFFF" }, (
        <StoryDeck slides={slides} label={name} bar={bar} auto={!p.editor && !p.still} headingFont={F1} titleStyle={nameStyle}
          fallbackBg={`linear-gradient(160deg, ${stageMix("#05080F", brand, 0.45)}, #05080F)`}
          avatar={avatar(34, { border: "2px solid #FFFFFF" })} logo={logoOr(24, { wide: 2 }, "#FFFFFF")} />
      ));
    }

    // ─── Wallet Pass: a pass with a tear line and a real QR code of the card's link ───
    case "wallet_pass": {
      const onPass = "#FFFFFF";
      const sky = mixHex(brand, "#FFFFFF", 0.6);
      const first = words[0] ?? "";
      const fields = ([["Trade", profession], ["Area", city ?? ""], ["Hours", p.hours ? p.hours.split(",")[0] : ""]] as Array<[string, string]>).filter(([, v]) => v);
      const wallets = (["apple", "google"] as const).filter((w) => p.wallet?.[w]);
      const tile: React.CSSProperties = { height: 50, borderRadius: 14, fontSize: 15, padding: "0 6px" };
      const tileOf = (a: CardAction, i: number): React.CSSProperties => i === 0 ? { ...tile, background: brand, color: readableOn(brand) }
        : a.id === "quote" ? { ...tile, background: accTint, color: accInk } : { ...tile, background: surface, color: strong };
      return top({ padding: "22px 22px 0" }, <>
        {first && para({ fontSize: 13, fontWeight: 600, color: text }, `${first}'s card`)}
        <div data-v2-pass style={{ marginTop: 14, background: deep, color: onPass, borderRadius: 22, boxShadow: "0 24px 40px rgba(15,30,61,0.28)", overflow: "hidden", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "16px 18px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, fontSize: 14, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", overflowWrap: "anywhere" }}>
              {logoOr(22, { round: true, plate: true }, sky, { textTransform: "none" })}
              {company || name}
            </span>
            {txt("passLabel") && <span style={{ flex: "none", fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: sky }}>{txt("passLabel")}</span>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "0 18px 16px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {profession && para({ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: sky }, `Your ${profession}`)}
              {h1({ marginTop: 2, fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", color: onPass }, name)}
            </div>
            {avatar(64, { borderRadius: 14 })}
          </div>
          {fields.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${fields.length}, minmax(0, 1fr))`, gap: 8, padding: "0 18px 18px" }}>
              {fields.map(([l, v]) => (
                <div key={l} style={{ minWidth: 0 }}>
                  {para({ fontSize: 9, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: sky }, l)}
                  {para({ marginTop: 3, fontSize: 14, fontWeight: 600, color: onPass }, v)}
                </div>
              ))}
            </div>
          )}
          <div aria-hidden style={{ position: "relative", height: 20 }}>
            <span style={{ position: "absolute", left: -10, top: 0, width: 20, height: 20, borderRadius: "50%", background: bg }} />
            <span style={{ position: "absolute", right: -10, top: 0, width: 20, height: 20, borderRadius: "50%", background: bg }} />
            <span style={{ position: "absolute", left: 16, right: 16, top: 9, borderTop: "2px dashed rgba(255,255,255,0.25)" }} />
          </div>
          {p.cardUrl && (
            <div style={{ background: "#FFFFFF", margin: "6px 18px 18px", borderRadius: 16, padding: 14, display: "flex", alignItems: "center", gap: 14, color: "#0F1E3D" }}>
              <div data-v2-qr={p.cardUrl} style={{ flex: "none", width: "min(112px, 30cqw)", lineHeight: 0 }}>
                <QRCodeSVG value={p.cardUrl} size={112} level="M" bgColor="#FFFFFF" fgColor="#0F1E3D" style={{ width: "100%", height: "auto" }} role="img" aria-label="QR code for this card" />
              </div>
              <div style={{ minWidth: 0 }}>
                {para({ fontSize: 15, fontWeight: 800, color: "#0F1E3D" }, txt("scanTitle"))}
                {txt("scanNote") && para({ marginTop: 4, fontSize: 12, lineHeight: 1.4, color: "#475569" }, txt("scanNote"))}
              </div>
            </div>
          )}
        </div>
        {wallets.length > 0
          ? (
            <div data-v2-wallets style={{ display: "grid", gridTemplateColumns: `repeat(${wallets.length}, minmax(0, 1fr))`, gap: 10, marginTop: 18 }}>
              {wallets.map((w) => (
                <button key={w} type="button" data-v2-wallet={w} onClick={p.onWallet ? () => p.onWallet!(w) : undefined}
                  style={{ minHeight: 50, borderRadius: 14, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700, padding: "0 8px", boxSizing: "border-box", ...(w === "apple" ? { background: "#000000", color: "#FFFFFF", border: "none" } : { background: "#FFFFFF", color: "#0F1E3D", border: "1.5px solid #CBD5E1" }) }}>
                  {w === "apple" ? "Add to Apple Wallet" : "Add to Google Wallet"}
                </button>
              ))}
            </div>
          )
          : note("Apple and Google Wallet buttons show here once wallet passes are switched on", brandInk, { marginTop: 18 })}
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(acts.length, 3)}, minmax(0, 1fr))`, gap: 10, marginTop: wallets.length ? 10 : 18 }}>
            {acts.map((a, i) => btn(a, tileOf(a, i), a.label))}
          </div>
        )}
        {on("services") && (services.length > 0 || p.editor) && part("services", <>
          {para({ marginBottom: 8, fontSize: 14, fontWeight: 700 }, txt("servicesHeading"))}
          {services.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {services.map((s, i) => <span key={i} style={{ background: surface, fontSize: 14, fontWeight: 600, padding: "9px 13px", borderRadius: 999, overflowWrap: "anywhere" }}>{s.name}</span>)}
            </div>
          ) : hint("Add your services", brandInk)}
        </>, { marginTop: 20 })}
        {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", photos({ h: 80, radius: 14, gap: 8 }), { marginTop: 14 })}
      </>);
    }

    // ─── Neon: a glowing sign, a ring of light round the photo, outlined glowing buttons ───
    case "neon":
    default: {
      const sign = txt("sign") || (p.isOnDuty ? "On duty" : "");
      const blue = brand, orange = acc;
      // A glow sits right behind its own letters, so a pale glow colour is deepened until the letters still read on it.
      const signInk = mixHex(orange, "#FFFFFF", 0.45);
      const orangeGlow = fillOn(orange, { ink: signInk, min: AA_LARGE }).stops[0], blueGlow = fillOn(blue, { ink: "#F0F9FF", min: AA_LARGE }).stops[0];
      // The template's sign font, unless the pro picked a heading font of their own.
      const ownHeading = fonts.nameFont || (fonts.primary !== tpl?.fonts.primary ? fonts.primary : "");
      const signFont = stack(ownHeading || tpl?.extraFont || fonts.primary, "display");
      return top({ color: mixHex(blue, "#FFFFFF", 0.7), overflow: "hidden", paddingTop: 22 }, <>
        <div aria-hidden style={{ position: "absolute", left: "50%", top: 120, width: 420, height: 420, marginLeft: -210, borderRadius: "50%", background: rgba(blue, 0.12), filter: "blur(60px)", pointerEvents: "none" }} />
        {sign
          ? <p data-card-duty={p.isOnDuty && !txt("sign") ? "" : undefined} className="v2-flick" style={{ ...reset, position: "relative", textAlign: "center", fontFamily: signFont, fontSize: "clamp(24px, 8.7cqw, 34px)", textTransform: "uppercase", color: signInk, textShadow: `0 0 6px ${orangeGlow}, 0 0 18px ${orangeGlow}, 0 0 36px ${mixHex(orangeGlow, "#000000", 0.2)}` }}>{sign}</p>
          : null}
        <div style={{ position: "relative", display: "flex", justifyContent: "center", marginTop: 24 }}>
          <div style={{ position: "relative" }}>
            <span aria-hidden className="v2-hum" style={{ position: "absolute", inset: 0, borderRadius: "50%", boxShadow: `0 0 20px ${rgba(blue, 0.8)}, 0 0 48px ${rgba(blue, 0.45)}` }} />
            {avatar("min(150px, 40cqw)", { position: "relative", height: "auto", aspectRatio: "1 / 1", border: `3px solid ${blue}` })}
          </div>
        </div>
        <div style={{ position: "relative", textAlign: "center", padding: "0 24px" }}>
          {h1({ marginTop: 22, fontSize: "clamp(30px, 10.2cqw, 40px)", fontWeight: 800, letterSpacing: "-0.01em", color: "#F0F9FF", textShadow: `0 0 10px ${rgba(blueGlow, 0.8)}, 0 0 28px ${rgba(blueGlow, 0.5)}` }, name)}
          {(company || profession) && para({ marginTop: 6, fontSize: 14, fontWeight: 500, letterSpacing: "0.24em", textTransform: "uppercase", color: legibleOn(blue, bg) }, company || profession)}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 15, lineHeight: 1.5, color: text }, aboutText)
            : hint("Add a line or two about your work"), { marginTop: 14 })}
        </div>
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 12, padding: "24px 28px 0" }}>
            {acts.map((a, i) => {
              const c = i === 0 ? orange : blue;
              return btn(a, { height: 54, borderRadius: 999, border: `2px solid ${c}`, color: mixHex(c, "#FFFFFF", 0.82), fontSize: 16, boxShadow: `0 0 12px ${rgba(c, 0.5)}, inset 0 0 12px ${rgba(c, 0.28)}` }, i === 0 ? callLabel(a) : a.label);
            })}
          </div>
        )}
        {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", photos({ h: 88, radius: 14, gap: 8, border: `1px solid ${rgba(blue, 0.5)}` }), { position: "relative", margin: "24px 20px 0" })}
      </>);
    }
  }
}

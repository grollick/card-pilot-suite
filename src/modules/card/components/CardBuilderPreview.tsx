import { cardInkOf, inkVars } from "@/lib/cardInk";
import { Eye, Smartphone, Tablet, Star, Calendar, Send, Play, MapPin, QrCode, ImagePlus } from "lucide-react";
import { getSavedCalcPreset } from "./QuoteCalculator";
import { Button } from "@/components/ui/button";
import { useState, useRef, useEffect } from "react";
import { AnimatePresence, animate, useReducedMotion } from "framer-motion";
import { EditGlow, FoldAway, useEditGlow } from "./editorFx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getPatternSvg, type CardThemeOverrides, METALLIC_GRADIENTS, type MetallicType } from "./CardThemeEditor";
import { CTA_ICON_MAP } from "./CtaEditor";
import type { CtaItem } from "./CtaEditor";
import { type ResolvedCardTheme, getGoogleFontsUrl, isTemplateHeaderLayout } from "@/lib/cardTokens";
import { templateForLayout, walletButtonsFor } from "@/lib/cardTemplates";
import CardTemplateV2, { v2PageBackground } from "./CardTemplateV2";
import { cardPageLook, type CardFrame, type FrameBackdrop } from "@/lib/cardFrame";
import PoweredByFooter from "./PoweredByFooter";
import { SECTION_ICONS } from "./sectionIcons";
import CardTemplateHero, { CardActions, CardSectionHeading, CardSocialLinks, templatePhotos, templateServiceNames } from "./CardTemplateHero";
import { useNextBookingSlots, useTemplateHours } from "@/hooks/useNextBookingSlots";
import { useAvailability } from "@/hooks/useBookings";
import type { CardSection } from "@/hooks/useCard";
import CardSectionWrapper from "./CardSectionWrapper";
import CardButton from "./CardButton";
import CardSkin from "../skins/CardSkin";
import PhotoQuote from "./PhotoQuote";
import { photoQuoteSettingsOf } from "@/lib/photoQuote";
import { BrandLogoProvider } from "./BrandLogoContext";
import type { BrandLogo } from "@/lib/brandLogoPick";
import { skinLook, skinEmbedTheme } from "@/lib/cardSkins";
import { useCardTrust } from "@/hooks/useTrust";
import { useBookingPicks } from "@/hooks/useBookingPicks";
import { getHeroBackgroundById, getHeroBackgroundForProfession } from "@/lib/heroBackgrounds";
import CardHeader, { clampAvatarOffset } from "./CardHeader";
import type { MetallicEffect } from "./CardThemeEditor";

interface Props {
  /** The pro's brand logo (null when this card has its own): each logo spot draws the copy that reads there. */
  brandLogo?: BrandLogo | null;
  /** The card's saved look, for the photo quote block shown in the preview of a Premium design. */
  photoQuoteTheme?: unknown;
  profile: any;
  previewTheme: ResolvedCardTheme;
  currentThemeOverrides: CardThemeOverrides;
  sections: CardSection[];
  coverUrl: string | null;
  coverOffsetY: number;
  coverFlipX: boolean;
  coverHeight: number;
  avatarUrl: string | null;
  avatarBgColor: string;
  avatarRotation: number;
  logoUrl: string | null;
  logoFrostedBg: boolean;
  logoPosition: string;
  logoSize: string;
  logoOpacity: number;
  logoPadding: number;
  logoNameGap?: number;
  logoVerticalAlign?: "top" | "center" | "bottom";
  logoGlow?: boolean;
  /** Opens Settings > Trust: a tap on the Trust panel of a Premium card. */
  onOpenTrust?: () => void;
  /** Opens the logo settings: a tap on the logo, or on "Add your logo", on a new template. */
  onEditLogo?: () => void;
  ctaConfig: CtaItem[];
  ctaIconsOnly: boolean;
  editName: string | null;
  editCompany: string | null;
  displayJobTitle: string;
  boldLastName?: boolean;
  uppercaseName?: boolean;
  nameLetterSpacing?: number;
  nameFontWeight?: number;
  firstNameFontWeight?: number | null;
  nameItalic?: boolean;
  nameFontSize?: number | null;
  subtitleFontSize?: number | null;
  subtitleItalic?: boolean;
  subtitleSpacing?: number | null;
  showCompany?: boolean;
  companyColor?: string | null;
  nameLineHeight?: number | null;
  nameTextStroke?: boolean;
  nameTextStrokeWidth?: number;
  onAvatarChange: (url: string) => void;
  setEditingSection: (id: string | null) => void;
  identityPosition?: { x: number; y: number } | null;
  onIdentityPositionChange?: (pos: { x: number; y: number } | null) => void;
  logoCustomPosition?: { x: number; y: number } | null;
  onLogoCustomPositionChange?: (pos: { x: number; y: number } | null) => void;
  /** Style > Card frame: full screen (the default) or framed, and what shows behind a framed card. */
  cardFrame?: CardFrame;
  frameBackdrop?: FrameBackdrop;
  /** When provided externally, hides the built-in device toggle toolbar */
  previewDevice?: "phone" | "tablet";
  hideToolbar?: boolean;
  /** Phone editor: the card fills the width, with no device frame, toolbar or reposition switch. */
  frameless?: boolean;
  /** Phone editor: called when the top of the card (name, photo, buttons) is tapped. */
  onHeaderTap?: () => void;
  /** Tapping the name or a section heading opens the Text settings at that part. */
  onEditText?: (part: "name" | "heading") => void;
  /** The section whose settings are open, outlined on the card. */
  activeSectionId?: string | null;
  /** Reposition mode, when the switch lives outside the preview. */
  repositionMode?: boolean;
  /** Desktop editor: outline a part of the card and name it while the mouse is over it. */
  hoverHints?: boolean;
  /** How much the desktop editor shrank the frame to fit, so a drag still follows the mouse. */
  scale?: number;
  /** The editor calls this just before a new preset or template is applied, so the card fades into the new look. */
  lookChangeRef?: React.MutableRefObject<(() => void) | null>;
  /** The pro's wording for the template on show (theme_json.template_text[id]). */
  templateText?: Record<string, string>;
  /** The worn template's own settings (theme_json.template_settings[id]). */
  templateSettings?: Record<string, any>;
  /** Social section display settings, shared with the public card. */
  socialIconsOnly?: boolean;
  /** The small icon beside each section heading, as the public card draws it. */
  showSectionIcons?: boolean;
  socialBtnColor?: string;
  socialBtnStyle?: "auto" | "filled" | "outline";
}

/** Where a logo may sit on the cover, as a percentage of the cover's width and height. */
export function clampLogoPosition(pos: { x: number; y: number }) {
  const fit = (v: number) => Math.round(Math.max(-10, Math.min(90, v)) * 10) / 10;
  return { x: fit(pos.x), y: fit(pos.y) };
}

function ThemedSectionPreview({ section, theme, metallicEffect, index, socialIconsOnly, socialBtnColor, socialBtnStyle, showSectionIcons }: {
  showSectionIcons?: boolean;
  section: CardSection; theme: ResolvedCardTheme; metallicEffect?: MetallicEffect; index: number;
  socialIconsOnly?: boolean; socialBtnColor?: string; socialBtnStyle?: "auto" | "filled" | "outline";
}) {
  const c = section.content;
  const { palette, fonts, radii } = theme;
  const ink = cardInkOf(theme);
  // A card that chose a template writes its headings the template's way, as the public card does.
  const HeadingIcon = showSectionIcons ? SECTION_ICONS[section.id] : undefined;
  const headingIcon = HeadingIcon ? <HeadingIcon size={14} style={{ opacity: 0.7 }} /> : undefined;
  const heading = (label: string, gap: number) => theme.section.headingStyle
    ? <CardSectionHeading theme={theme} label={label} icon={headingIcon} />
    : <p data-v2-heading style={{ fontSize: 11, fontWeight: 600, color: ink.primary, margin: `0 0 ${gap}px`, textTransform: "uppercase", letterSpacing: 1, fontFamily: `'${fonts.primary}', sans-serif`, display: "flex", alignItems: "center", gap: 6 }}>{headingIcon}{label}</p>;
  // Editor only: an empty section shows what to add. The public card leaves an empty section out.
  const addHint = (label: string) => (
    <div data-editor-hint style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 84,
      border: `1.5px dashed ${palette.primary}66`, borderRadius: radii.button, color: ink.primary,
      fontSize: 13, fontWeight: 600, padding: 12, textAlign: "center",
    }}>
      <ImagePlus style={{ width: 20, height: 20 }} aria-hidden />
      {label}
    </div>
  );

  switch (section.id) {
    case "hero":
      if (!c?.tagline) return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          <p style={{ fontSize: 13, fontWeight: 600, color: ink.primary, textAlign: "center", margin: 0, fontFamily: `'${fonts.primary}', sans-serif` }}>
            Add your headline
          </p>
        </CardSectionWrapper>
      );
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: ink.primary, margin: 0, fontFamily: `'${fonts.primary}', sans-serif` }}>{c.tagline}</p>
            {c.subtitle && <p style={{ fontSize: 12, color: ink.muted, margin: "4px 0 0" }}>{c.subtitle}</p>}
          </div>
        </CardSectionWrapper>
      );

    case "about":
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          {heading("About", 6)}
          <p style={{ fontSize: 13, lineHeight: 1.7, color: ink.secondary, margin: 0 }}>
            {c?.text || "Passionate professional dedicated to delivering exceptional results."}
          </p>
        </CardSectionWrapper>
      );

    case "video_intro": {
      const videoUrl = c?.videoUrl;
      if (!videoUrl) return null;
      return (
        <div>
          {heading(c?.videoHeading || "Watch", 6)}
          <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
            <div style={{ borderRadius: radii.button, overflow: "hidden", aspectRatio: "16/9", background: `${palette.secondary}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Play style={{ width: 24, height: 24, color: ink.primary, opacity: 0.5 }} />
            </div>
            {c?.videoCaption && (
              <p style={{ fontSize: 11, color: ink.muted, margin: "6px 0 0", textAlign: "center" }}>{c.videoCaption}</p>
            )}
          </CardSectionWrapper>
        </div>
      );
    }

    case "services": {
      const items = c?.items as { name: string; description?: string; price?: string }[] | undefined;
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          {heading("Services", 8)}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {items?.length ? items.map((item, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", borderRadius: radii.button, background: `${palette.primary}06` }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 500, color: ink.primary }}>{item.name || "Untitled"}</span>
                  {item.description && <p style={{ fontSize: 11, color: ink.muted, margin: "2px 0 0" }}>{item.description}</p>}
                </div>
                {item.price && <span style={{ fontSize: 12, color: ink.secondary, fontWeight: 500 }}>{item.price}</span>}
              </div>
            )) : (
              <p style={{ fontSize: 12, color: ink.muted, textAlign: "center" }}>Add your services</p>
            )}
          </div>
        </CardSectionWrapper>
      );
    }

    case "testimonials": {
      const testimonials = c?.testimonials as { name: string; text: string; role?: string }[] | undefined;
      return (
        <div>
          {heading("Testimonials", 6)}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {testimonials?.length ? testimonials.map((t, i) => (
              <CardSectionWrapper key={i} theme={theme} index={index + i} metallicEffect={metallicEffect}>
                <div style={{ display: "flex", gap: 2, marginBottom: 6 }}>
                  {[...Array(5)].map((_, j) => (
                    <Star key={j} style={{ width: 12, height: 12, fill: "#f59e0b", color: "#f59e0b" }} />
                  ))}
                </div>
                <p style={{ fontSize: 12, fontStyle: "italic", color: ink.secondary, margin: 0, lineHeight: 1.6 }}>"{t.text}"</p>
                <p style={{ fontSize: 11, color: ink.muted, margin: "6px 0 0" }}>— {t.name}{t.role ? `, ${t.role}` : ""}</p>
              </CardSectionWrapper>
            )) : (
              <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
                <p style={{ fontSize: 12, color: ink.muted, margin: 0, textAlign: "center" }}>No reviews yet. Reviews you add will show here.</p>
              </CardSectionWrapper>
            )}
          </div>
        </div>
      );
    }

    case "gallery": {
      const images = c?.images as { url: string; caption?: string }[] | undefined;
      return (
        <div>
          {heading("Gallery", 6)}
          {images?.length ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, borderRadius: radii.button, overflow: "hidden" }}>
              {images.slice(0, 6).map((img, i) => (
                <img key={i} src={img.url} alt={img.caption || ""} style={{ width: "100%", height: 60, objectFit: "cover" }} />
              ))}
            </div>
          ) : (
            addHint("Add photos")
          )}
        </div>
      );
    }

    case "social": {
      const links = (c?.links as { platform: string; url: string }[] | undefined) ?? [];
      return (
        <div>
          {heading("Connect", 6)}
          {links.some((link) => link.url)
            ? <CardSocialLinks theme={theme} links={links} iconsOnly={socialIconsOnly} buttonColor={socialBtnColor} buttonStyle={socialBtnStyle} />
            : addHint("Add social links")}
        </div>
      );
    }

    case "contact":
      return (
        <div>
          {heading(c?.heading || "Get in Touch", 6)}
          {c?.description && <p style={{ fontSize: 12, color: ink.secondary, margin: "0 0 8px", lineHeight: 1.5 }}>{c.description}</p>}
          <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {["Your name *", "Phone number", "Email", "Message"].map((ph, i) => (
                <div key={i} style={{
                  padding: "8px 12px", borderRadius: radii.button,
                  border: `1px solid ${palette.secondary}30`, fontSize: 12,
                  color: ink.muted, fontFamily: `'${fonts.secondary}', sans-serif`,
                }}>{ph}</div>
              ))}
              {/* The same button the public card draws, so its style, size and shape settings show here too. */}
              <CardButton theme={theme} fullWidth metallicEffect={metallicEffect}>
                <Send className="h-4 w-4" />
                <span>Send Message</span>
              </CardButton>
            </div>
          </CardSectionWrapper>
        </div>
      );

    case "booking":
      return (
        <CardButton theme={theme} fullWidth metallicEffect={metallicEffect}>
          <Calendar className="h-4 w-4" />
          <span>{c?.bookingHeading || "Book an Appointment"}</span>
        </CardButton>
      );

    case "quote_request":
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          {heading("Quote Request", 6)}
          <p style={{ fontSize: 12, color: ink.muted, textAlign: "center" }}>Clients can request a custom quote</p>
        </CardSectionWrapper>
      );

    case "quote_calculator":
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          {heading(c?.heading || "Instant Quote", 6)}
          <p style={{ fontSize: 12, color: ink.muted, textAlign: "center" }}>
            {getSavedCalcPreset(c) ? "Interactive pricing calculator" : "Not shown on your card until you add your own prices."}
          </p>
        </CardSectionWrapper>
      );

    case "projects":
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          {heading(c?.heading || "Our Work", 6)}
          {(c?.items as any[] | undefined)?.length
            ? <p style={{ fontSize: 12, color: ink.muted, textAlign: "center" }}>{(c!.items as any[]).length} before and after {(c!.items as any[]).length === 1 ? "project" : "projects"}</p>
            : addHint("Add before and after photos")}
        </CardSectionWrapper>
      );

    default:
      return (
        <CardSectionWrapper theme={theme} index={index} metallicEffect={metallicEffect}>
          <p style={{ fontSize: 12, color: ink.muted, textAlign: "center" }}>{section.label} Section</p>
        </CardSectionWrapper>
      );
  }
}

/** The pro passed a verification check (anything above the basic level). */
export const isVerifiedLevel = (level: unknown): boolean => level === "verified" || level === "pro_verified";

export default function CardBuilderPreview({
  brandLogo = null,
  photoQuoteTheme,
  profile, previewTheme, currentThemeOverrides, sections,
  coverUrl, coverOffsetY, coverFlipX, coverHeight, avatarUrl, avatarBgColor, avatarRotation,
  logoUrl, logoFrostedBg, logoPosition, logoSize, logoOpacity, logoPadding, logoNameGap = 8, logoVerticalAlign = "center", logoGlow = false, onEditLogo, onOpenTrust,
  ctaConfig, ctaIconsOnly, editName, editCompany, displayJobTitle,
  boldLastName, uppercaseName, nameLetterSpacing, nameFontWeight, firstNameFontWeight, nameItalic, nameFontSize, subtitleFontSize, subtitleItalic, subtitleSpacing, showCompany = true, companyColor, nameLineHeight, nameTextStroke, nameTextStrokeWidth, onAvatarChange, setEditingSection,
  identityPosition, onIdentityPositionChange,
  logoCustomPosition, onLogoCustomPositionChange,
  previewDevice: externalDevice, hideToolbar, cardFrame = "full", frameBackdrop = "tint",
  frameless = false, onHeaderTap, onEditText, activeSectionId,
  repositionMode = false, hoverHints = false, scale = 1, lookChangeRef, templateText, templateSettings,
  socialIconsOnly = true, socialBtnColor = "", socialBtnStyle = "auto", showSectionIcons = false,
}: Props) {
  const calm = !!useReducedMotion();

  // Load the card's fonts, the same way the public card does, so both show the same type.
  const v2 = templateForLayout(previewTheme.header.layout);
  const fontsUrl = getGoogleFontsUrl({ fontPrimary: previewTheme.fonts.primary, fontSecondary: previewTheme.fonts.secondary }, { ...(previewTheme.fonts as any), extraFont: v2?.extraFont });
  useEffect(() => {
    if (!fontsUrl || document.querySelector(`link[href="${fontsUrl}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = fontsUrl;
    document.head.appendChild(link);
  }, [fontsUrl]);

  const templateHero = isTemplateHeaderLayout(previewTheme.header.layout);
  const bookingOn = sections.some((sec) => sec.id === "booking" && sec.enabled);
  const { data: ownHours } = useAvailability();
  const nextSlots = useNextBookingSlots(profile?.handle, (previewTheme.header.layout === "compact" || !!v2?.needs?.slots) && bookingOn, ownHours as any[] | undefined, v2?.needs?.slotsSameDay ? 6 : 3, !!v2 && !v2.needs?.slotsSameDay);
  // Premium templates: the skin that draws everything under the top of the card, as on the public card.
  const skin = skinLook(previewTheme);
  const picks = useBookingPicks(profile?.handle, !!skin && bookingOn, ownHours as any[] | undefined, 5);
  // The Trust panel, answered by the server exactly as it is for the public card.
  const cardTrust = useCardTrust(profile?.id, !!skin);
  const hoursLine = useTemplateHours(profile?.handle, !!v2?.needs?.hours || !!skin, ownHours as any[] | undefined);
  // Sections the template draws itself are part of the top of the card, not the list under it.
  const ownedByTemplate = (id: string) => !!v2?.owns?.includes(id);

  // ── The part of the card that just changed glows once, after the pro pauses ──
  const signatures: Record<string, string> = {
    hero: JSON.stringify([
      editName ?? profile?.name, editCompany ?? profile?.company, displayJobTitle, profile?.city,
      ctaConfig, ctaIconsOnly, avatarUrl, coverUrl, logoUrl,
      boldLastName, uppercaseName, nameLetterSpacing, nameFontWeight, firstNameFontWeight, nameItalic,
      nameFontSize, subtitleFontSize, subtitleItalic, subtitleSpacing, showCompany, companyColor, nameLineHeight,
    ]),
  };
  for (const sec of sections) if (sec.enabled) signatures[`s:${sec.id}`] = JSON.stringify(sec.content ?? null);
  const { glow, clearGlow } = useEditGlow(signatures);
  const [lookN, setLookN] = useState(0);

  // ── A new preset or template: the old look goes at once and the new one fades in (about 170ms). ──
  // The two are never on screen together, so their text cannot overlap. With reduced motion it is an instant swap.
  const cardRef = useRef<HTMLDivElement>(null);
  const lookFade = useRef<{ stop: () => void } | null>(null);
  useEffect(() => {
    if (!lookChangeRef) return;
    lookChangeRef.current = () => {
      const el = cardRef.current;
      setLookN((n) => n + 1);
      if (calm || !el) return;
      lookFade.current?.stop();
      lookFade.current = animate(el, { opacity: [0, 1] }, { duration: 0.17, ease: "easeOut" });
    };
    return () => { lookChangeRef.current = null; };
  }, [lookChangeRef, calm]);

  // The same rule the public card uses, so the frame and the page behind it match exactly.
  const pageLook = cardPageLook(previewTheme, { card_frame: cardFrame, card_frame_backdrop: frameBackdrop, gradientBg: currentThemeOverrides.gradientBg }, { coverUrl });
  const framed = pageLook.frame === "framed";

  const [internalDevice, setInternalDevice] = useState<"phone" | "tablet">("phone");
  const previewDevice = externalDevice ?? internalDevice;
  const setPreviewDevice = setInternalDevice;

  // Read live duty status reactively from the canonical query
  const qc = useQueryClient();
  const { data: dutyData } = useQuery({
    queryKey: ["estimate-duty-status"],
    queryFn: () => qc.getQueryData(["estimate-duty-status"]) ?? null,
    enabled: false, // Don't fetch — just subscribe to existing cache
  });
  const liveIsOnDuty = (dutyData as any)?.is_on_duty ?? false;
  const activeRing = "ring-2 ring-primary ring-offset-2 ring-offset-background rounded-xl";
  const hoverRing = hoverHints ? "hover:ring-1 hover:ring-primary hover:ring-offset-2 hover:ring-offset-background rounded-xl" : "";
  const hintChip = (label: string, on: boolean, inside = false) => hoverHints ? (
    <span
      aria-hidden
      className={`pointer-events-none absolute ${inside ? "top-2 left-2" : "-top-2.5 left-2"} z-20 max-w-[80%] truncate rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground shadow-sm transition-opacity ${
        on ? "opacity-100" : "opacity-0 group-hover/part:opacity-100 group-focus-visible/part:opacity-100"
      }`}
    >
      {label}
    </span>
  ) : null;
  const tapKey = (run: () => void) => (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(); }
  };

  // ── Reposition: drag the photo or the logo, or move them with the arrow keys ──
  // While dragging, the position lives here; it is saved once, when the drag ends.
  const [liveAvatar, setLiveAvatar] = useState<{ x: number; y: number } | null>(null);
  const [liveLogo, setLiveLogo] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ kind: "avatar" | "logo"; x: number; y: number; posX: number; posY: number; w: number; h: number } | null>(null);
  const savedAvatar = clampAvatarOffset(identityPosition) ?? { x: 0, y: 0 };

  /** Where the logo is now, as a percentage of the cover, even before it was ever moved. */
  const logoStart = (el: HTMLElement) => {
    const cover = el.closest<HTMLElement>("[data-card-cover]");
    if (!cover) return null;
    const c = cover.getBoundingClientRect();
    if (!c.width || !c.height) return null;
    const l = el.getBoundingClientRect();
    const pos = logoCustomPosition ?? { x: ((l.left - c.left) / c.width) * 100, y: ((l.top - c.top) / c.height) * 100 };
    return { pos, w: c.width, h: c.height };
  };

  const startDrag = (kind: "avatar" | "logo") => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (kind === "avatar") {
      drag.current = { kind, x: e.clientX, y: e.clientY, posX: savedAvatar.x, posY: savedAvatar.y, w: 1, h: 1 };
    } else {
      const start = logoStart(e.currentTarget);
      if (!start) return;
      drag.current = { kind, x: e.clientX, y: e.clientY, posX: start.pos.x, posY: start.pos.y, w: start.w, h: start.h };
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / (d.kind === "avatar" ? scale : 1);
    const dy = (e.clientY - d.y) / (d.kind === "avatar" ? scale : 1);
    if (d.kind === "avatar") setLiveAvatar(clampAvatarOffset({ x: d.posX + dx, y: d.posY + dy }) ?? { x: 0, y: 0 });
    else setLiveLogo(clampLogoPosition({ x: d.posX + (dx / d.w) * 100, y: d.posY + (dy / d.h) * 100 }));
  };
  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === "avatar" && liveAvatar) onIdentityPositionChange?.(clampAvatarOffset(liveAvatar));
    if (d.kind === "logo" && liveLogo) onLogoCustomPositionChange?.(liveLogo);
    setLiveAvatar(null);
    setLiveLogo(null);
  };
  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const nudgeKey = (kind: "avatar" | "logo") => (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dir = ARROWS[e.key];
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    if (kind === "avatar") {
      const step = e.shiftKey ? 16 : 4;
      onIdentityPositionChange?.(clampAvatarOffset({ x: savedAvatar.x + dir[0] * step, y: savedAvatar.y + dir[1] * step }));
    } else {
      const start = logoStart(e.currentTarget);
      if (!start) return;
      const step = e.shiftKey ? 5 : 1;
      onLogoCustomPositionChange?.(clampLogoPosition({ x: start.pos.x + dir[0] * step, y: start.pos.y + dir[1] * step }));
    }
  };
  const handleProps = (kind: "avatar" | "logo", can: boolean): React.HTMLAttributes<HTMLDivElement> | undefined =>
    repositionMode && can ? {
      role: "button",
      tabIndex: 0,
      "aria-label": kind === "avatar" ? "Move photo. Drag it, or use the arrow keys." : "Move logo. Drag it, or use the arrow keys.",
      title: kind === "avatar" ? "Drag to move your photo" : "Drag to move your logo",
      className: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
      onPointerDown: startDrag(kind),
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onKeyDown: nudgeKey(kind),
      onClick: (e) => e.stopPropagation(),
      style: {
        cursor: "grab", touchAction: "none", userSelect: "none", pointerEvents: "auto",
        outline: "2px dashed hsl(var(--primary))", outlineOffset: 3,
        ...(kind === "avatar" ? { zIndex: 5, borderRadius: 12 } : {}),
      },
    } : undefined;

  const logoPx = logoSize === "small" ? 36 : logoSize === "xl" ? 80 : logoSize === "xxl" ? 100 : logoSize === "large" ? 64 : 48;
  const posMap: Record<string, string> = {
    "top-left": "top-2 left-2", "top-right": "top-2 right-2",
    "bottom-left": "bottom-2 left-2", "bottom-right": "bottom-2 right-2",
  };

  return (
    <BrandLogoProvider brand={brandLogo}>
      {/* Toolbar — hidden when parent controls device */}
      {!hideToolbar && !frameless && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
            {(["phone", "tablet"] as const).map((d) => (
              <button key={d} onClick={() => setPreviewDevice(d)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  previewDevice === d ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {d === "phone" ? <Smartphone className="h-3.5 w-3.5" /> : <Tablet className="h-3.5 w-3.5" />}
                {d.charAt(0).toUpperCase() + d.slice(1)}
              </button>
            ))}
          </div>
          {profile?.handle && (
            <Button variant="outline" size="sm" asChild className="gap-2">
              <a href={`/${profile.handle}`} target="_blank" rel="noreferrer">
                <Eye className="h-4 w-4" /> Preview as Visitor
              </a>
            </Button>
          )}
        </div>
      )}
      {/* Device Frame */}
      <div className={frameless ? "" : "flex items-start justify-center py-4 transition-all duration-300"}>
        <div className={frameless ? "relative mx-auto w-full max-w-md" : `relative mx-auto transition-all duration-300 ${previewDevice === "phone" ? "w-[300px]" : "w-[500px]"}`}>
          {!frameless && previewDevice === "phone" && <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30 w-[120px] h-[26px] bg-foreground/90 rounded-b-2xl" />}
          {!frameless && previewDevice === "tablet" && <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 w-[8px] h-[8px] bg-foreground/40 rounded-full" />}
          <div data-device-frame className={frameless ? "" : `card-device-frame border-[6px] border-foreground/90 bg-foreground/90 overflow-hidden transition-all duration-300 ${
            previewDevice === "phone" ? "rounded-[2.5rem]" : "rounded-[1.5rem]"
          }`}>
            <div data-card-page data-frame-mode={pageLook.frame} style={pageLook.page} className={frameless ? "relative overflow-hidden" : `overflow-hidden relative pb-6 transition-all duration-300 ${
              previewDevice === "phone" ? "rounded-[2rem]" : "rounded-[1rem]"
            }`}>
              {pageLook.cover && (
                <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div className="absolute -inset-10 bg-cover bg-center" style={{ backgroundImage: `url("${pageLook.cover}")`, filter: "blur(22px) brightness(0.45)" }} />
                </div>
              )}
              <div className={frameless ? "hidden" : `absolute bottom-1.5 left-1/2 -translate-x-1/2 z-30 h-[4px] rounded-full bg-foreground/30 ${
                previewDevice === "phone" ? "w-[100px]" : "w-[140px]"
              }`} />
              <div className={frameless ? "relative" : "relative lg:max-h-[calc(100vh-10rem)] overflow-y-auto scroll-smooth snap-y snap-proximity"}
                style={framed ? { padding: frameless ? "32px 16px" : previewDevice === "phone" ? "36px 12px 20px" : "28px 28px 20px" } : undefined}>
                <div ref={cardRef} className="relative theme-transition card-inks card-shell"
                  onClickCapture={onEditText && !repositionMode ? (e) => {
                    // The name and the headings open the Text settings, ahead of the part they sit in.
                    const hit = (e.target as HTMLElement).closest?.("h1, [data-v2-name], [data-card-heading], [data-v2-heading]");
                    if (!hit || (e.target as HTMLElement).closest("button, a, input, [data-editor-hint]")) return;
                    e.preventDefault(); e.stopPropagation();
                    onEditText(hit.matches("h1, [data-v2-name]") ? "name" : "heading");
                  } : undefined}
                  style={{
                  background: currentThemeOverrides.gradientBg?.enabled
                    ? `linear-gradient(${currentThemeOverrides.gradientBg.direction}, ${previewTheme.palette.background}, ${currentThemeOverrides.gradientBg.color2})`
                    : previewTheme.palette.background,
                  ...(v2PageBackground(previewTheme) ?? {}),
                  ...(inkVars(cardInkOf(previewTheme)) as React.CSSProperties),
                  ...(framed
                    ? { borderRadius: previewTheme.radii.card, boxShadow: previewTheme.shadows.card, overflow: "hidden", maxWidth: 440, marginLeft: "auto", marginRight: "auto" }
                    : pageLook.card),
                  ...(skin ? { background: skin.bg, backgroundImage: "none" } : {}),
                }}>
                  {currentThemeOverrides.bgPattern?.type && currentThemeOverrides.bgPattern.type !== "none" && (
                    <div
                      className={`absolute inset-0 pointer-events-none ${(currentThemeOverrides.bgPattern as any).coverage === "gaps" ? "z-[0]" : "z-[1]"}`}
                      style={{
                        opacity: currentThemeOverrides.bgPattern.opacity,
                        backgroundImage: getPatternSvg(currentThemeOverrides.bgPattern.type, currentThemeOverrides.bgPattern.color || previewTheme.palette.secondary),
                        backgroundSize: currentThemeOverrides.bgPattern.type === "noise" ? "200px 200px" : `${currentThemeOverrides.bgPattern.scale ?? 20}px ${currentThemeOverrides.bgPattern.scale ?? 20}px`,
                      }}
                    />
                  )}

                  {/* Top Section — shadowed tile matching other sections */}
                  <div
                    className={`group/part ${v2 ? "" : "px-5 pt-5"} relative z-[2] ${onHeaderTap ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset" : ""}`}
                    data-card-header
                    {...(onHeaderTap ? { role: "button", tabIndex: 0, "aria-label": "Edit name, photo and buttons", onClick: onHeaderTap, onKeyDown: tapKey(onHeaderTap) } : {})}
                  >
                  <div className={`relative ${onHeaderTap && activeSectionId === "hero" ? activeRing : onHeaderTap ? hoverRing : ""}`}>
                  {/* Inside the box, so the phone notch never covers it */}
                  {onHeaderTap && hintChip("Name, photo and buttons", activeSectionId === "hero", true)}
                  {glow?.id === "hero" && <EditGlow key={glow.n} n={glow.n} onDone={clearGlow} className="inset-0 rounded-xl" />}
                  {v2 ? (
                    <CardTemplateV2
                      key={previewTheme.header.layout}
                      theme={previewTheme}
                      name={(editName ?? profile?.name) || "Your Name"}
                      profession={displayJobTitle}
                      company={showCompany ? (editCompany ?? profile?.company) : null}
                      city={profile?.city}
                      avatarUrl={avatarUrl}
                      coverUrl={coverUrl}
                      coverOffsetY={coverOffsetY}
                      coverFlipX={coverFlipX}
                      isOnDuty={liveIsOnDuty}
                      verified={isVerifiedLevel(profile?.verification_level)}
                      actions={ctaConfig.filter((c) => c.enabled && (c.id !== "book" || bookingOn))}
                      sections={sections}
                      canBook={bookingOn && !!(ownHours as any[] | undefined)?.length}
                      slots={nextSlots}
                      picks={picks}
                      hours={hoursLine}
                      text={templateText}
                      settings={templateSettings}
                      logoUrl={logoUrl}
                      logo={{ position: logoPosition as any, size: logoSize as any, opacity: logoOpacity, frosted: logoFrostedBg, glow: logoGlow }}
                      onEditLogo={onEditLogo}
                      cardUrl={profile?.handle ? `${window.location.origin}/${profile.handle}` : null}
                      wallet={walletButtonsFor(navigator.userAgent)}
                      editor
                      onEditPart={setEditingSection}
                      activePart={activeSectionId}
                    />
                  ) : templateHero ? (
                    <CardTemplateHero
                      key={previewTheme.header.layout}
                      theme={previewTheme}
                      name={(editName ?? profile?.name) || "Your Name"}
                      profession={displayJobTitle}
                      company={(editCompany ?? profile?.company) ?? undefined}
                      showCompany={showCompany}
                      city={profile?.city}
                      avatarUrl={avatarUrl}
                      coverUrl={coverUrl}
                      coverOffsetY={coverOffsetY}
                      coverFlipX={coverFlipX}
                      logoUrl={logoUrl}
                      logo={{ position: logoPosition as any, size: logoSize as any, opacity: logoOpacity, frosted: logoFrostedBg, glow: logoGlow }}
                      onEditLogo={onEditLogo}
                      uppercaseName={previewTheme.fonts.nameTransform === "uppercase"}
                      nameItalic={previewTheme.fonts.nameItalic === true}
                      nameFontSize={previewTheme.fonts.nameFontSize ?? null}
                      nameFontWeight={previewTheme.fonts.nameFontWeight ?? 700}
                      nameLetterSpacing={previewTheme.fonts.nameLetterSpacing ?? 0}
                      isAvailable={liveIsOnDuty}
                      actions={ctaConfig.filter((c) => c.enabled && (c.id !== "book" || bookingOn))}
                      iconsOnly={ctaIconsOnly}
                      photos={templatePhotos(sections)}
                      services={templateServiceNames(sections)}
                      bookingOn={bookingOn}
                      slots={nextSlots}
                      editor
                    />
                  ) : (
                  <CardSectionWrapper theme={previewTheme} index={0} metallicEffect={currentThemeOverrides.metallicEffect} className="overflow-hidden">
                    <div style={{ margin: `-${previewTheme.spacing.inner}px`, marginBottom: 0 }}>
                      <CardHeader
                        heroBackground={(currentThemeOverrides as any).heroBackgroundId
                          ? getHeroBackgroundById((currentThemeOverrides as any).heroBackgroundId) ?? null
                          : !coverUrl ? getHeroBackgroundForProfession((profile as any)?.professions?.name ?? profile?.company ?? "Professional") : null}
                        theme={previewTheme}
                        name={(editName ?? profile?.name) || "Your Name"}
                        boldLastName={boldLastName}
                        uppercaseName={previewTheme.fonts.nameTransform === "uppercase"}
                        nameLetterSpacing={previewTheme.fonts.nameLetterSpacing ?? 0}
                        nameFontWeight={previewTheme.fonts.nameFontWeight ?? 700}
                        firstNameFontWeight={firstNameFontWeight}
                        nameItalic={previewTheme.fonts.nameItalic === true}
                        nameFontSize={previewTheme.fonts.nameFontSize ?? null}
                        nameLineHeight={nameLineHeight}
                        nameTextStroke={nameTextStroke}
                        nameTextStrokeWidth={nameTextStrokeWidth}
                        subtitleFontSize={subtitleFontSize}
                        subtitleItalic={subtitleItalic}
                        subtitleSpacing={subtitleSpacing}
                        showCompany={showCompany}
                        companyColor={companyColor}
                        profession={displayJobTitle}
                        company={(editCompany ?? profile?.company) ?? undefined}
                        avatarUrl={avatarUrl}
                        coverUrl={coverUrl}
                        avatarBgColor={avatarBgColor}
                        avatarRotation={avatarRotation}
                        avatarBorderWidth={(previewTheme.header as any).avatarBorderWidth ?? 3}
                        avatarSize={(previewTheme.header as any).avatarSize ?? 80}
                        coverOffsetY={coverOffsetY}
                        coverFlipX={coverFlipX}
                        coverHeight={coverHeight}
                        logoUrl={logoUrl}
                        logoFrostedBg={logoFrostedBg}
                        logoPosition={logoPosition as any}
                        logoSize={logoSize as any}
                        logoOpacity={logoOpacity}
                        logoPadding={logoPadding}
                        logoNameGap={logoNameGap}
                        logoVerticalAlign={logoVerticalAlign}
                        logoCustomPosition={liveLogo ?? logoCustomPosition}
                        avatarOffset={liveAvatar ?? identityPosition}
                        avatarHandleProps={handleProps("avatar", !!onIdentityPositionChange)}
                        logoHandleProps={handleProps("logo", !!onLogoCustomPositionChange)}
                        metallicEffect={currentThemeOverrides.metallicEffect}
                        verificationLevel={profile?.verification_level as any}
                        isAvailable={liveIsOnDuty}
                      />
                    </div>

                    {/* Location tag */}
                    {profile?.city && (
                      <div style={{ display: "flex", alignItems: "center", gap: 4, color: cardInkOf(previewTheme).muted, fontSize: 12, marginTop: 8, padding: "0 4px" }}>
                        <MapPin style={{ width: 12, height: 12 }} />
                        {profile.city}
                      </div>
                    )}

                      {/* CTA Buttons — matching template example style */}
                      {(() => {
                        const enabledCtas = ctaConfig.filter(c => c.enabled);

                        if (previewTheme.button.layout) {
                          return enabledCtas.length ? (
                            <div style={{ padding: "0 4px", marginTop: 12 }}>
                              <CardActions theme={previewTheme} actions={enabledCtas} iconsOnly={ctaIconsOnly} />
                            </div>
                          ) : null;
                        }

                        if (ctaIconsOnly) {
                          return (
                            <div className="flex items-center justify-center gap-2.5 mt-3 px-1 pb-2">
                              {enabledCtas.map(c => (
                                <button key={c.id} className="h-9 w-9 rounded-full flex items-center justify-center transition-colors"
                                  style={{
                                    background: c.isPrimary ? previewTheme.palette.primary : "transparent",
                                    color: c.isPrimary ? cardInkOf(previewTheme).onPrimary : cardInkOf(previewTheme).primary,
                                    border: c.isPrimary ? "none" : `1.5px solid ${previewTheme.palette.primary}40`,
                                  }} title={c.label}
                                >{CTA_ICON_MAP[c.id]}</button>
                              ))}
                            </div>
                          );
                        }
                        return (
                          <div className="flex gap-1.5 mt-3 px-1 pb-2">
                            {enabledCtas.map(c => (
                              <button key={c.id} className="flex-1 transition-colors"
                                style={{
                                  // Same measures as the public card's buttons.
                                  padding: "10px 12px", borderRadius: previewTheme.radii.button, border: "none",
                                  fontWeight: previewTheme.fonts.buttonFontWeight ?? 700, fontSize: 12, fontFamily: `'${previewTheme.fonts.buttonFont || previewTheme.fonts.secondary}', sans-serif`,
                                  background: c.isPrimary ? previewTheme.palette.primary : `${previewTheme.palette.primary}10`,
                                  color: c.isPrimary ? cardInkOf(previewTheme).onPrimary : cardInkOf(previewTheme).primary,
                                }}>
                                {c.label}
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                  </CardSectionWrapper>
                  )}
                  </div>
                  </div>

                  {skin ? (
                    <div className="relative z-[2]">
                      <CardSkin
                        key={`${previewTheme.header.layout}:${lookN}`}
                        logoUrl={logoUrl}
                        theme={previewTheme}
                        name={(editName ?? profile?.name) || "Your Name"}
                        company={showCompany ? (editCompany ?? profile?.company) : null}
                        city={profile?.city}
                        verified={isVerifiedLevel(profile?.verification_level)}
                        sections={sections}
                        actions={ctaConfig.filter((c) => c.enabled && (c.id !== "book" || bookingOn))}
                        hours={hoursLine}
                        picks={picks}
                        canBook={bookingOn && !!(ownHours as any[] | undefined)?.length}
                        trust={cardTrust.available ? cardTrust.tiles : null}
                        onTrust={onOpenTrust}
                        photoQuote={photoQuoteSettingsOf(photoQuoteTheme).enabled
                          ? <PhotoQuote preview hideHeading theme={skinEmbedTheme(previewTheme, skin)} cardId="" business={(editCompany ?? profile?.company) || "Your business"} themeJson={photoQuoteTheme} services={[]} />
                          : undefined}
                        photoQuoteHeading={photoQuoteSettingsOf(photoQuoteTheme).heading}
                        editor
                        slots={{
                          quote_calculator: sections.some((x) => x.id === "quote_calculator" && x.enabled)
                            ? <p className="sk-p" style={{ margin: 0 }}>{getSavedCalcPreset(sections.find((x) => x.id === "quote_calculator")?.content) ? "Interactive pricing calculator" : "Not shown on your card until you add your own prices."}</p>
                            : undefined,
                          video_intro: sections.find((x) => x.id === "video_intro" && x.enabled)?.content?.videoUrl
                            ? <div style={{ aspectRatio: "16/9", display: "flex", alignItems: "center", justifyContent: "center" }}><Play style={{ width: 28, height: 28, opacity: 0.7 }} aria-hidden /></div>
                            : undefined,
                          projects: (sections.find((x) => x.id === "projects" && x.enabled)?.content?.items as any[] | undefined)?.length
                            ? <p className="sk-p" style={{ margin: 0 }}>{(sections.find((x) => x.id === "projects")!.content!.items as any[]).length} before and after {(sections.find((x) => x.id === "projects")!.content!.items as any[]).length === 1 ? "project" : "projects"}</p>
                            : undefined,
                        }}
                        wrap={(sid, node) => {
                          const label = sid === "quote_calculator" ? "Instant Quote" : sections.find((x) => x.id === sid)?.label ?? sid;
                          const on = activeSectionId === sid;
                          return (
                            <div
                              data-card-section={sid}
                              role="button"
                              tabIndex={0}
                              aria-label={`Edit ${label}`}
                              className={`scroll-mt-3 cursor-pointer group/part relative focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${on ? "outline outline-2 -outline-offset-2 outline-primary" : hoverHints ? "hover:outline hover:outline-1 hover:-outline-offset-2 hover:outline-primary" : ""}`}
                              onClick={() => setEditingSection(sid)}
                              onKeyDown={tapKey(() => setEditingSection(sid))}
                            >
                              {hintChip(label, on, true)}
                              {glow?.id === `s:${sid}` && <EditGlow key={glow.n} n={glow.n} onDone={clearGlow} className="inset-0" />}
                              {node}
                            </div>
                          );
                        }}
                      />
                    </div>
                  ) : (
                  <div className="px-5 pb-5 relative z-[2]">
                    {/* Section Previews — themed to match public card */}
                    {/* Switching a section on or off unfolds or folds it, instead of popping */}
                    {/* A new look redraws the list at once: sections the old template showed do not linger while they fold away. */}
                    <AnimatePresence key={lookN} initial={false}>
                    {sections.filter((s) => s.enabled && !(s.id === "hero" && v2) && !ownedByTemplate(s.id)).map((section, idx) => (
                      <FoldAway key={section.id} className="pt-4">
                      <div
                        data-card-section={section.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Edit ${section.id === "quote_calculator" ? "Instant Quote" : section.label}`}
                        className={`scroll-mt-3 cursor-pointer group/part relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-xl ${activeSectionId === section.id ? activeRing : hoverRing}`}
                        onClick={() => setEditingSection(section.id)}
                        onKeyDown={tapKey(() => setEditingSection(section.id))}
                      >
                        {hintChip(section.id === "quote_calculator" ? "Instant Quote" : section.label, activeSectionId === section.id)}
                        {glow?.id === `s:${section.id}` && <EditGlow key={glow.n} n={glow.n} onDone={clearGlow} />}
                        <ThemedSectionPreview
                          section={section}
                          theme={previewTheme}
                          metallicEffect={currentThemeOverrides.metallicEffect}
                          index={idx}
                          socialIconsOnly={socialIconsOnly}
                          showSectionIcons={showSectionIcons}
                          socialBtnColor={socialBtnColor}
                          socialBtnStyle={socialBtnStyle}
                        />
                      </div>
                      </FoldAway>
                    ))}
                    </AnimatePresence>

                    {/* Scan to Save preview */}
                    {(currentThemeOverrides as any).scanToSave !== false && (() => {
                      // Check if scan_to_save is enabled via the theme overrides passed from the card
                      const themeJson = (profile as any)?.__card_theme_json;
                      const scanEnabled = themeJson?.scan_to_save === true;
                      if (!scanEnabled) return null;
                      return (
                        <div className="mt-4">
                          <CardSectionWrapper theme={previewTheme} index={sections.filter(s => s.enabled).length} metallicEffect={currentThemeOverrides.metallicEffect}>
                            <p style={{ fontSize: 11, fontWeight: 600, color: cardInkOf(previewTheme).primary, margin: "0 0 8px", textTransform: "uppercase", letterSpacing: 1, fontFamily: `'${previewTheme.fonts.primary}', sans-serif` }}>
                              Scan Your Card
                            </p>
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "8px 0" }}>
                              <div style={{
                                width: 80, height: 80, borderRadius: 8,
                                border: `2px solid ${previewTheme.palette.primary}30`,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                background: `${previewTheme.palette.primary}08`,
                              }}>
                                <QrCode style={{ width: 40, height: 40, color: cardInkOf(previewTheme).primary }} />
                              </div>
                              <p style={{ fontSize: 11, color: cardInkOf(previewTheme).muted, textAlign: "center" }}>
                                Scan to save contact info
                              </p>
                            </div>
                          </CardSectionWrapper>
                        </div>
                      );
                    })()}

                    {/* The same line every public card carries, on every plan */}
                    <PoweredByFooter
                      className="mt-4"
                      backgrounds={[previewTheme.palette.background, currentThemeOverrides.gradientBg?.enabled ? currentThemeOverrides.gradientBg.color2 : null]}
                    />
                  </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </BrandLogoProvider>
  );
}

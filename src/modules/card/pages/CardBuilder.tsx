import CardTemplateChooser from "@/modules/card/components/CardTemplateChooser";
import StylePresetSelector, { STYLE_PRESETS, type StylePreset } from "@/modules/card/components/StylePresetSelector";
import { activeStylePresetId, paletteFields, pickPresetFields, stylePresetFields, toHex6 } from "@/lib/cardLook";
import {
  Palette, Pencil, Camera, Globe, Layers, Sliders, LayoutTemplate,
  Sparkles, Loader2, MousePointerClick, Crown, Plus, Eye, Smartphone,
  Trash2, Type, ChevronDown, ChevronRight, ChevronLeft, Settings2, Download, Share2, Move, Tablet, X, RotateCcw, Video,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { shouldOfferCardScan } from "@/lib/cardScanOffer";
import BlockMarketplaceDialog from "@/modules/card/components/BlockMarketplaceDialog";
import { canAccessBlock, type MarketplaceBlock } from "@/lib/blockMarketplace";
import AIDesignAssistantDialog, { type AICardResult } from "@/modules/card/components/AIDesignAssistantDialog";
import ImproveMyCard, { analyzeCard, scoreCard } from "@/modules/card/components/ImproveMyCard";
import { TiltFrame, ScoreRing, CardCompleteCelebration, useCardCompleteOnce } from "@/modules/card/components/editorFx";
import { Button } from "@/components/ui/button";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import PhotoImportDialog, { type ImportedProject } from "@/modules/card/components/PhotoImportDialog";
import ContentImportDialog, { type ImportResult } from "@/modules/card/components/ContentImportDialog";
import CardPhotoTools from "@/modules/card/components/CardPhotoTools";
import { photoTemplateIdOf } from "@/lib/photoSizes";
import LogoUploader from "@/modules/card/components/LogoUploader";
import SectionEditor, { type SectionContent } from "@/modules/card/components/SectionEditor";
import CardAssistant from "@/modules/card/components/CardAssistant";
import CardThemeEditor from "@/modules/card/components/CardThemeEditor";
import CardTextPanel, { type TextPart } from "@/modules/card/components/CardTextPanel";
import { LEGACY_TEXT_KEYS, cardFontsOf, clearedLegacyText } from "@/lib/cardText";
import { OLDER_LAYOUT_LOGO } from "@/lib/cardLogo";
import { cardFrameOf, frameBackdropOf } from "@/lib/cardFrame";
import CardFrameSetting from "@/modules/card/components/CardFrameSetting";
import { SECTION_LABELS, activeWholeTemplateId as wornWholeTemplateId, getWholeTemplate as wholeTemplateById } from "@/lib/cardTemplates";
import CardBuilderHeader from "@/modules/card/components/CardBuilderHeader";
import CardSwitcher from "@/modules/card/components/CardSwitcher";
import { cardPath } from "@/lib/cardLimits";

import CardBuilderIdentity from "@/modules/card/components/CardBuilderIdentity";
import CardBuilderPreview from "@/modules/card/components/CardBuilderPreview";
import EditorBottomSheet from "@/modules/card/components/EditorBottomSheet";
import MobileSectionsList from "@/modules/card/components/MobileSectionsList";
import BuilderAISuggestions, { type SuggestionAction } from "@/modules/card/components/BuilderAISuggestions";
import BuilderSectionLibrary from "@/modules/card/components/BuilderSectionLibrary";
import TrustSectionRow from "@/modules/trust/components/TrustSectionRow";
import { skinForLayout } from "@/lib/cardSkins";
import { TRUST_SETTINGS_PATH } from "@/lib/trust";
import { useNavigate } from "react-router-dom";
import { TemplateCarousel, UpgradeTemplateSheet, TemplateTextFields, TemplateCoach, coachSeen, type TemplateCardData } from "@/modules/card/components/TemplatePicker";
import { isVerifiedLevel } from "@/modules/card/components/CardBuilderPreview";
import type { ImperativePanelHandle } from "react-resizable-panels";
import {
  getTemplate, getWholeTemplate, activeWholeTemplateId, hasCustomColours, buildTemplateLook,
  applyTemplateSections, applyLegacyTemplateSections, pickTemplateLookFields, suggestedTemplateIdsV2, isProTemplate, DOWNGRADE_FALLBACK_LIVE, templateForLayout, templateTextOf, templateStartingText, templateSettingsFor, withTemplateSettings, cardVideoOf, withCardVideo, isVideoTemplate,
} from "@/lib/cardTemplates";
import { isTemplateHeaderLayout, isV2HeaderLayout } from "@/lib/cardTokens";
import TemplateSettingsPanel, { hasTemplateSettings } from "@/modules/card/components/TemplateSettingsPanel";
import CardVideoPanel from "@/modules/card/components/CardVideoPanel";
import CardReceptionistPanel from "@/modules/card/components/CardReceptionistPanel";
import PhotoQuotePanel from "@/modules/card/components/PhotoQuotePanel";
import { useCardBuilderState } from "@/hooks/useCardBuilderState";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { motion, MotionConfig } from "framer-motion";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useBrandLogo, useBrandLogoRow } from "@/hooks/useBrandLogo";
import { rowMainLogo } from "@/lib/brandLogo";
import { BrandLogoProvider } from "@/modules/card/components/BrandLogoContext";
import { cardLimitFor } from "@/lib/cardLimits";
import CtaEditor from "@/modules/card/components/CtaEditor";
import AskForMoreRoom, { BETA_UPGRADE_MESSAGE } from "@/components/beta/AskForMoreRoom";

const TEMPLATE_STYLE_PALETTES: Record<string, { primary: string; secondary: string; accent: string; background: string }> = {
  Modern: { primary: "#2563eb", secondary: "#0f172a", accent: "#14b8a6", background: "#f8fafc" },
  Elegant: { primary: "#9f1239", secondary: "#3f1d2e", accent: "#d4a017", background: "#fffaf3" },
  Bold: { primary: "#dc2626", secondary: "#111827", accent: "#f59e0b", background: "#fff7ed" },
  Minimal: { primary: "#374151", secondary: "#111827", accent: "#6b7280", background: "#f9fafb" },
};

/* ── Collapsible section wrapper ── */
function PanelSection({ title, icon: Icon, children, defaultOpen = false, badge, openKey }: {
  title: string; icon: typeof Layers; children: React.ReactNode; defaultOpen?: boolean; badge?: string;
  /** Opens the section each time this changes (a tap on the card asked for it). */
  openKey?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => { if (openKey) setOpen(true); }, [openKey]);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="w-full flex items-center justify-between py-2 px-1.5 group rounded-lg hover:bg-accent/30 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [[data-editor-sheet]_&]:min-h-[44px]">
        <div className="flex items-center gap-2">
          <div className="h-5 w-5 rounded-md bg-primary/6 flex items-center justify-center">
            <Icon className="h-3 w-3 text-primary/70" />
          </div>
          <span className="text-[11px] font-semibold text-foreground/80 tracking-wide [[data-editor-sheet]_&]:text-sm">{title}</span>
          {badge && (
            <span className="text-[9px] font-medium text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded-full">{badge}</span>
          )}
        </div>
        <ChevronDown className={`h-3 w-3 text-muted-foreground/40 transition-transform duration-200 [[data-editor-sheet]_&]:h-4 [[data-editor-sheet]_&]:w-4 [[data-editor-sheet]_&]:text-muted-foreground ${open ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1.5 pb-1">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** True below the three-column layout (phones and small tablets). */
function useIsCompact() {
  const query = "(max-width: 1023px)";
  const [compact, setCompact] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setCompact(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return compact;
}

export default function CardBuilder() {
  const { planKey } = usePlanLimits();
  const isPro = planKey !== "starter";
  const s = useCardBuilderState({ hasPro: isPro || !DOWNGRADE_FALLBACK_LIVE });
  const navigate = useNavigate();
  const { user } = useAuth();
  // The pro's one brand logo: the preview draws the copy that reads in each spot, unless this card has its own logo.
  const { data: brandLogo } = useBrandLogo(user?.id);
  const { data: brandRow } = useBrandLogoRow(user?.id);
  const isCompact = useIsCompact();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [showTemplateChooser, setShowTemplateChooser] = useState(false);
  const [photoImportOpen, setPhotoImportOpen] = useState(false);
  const [contentImportOpen, setContentImportOpen] = useState(false);
  const [rightTab, setRightTab] = useState<"content" | "style">("content");
  // The Text panel part a tap on the card asked for (the name, or a heading).
  const [textFocus, setTextFocus] = useState<{ part: TextPart; n: number } | null>(null);
  const [logoFocus, setLogoFocus] = useState(0);
  // Text settings as they were before each change, for the panel's Undo.
  const textUndo = useRef<Array<{ at: number; what: string; fields: Record<string, any> }>>([]);
  const [textUndoCount, setTextUndoCount] = useState(0);
  // Desktop: the left column shows either the sections list or the Templates panel.
  const [leftView, setLeftView] = useState<"sections" | "templates">("sections");
  // Set by "Try a Video template": the picker opens on that filter.
  const [templateShow, setTemplateShow] = useState<{ filter: "video"; n: number } | null>(null);
  // The template under the mouse, shown on the card without saving.
  const [hoverTemplateId, setHoverTemplateId] = useState<string | null>(null);
  const hoverTimer = useRef<number>();
  const templateToast = useRef<string | number>();
  // One colour or preset toast at a time, and one Undo step per drag of a colour picker.
  const lookToast = useRef<string | number>();
  const colourUndo = useRef<{ at: number; key: string } | null>(null);
  // A Pro template a pro on the Free plan asked to use: opens the upgrade sheet.
  const [upgradeTemplateId, setUpgradeTemplateId] = useState<string | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  // Template wording being typed, shown on the card straight away and saved after a pause.
  const [templateTextDraft, setTemplateTextDraft] = useState<{ id: string; values: Record<string, string> } | null>(null);
  const templateTextTimer = useRef<number>();
  const leftPanelRef = useRef<ImperativePanelHandle>(null);
  const rightPanelRef = useRef<ImperativePanelHandle>(null);
  const rightBefore = useRef<number | null>(null);
  // null until the pro touches the switch: then it starts on when they have their own colours.
  const [keepColoursChoice, setKeepColoursChoice] = useState<boolean | null>(null);
  const [editorNonce, setEditorNonce] = useState(0);
  const [previewAreaEl, setPreviewAreaEl] = useState<HTMLDivElement | null>(null);
  const [previewAreaWidth, setPreviewAreaWidth] = useState(0);
  const [previewDevice, setPreviewDevice] = useState<"phone" | "tablet">("phone");
  const [blockMarketOpen, setBlockMarketOpen] = useState(false);
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  // ── Phone editor: one bottom sheet, one share sheet ──
  const [panel, setPanel] = useState<"sections" | "style" | "improve" | "templates" | null>(null);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [repositionMode, setRepositionMode] = useState(false);
  const [sectionDraft, setSectionDraft] = useState<{ id: string; content: SectionContent } | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState({ top: 56, left: 0, width: 0, below: false });
  const compactScrollRef = useRef<HTMLDivElement>(null);
  // The preview fades the old look out when a preset or template is chosen.
  const lookChangeRef = useRef<(() => void) | null>(null);
  // Card score, for the ring in the phone's Sections sheet and the one-time "card complete" burst.
  const cardScore = useMemo(
    () => scoreCard(analyzeCard(s.sections, s.profile, s.avatarUrl, s.coverUrl)),
    [s.sections, s.profile, s.avatarUrl, s.coverUrl],
  );
  const completeFire = useCardCompleteOnce(cardScore, s.cardLoading || !s.card ? null : ((s.card as any).id ?? s.activeCardId));

  const editingKnown = !!s.editingSection && (s.editingSection === "hero" || s.sections.some((sec) => sec.id === s.editingSection));
  const sheetView: "section" | "sections" | "style" | "improve" | "templates" | null = editingKnown ? "section" : panel;
  // On phones the sheet steps aside while the photo or logo is being dragged, so the card is in reach.
  const sheetOpen = isCompact && sheetView !== null && !repositionMode;

  // Where the editor sits on the page, so it can fill the screen below the top bar
  // and the sheet can line up with it (beside the side menu on tablets).
  useLayoutEffect(() => {
    if (!rootEl) return;
    const measure = () => {
      const r = rootEl.getBoundingClientRect();
      // A notice above the editor (confirm email, beta status) must not be overlapped.
      const above = rootEl.previousElementSibling as HTMLElement | null;
      const next = {
        top: Math.round(r.top + window.scrollY), left: Math.round(r.left), width: Math.round(r.width),
        below: !!above && above.getBoundingClientRect().height > 0,
      };
      setBounds((prev) => (prev.top === next.top && prev.left === next.left && prev.width === next.width && prev.below === next.below ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(rootEl);
    const parent = rootEl.parentElement;
    if (parent) {
      ro.observe(parent);
      // Notices above the editor come and go (confirm email, beta status): follow each of them.
      Array.from(parent.children).forEach((el) => { if (el !== rootEl) ro.observe(el); });
    }
    const mo = parent ? new MutationObserver(measure) : null;
    if (parent && mo) mo.observe(parent, { childList: true });
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); mo?.disconnect(); window.removeEventListener("resize", measure); };
  }, [rootEl, isCompact]);

  // Unsaved typing belongs to one section only.
  useEffect(() => { setSectionDraft(null); }, [s.editingSection]);

  // Bring the part being edited into view above the sheet.
  useEffect(() => {
    if (!s.editingSection || (isCompact && !sheetOpen)) return;
    const id = s.editingSection;
    const frame = requestAnimationFrame(() => {
      const scroller = isCompact ? compactScrollRef.current : previewAreaEl;
      // The hero settings cover the photo, name and buttons, so show the top of the card for them.
      const target = id === "hero"
        ? scroller?.querySelector<HTMLElement>("[data-card-header]")
        : scroller?.querySelector<HTMLElement>(`[data-card-section="${CSS.escape(id)}"]`);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target?.scrollIntoView({ block: isCompact ? "start" : "nearest", behavior: calm ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [sheetOpen, s.editingSection, isCompact, previewAreaEl]);

  // Phones: start repositioning from the top of the card, where the photo and logo are.
  useEffect(() => {
    if (repositionMode && isCompact) compactScrollRef.current?.scrollTo({ top: 0 });
  }, [repositionMode, isCompact]);

  // Repositioning belongs to the hero settings: leaving them switches it off.
  useEffect(() => { if (s.editingSection !== "hero") setRepositionMode(false); }, [s.editingSection]);

  // Desktop: park the floating camera button in the bottom-left corner of the preview area,
  // so nothing floats over the settings panel.
  useEffect(() => {
    if (isCompact || !previewAreaEl) return;
    const place = () => {
      const r = previewAreaEl.getBoundingClientRect();
      document.body.style.setProperty("--card-preview-left", `${Math.round(r.left)}px`);
      setPreviewAreaWidth(Math.round(r.width));
    };
    place();
    document.body.setAttribute("data-card-editor-desktop", "");
    const ro = new ResizeObserver(place);
    ro.observe(previewAreaEl);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
      document.body.removeAttribute("data-card-editor-desktop");
      document.body.style.removeProperty("--card-preview-left");
    };
  }, [isCompact, previewAreaEl]);

  // Tell the floating camera button where the bottom bar and sheets are.
  useEffect(() => {
    if (!isCompact) return;
    document.body.setAttribute("data-card-editor-bar", "");
    return () => document.body.removeAttribute("data-card-editor-bar");
  }, [isCompact]);
  useEffect(() => {
    if (!(sheetOpen || shareSheetOpen)) return;
    document.body.setAttribute("data-card-editor-sheet", "");
    return () => document.body.removeAttribute("data-card-editor-sheet");
  }, [sheetOpen, shareSheetOpen]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  // The preset the card is wearing, read from what is saved (so it is right after a reload too).
  const activePresetId = activeStylePresetId(s.themeJson, STYLE_PRESETS);

  // ── AI Card Generation ──
  const handleAICardGenerated = (result: AICardResult) => {
    const newSections = result.sections_order.map((id) => {
      const existing = s.sections.find((sec) => sec.id === id);
      const label = existing?.label || id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, " ");
      const content: Record<string, any> = { ...(existing?.content || {}) };
      if (id === "hero") {
        content.tagline = result.hero.tagline;
        if (result.hero.bio) content.subtitle = result.hero.bio;
      }
      if (id === "about") content.text = result.about;
      if (id === "services") {
        // Map price_hint to price for compatibility with public card renderer
        content.items = result.services.map(svc => ({
          name: svc.name,
          description: svc.description,
          price: svc.price_hint || "",
        }));
      }
      if (id === "testimonials") {
        // Store as 'testimonials' key — both preview and public card read this key
        content.testimonials = result.testimonials;
      }
      if (id === "promo" || id === "offer_banner") {
        content.headline = result.promo.headline;
        content.body = result.promo.body;
        content.cta_text = result.promo.cta_text;
      }
      return { id, label, enabled: true, content };
    });
    s.sections.forEach((sec) => {
      if (!newSections.find((ns) => ns.id === sec.id)) {
        newSections.push({ ...sec, enabled: false, content: sec.content || {} });
      }
    });
    s.setSections(newSections);
    s.saveSections(newSections, true);
    // Apply theme: palette, fonts, border radius, and CTA text
    s.saveThemeField({
      palette: {
        primary: result.theme.primary_color,
        secondary: result.theme.secondary_color,
        accent: result.theme.accent_color,
        background: result.theme.background_color,
      },
      primary_cta: result.cta_text,
      // The two fonts only: text sizes and the name's style stay as the pro set them.
      ...(result.theme.font_primary && { fonts: { ...(s.themeJson?.fonts ?? {}), primary: result.theme.font_primary, secondary: result.theme.font_secondary || result.theme.font_primary } }),
      ...(result.theme.border_radius && { border_radius: result.theme.border_radius }),
    });
  };

  // ── Block marketplace ──
  const installedBlockIds = s.sections
    .filter((sec) => !["hero","about","services","projects","quote_calculator","testimonials","gallery","contact","quote_request","booking","social"].includes(sec.id))
    .map((sec) => sec.id);

  const handleInstallBlock = (block: MarketplaceBlock) => {
    if (s.sections.find((sec) => sec.id === block.id)) {
      toast.info(`${block.name} is already on your card.`);
      return;
    }
    const next = [...s.sections, { id: block.id, label: block.name, enabled: true, content: block.defaultContent }];
    s.setSections(next);
    s.saveSections(next, true);
    toast.success(`${block.name} added!`);
    setBlockMarketOpen(false);
  };

  const handlePhotoImport = async (projects: ImportedProject[]) => {
    if (!user || projects.length === 0) return;
    try {
      const inserts = projects.map((p) => ({
        user_id: user.id, title: p.title, description: p.description || null,
        after_image_url: p.imageUrl, before_image_url: p.beforeImageUrl || null,
        is_public: true, services_used: p.category ? [p.category] : [],
      }));
      const { error } = await supabase.from("projects").insert(inserts);
      if (error) throw error;
      toast.success(`${projects.length} projects imported!`);
    } catch (err: any) {
      toast.error(err.message || "Failed to import");
    }
  };

  const handleContentImport = async (result: ImportResult) => {
    if (!user) return;
    try {
      // Update profile with imported business info
      const profileUpdates: Record<string, any> = {};
      if (result.businessName) profileUpdates.company = result.businessName;
      if (result.phone) profileUpdates.phone = result.phone;
      if (result.location) profileUpdates.city = result.location;
      if (Object.keys(profileUpdates).length > 0) {
        await supabase.from("profiles").update(profileUpdates).eq("id", user.id);
        s.qc.invalidateQueries({ queryKey: ["profile"] });
      }

      // Update card sections
      const updatedSections = [...s.sections];

      // Map description to hero/about
      if (result.tagline || result.description) {
        const heroIdx = updatedSections.findIndex(sec => sec.id === "hero");
        if (heroIdx >= 0) {
          const existing = (updatedSections[heroIdx].content || {}) as Record<string, any>;
          updatedSections[heroIdx] = {
            ...updatedSections[heroIdx],
            enabled: true,
            content: {
              ...existing,
              ...(result.tagline ? { tagline: result.tagline } : {}),
              ...(result.description ? { subtitle: result.description } : {}),
            },
          };
        }
        const aboutIdx = updatedSections.findIndex(sec => sec.id === "about");
        if (aboutIdx >= 0 && result.description) {
          const existing = (updatedSections[aboutIdx].content || {}) as Record<string, any>;
          updatedSections[aboutIdx] = {
            ...updatedSections[aboutIdx],
            enabled: true,
            content: { ...existing, text: result.description },
          };
        }
      }

      // Map services
      if (result.services?.length) {
        const svcIdx = updatedSections.findIndex(sec => sec.id === "services");
        if (svcIdx >= 0) {
          const existing = (updatedSections[svcIdx].content || {}) as Record<string, any>;
          updatedSections[svcIdx] = {
            ...updatedSections[svcIdx],
            enabled: true,
            content: {
              ...existing,
              items: result.services.map(s => ({ name: s.name, description: s.description || "", price: "" })),
            },
          };
        }
      }

      // Map social links
      if (result.socialLinks?.length) {
        const socialIdx = updatedSections.findIndex(sec => sec.id === "social");
        if (socialIdx >= 0) {
          updatedSections[socialIdx] = {
            ...updatedSections[socialIdx],
            enabled: true,
            content: { links: result.socialLinks },
          };
        } else {
          updatedSections.push({
            id: "social",
            label: "Social",
            enabled: true,
            content: { links: result.socialLinks },
          } as any);
        }
      }

      s.setSections(updatedSections);
      s.saveSections(updatedSections, true);

      // Import gallery images as projects
      if (result.galleryImages?.length) {
        const inserts = result.galleryImages.map((url, i) => ({
          user_id: user.id,
          title: `Imported Photo ${i + 1}`,
          after_image_url: url,
          is_public: true,
        }));
        await supabase.from("projects").insert(inserts);
      }

      // Update cover/avatar if found
      if (result.coverImageUrl) {
        s.handleCoverChange(result.coverImageUrl);
      }

      toast.success("Content imported to your card!");
    } catch (err: any) {
      console.error("Content import handler error:", err);
      toast.error("Some content failed to import");
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    lookChangeRef.current?.();
    setSelectedTemplateId(templateId);
    const template = getTemplate(templateId);
    if (!template) return;
    const newSections = applyLegacyTemplateSections(template, s.sections);
    s.setSections(newSections);
    s.saveSections(newSections, true);
    const palette = TEMPLATE_STYLE_PALETTES[template.style];
    if (palette) s.saveThemeField({ palette: { ...palette } });
  };

  // ── Templates: a whole-card look, previewed on hover and applied with Undo ──
  const keepColours = keepColoursChoice ?? hasCustomColours(s.themeJson);
  const activeTemplateId = activeWholeTemplateId(s.themeJson);
  const suggestedTemplateIds = useMemo(() => suggestedTemplateIdsV2(s.professionName), [s.professionName]);
  const hoverTemplate = getWholeTemplate(hoverTemplateId);

  const showTemplateLook = (id: string | null) => {
    const tpl = getWholeTemplate(id);
    lookChangeRef.current?.();
    setHoverTemplateId(tpl ? tpl.id : null);
    if (!tpl) { s.previewLook(null); return; }
    const look = buildTemplateLook(tpl, s.themeJson, { keepColours });
    s.previewLook({ palette: look.palette, fonts: look.fonts, tokens: look.tokens });
  };
  /** Desktop: hovering a template shows it on the big card after a short pause; moving away puts the saved look back. */
  const previewTemplate = (id: string | null) => {
    window.clearTimeout(hoverTimer.current);
    if (id === hoverTemplateId) return;
    hoverTimer.current = window.setTimeout(() => showTemplateLook(id), id ? 90 : 140);
  };
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
  useEffect(() => () => window.clearTimeout(templateTextTimer.current), []);
  // The Templates carousel needs a little more room than the sections list.
  useEffect(() => {
    const editorWidth = Math.max(600, window.innerWidth - 256);
    const usual = Math.min(34, Math.max(22, Math.ceil((260 / editorWidth) * 100)));
    // About 440px while Templates is open: room for the slides on each side, the arrows beside them and the chips on one row.
    const wide = Math.min(46, Math.max(30, usual, Math.ceil((440 / editorWidth) * 100)));
    try {
      if (leftView === "templates") {
        rightBefore.current = rightPanelRef.current?.getSize() ?? null;
        leftPanelRef.current?.resize(wide);
      } else {
        leftPanelRef.current?.resize(usual);
        // The settings panel gets back the width it lent.
        if (rightBefore.current != null) rightPanelRef.current?.resize(rightBefore.current);
        rightBefore.current = null;
      }
    } catch { /* panel not laid out yet */ }
  }, [leftView]);
  // The Keep my colours switch changes what a hovered template looks like straight away.
  useEffect(() => {
    if (hoverTemplateId) showTemplateLook(hoverTemplateId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keepColours]);

  const applyWholeTemplate = (id: string) => {
    const tpl = getWholeTemplate(id);
    if (!tpl) return;
    // A Pro template on the Free plan: keep previewing, and offer the upgrade. Nothing is applied.
    if (isProTemplate(tpl) && !isPro) { setUpgradeTemplateId(tpl.id); return; }
    window.clearTimeout(hoverTimer.current);
    // Already on screen from hovering: no second fade. Otherwise fade into it.
    if (hoverTemplateId !== tpl.id) lookChangeRef.current?.();
    setHoverTemplateId(null);
    s.previewLook(null);
    setRepositionMode(false);

    // A card that never saved its buttons gets the ones the editor is showing, so the public card lists the same.
    const pinButtons = !Array.isArray(s.themeJson.cta_config);
    const before = {
      look: { ...pickTemplateLookFields(s.themeJson), ...(pinButtons ? { cta_config: undefined } : {}) },
      sections: s.sections,
    };
    const nextSections = applyTemplateSections(tpl, s.sections);
    s.setSections(nextSections);
    s.saveSections(nextSections, true, true);
    s.saveThemeField({ ...buildTemplateLook(tpl, s.themeJson, { keepColours }), ...(pinButtons ? { cta_config: s.ctaConfig } : {}) });

    // One template toast at a time, so there is only ever one Undo on screen.
    if (templateToast.current !== undefined) toast.dismiss(templateToast.current);
    // The first time only: three short tips on the card.
    if (!coachSeen()) setCoachOpen(true);
    templateToast.current = toast.success("Template applied. Tap anything on your card to edit it.", {
      description: `${tpl.name}: your wording and photos are untouched.`,
      duration: 10000,
      action: {
        label: "Undo",
        onClick: () => {
          lookChangeRef.current?.();
          s.setSections(before.sections);
          s.saveSections(before.sections, true, true);
          s.saveThemeField(before.look);
          toast("Template undone", { description: "Your card is back the way it was." });
        },
      },
    });
  };

  const templateData: TemplateCardData = {
    name: (s.editName ?? s.profile?.name) || "",
    profession: s.displayJobTitle,
    company: (s.editCompany ?? (s.profile as any)?.company) ?? null,
    city: (s.profile as any)?.city ?? null,
    avatarUrl: s.avatarUrl,
    coverUrl: s.coverUrl,
    logoUrl: s.logoUrl,
    handle: (s.profile as any)?.handle ?? null,
    actions: s.ctaConfig.filter((c) => c.enabled),
    iconsOnly: s.ctaIconsOnly,
    sections: s.sections,
    themeJson: s.themeJson,
    packTokens: (s.stylePack?.theme_tokens as Record<string, any>) ?? null,
    basePalette: s.basePalette,
    isOnDuty: (s.qc.getQueryData(["estimate-duty-status"]) as any)?.is_on_duty === true,
    verified: isVerifiedLevel((s.profile as any)?.verification_level),
  };

  // ── Wording that belongs to the template the card is wearing (saved in theme_json.template_text) ──
  const shownTemplate = templateForLayout(s.previewTheme.header.layout);
  const wornTemplate = hoverTemplateId ? undefined : shownTemplate;
  const savedTemplateText = shownTemplate ? templateTextOf(s.themeJson, shownTemplate.id) : {};
  const templateText = shownTemplate && templateTextDraft?.id === shownTemplate.id
    ? { ...savedTemplateText, ...templateTextDraft.values }
    : savedTemplateText;
  const changeTemplateText = (key: string, value: string) => {
    if (!wornTemplate) return;
    const tplId = wornTemplate.id;
    const values = { ...(templateTextDraft?.id === tplId ? templateTextDraft.values : {}), [key]: value };
    setTemplateTextDraft({ id: tplId, values });
    window.clearTimeout(templateTextTimer.current);
    templateTextTimer.current = window.setTimeout(() => {
      const all = (s.themeJson?.template_text ?? {}) as Record<string, Record<string, string>>;
      s.saveThemeField({ template_text: { ...all, [tplId]: { ...(all[tplId] ?? {}), ...values } } });
    }, 500);
  };
  const templateTextEl = wornTemplate?.textFields?.length ? (
    <TemplateTextFields
      template={wornTemplate}
      values={templateText}
      startingText={(key) => templateStartingText(wornTemplate.textFields?.find((f) => f.key === key), {
        about: (s.sections.find((sec) => sec.id === "about")?.content as any)?.text ?? "",
        city: (s.profile as any)?.city ?? null,
        name: (s.editName ?? s.profile?.name) || "",
        services: (((s.sections.find((sec) => sec.id === "services")?.content as any)?.items ?? []) as Array<{ name?: string }>).map((i) => i?.name ?? "").filter(Boolean),
        company: s.showCompany ? (s.editCompany ?? (s.profile as any)?.company) ?? null : null,
        profession: s.displayJobTitle,
      })}
      onChange={changeTemplateText}
    />
  ) : null;

  // ── Settings that belong to the worn template (saved in theme_json.template_settings) ──
  const templateSettings = shownTemplate ? templateSettingsFor(s.themeJson, shownTemplate.id) : {};
  const templateSettingsEl = wornTemplate && hasTemplateSettings(wornTemplate.id) ? (
    <TemplateSettingsPanel
      template={wornTemplate}
      settings={templateSettings}
      fonts={(s.themeJson?.fonts ?? {}) as { primary?: string; secondary?: string }}
      hasLogo={!!s.logoUrl}
      onSettings={(patch) => s.saveThemeField({ template_settings: withTemplateSettings(s.themeJson, wornTemplate.id, patch) })}
      onFonts={(pair) => { lookChangeRef.current?.(); s.saveThemeField({ fonts: { ...(s.themeJson?.fonts ?? {}), ...pair, nameFont: null } }); }}
    />
  ) : null;

  // ── The card's videos (theme_json.video): the cover video on any video template, extra clips where the template shows them ──
  const browseVideoTemplates = () => {
    setTemplateShow({ filter: "video", n: Date.now() });
    setLeftView("templates");
    // On a phone the Templates sheet replaces the section sheet.
    if (isCompact) { s.setEditingSection(null); setPanel("templates"); }
  };
  const cardVideoEl = (
    <CardVideoPanel
      template={wornTemplate}
      video={cardVideoOf(s.themeJson)}
      onChange={(next) => s.saveThemeField({ video: withCardVideo(s.themeJson, next) })}
      onBrowseVideo={browseVideoTemplates}
    />
  );
  const videoPanelTitle = isVideoTemplate(wornTemplate) ? "Video" : "Cover video";

  // ── Photo quote on the public card (theme_json.photo_quote) ──
  const photoQuoteEl = (
    <PhotoQuotePanel cardId={(s.card as any)?.id} themeJson={s.themeJson} onChange={(next) => s.saveThemeField({ photo_quote: next })} />
  );

  // ── AI assistant on the public card (theme_json.receptionist) ──
  const receptionistEl = (
    <CardReceptionistPanel
      cardId={(s.card as any)?.id}
      themeJson={s.themeJson}
      profile={s.profile as any}
      sections={s.sections as any}
      accent={s.previewTheme.palette.primary}
      onChange={(next) => s.saveThemeField({ receptionist: next })}
    />
  );

  const templatePickerProps = {
    show: templateShow,
    data: templateData,
    activeId: activeTemplateId,
    suggestedIds: suggestedTemplateIds,
    keepColours,
    onKeepColoursChange: setKeepColoursChoice,
    hasPro: isPro,
    onApply: applyWholeTemplate,
    onPreview: previewTemplate,
  };
  // The photo and logo sit where a template puts them, so Reposition is offered only on the four original layouts.
  const canReposition = !isTemplateHeaderLayout(s.previewTheme.header.layout) && !isV2HeaderLayout(s.previewTheme.header.layout);

  // ── Section duplicate / delete ──
  const handleDuplicateSection = (id: string) => {
    const original = s.sections.find((sec) => sec.id === id);
    if (!original) return;
    const newId = `${id}_copy_${Date.now()}`;
    const idx = s.sections.findIndex((sec) => sec.id === id);
    const next = [...s.sections];
    next.splice(idx + 1, 0, { ...original, id: newId, label: `${original.label} (Copy)` });
    s.setSections(next);
    s.saveSections(next, true);
    toast.success("Section duplicated");
  };

  const handleDeleteSection = (id: string) => {
    const before = s.sections;
    const next = s.sections.filter((sec) => sec.id !== id);
    s.setSections(next);
    s.saveSections(next, true, true);
    // Removing takes the section's wording and photos with it, so there is a way back.
    toast.success("Section removed", {
      duration: 8000,
      action: { label: "Undo", onClick: () => { s.setSections(before); s.saveSections(before, true, true); } },
    });
  };

  // A card that never chose a template shows its sections in a fixed order on the public card.
  // Once the pro moves one, the public card follows the editor's order, like the preview does.
  const markSectionsOrdered = () => {
    if (!s.themeJson?.template_id && s.themeJson?.sections_ordered !== true) s.saveThemeField({ sections_ordered: true });
  };

  const editingSec = s.sections.find((sec) => sec.id === s.editingSection);

  // Avatar theme props
  const avatarThemeProps = {
    avatarShape: s.previewTheme.header.avatarShape,
    onAvatarShapeChange: (shape: any) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarShape: shape } } });
    },
    avatarBorderWidth: ((s.themeJson as any)?.tokens?.header?.avatarBorderWidth) ?? 3,
    onAvatarBorderWidthChange: (val: number) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBorderWidth: val } } });
    },
    avatarSize: ((s.themeJson as any)?.tokens?.header?.avatarSize) ?? 80,
    onAvatarSizeChange: (val: number) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarSize: val } } });
    },
    avatarBannerText: ((s.themeJson as any)?.tokens?.header?.avatarBannerText) ?? "",
    onAvatarBannerTextChange: (val: string) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerText: val } } });
    },
    avatarBannerBg: ((s.themeJson as any)?.tokens?.header?.avatarBannerBg) ?? "",
    onAvatarBannerBgChange: (val: string) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerBg: val } } });
    },
    avatarBannerPosition: ((s.themeJson as any)?.tokens?.header?.avatarBannerPosition) ?? "bottom",
    onAvatarBannerPositionChange: (val: string) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerPosition: val } } });
    },
    avatarBannerAnimation: ((s.themeJson as any)?.tokens?.header?.avatarBannerAnimation) ?? "none",
    onAvatarBannerAnimationChange: (val: string) => {
      const existing = (s.themeJson?.tokens ?? {}) as Record<string, any>;
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerAnimation: val } } });
    },
  };

  // Show template chooser for new cards (no existing card data)
  const isNewCard = !s.cardLoading && !s.card;

  if (s.cardLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center justify-center min-h-[400px]"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <div className="absolute inset-0 h-6 w-6 rounded-full bg-primary/20 animate-ping" />
          </div>
          <div className="space-y-2 text-center">
            <span className="text-sm text-muted-foreground">Loading your card…</span>
            <div className="flex gap-1.5 justify-center">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-primary/40"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (isNewCard) {
    return (
      <CardTemplateChooser
        onSelect={(templateId) => {
          handleApplyTemplate(templateId);
        }}
        onSkip={() => {
          // Trigger card creation with defaults by saving
          s.saveSections(s.sections, true);
        }}
        professionName={s.professionName}
      />
    );
  }

  // Desktop: shrink the device frame to fit a narrow middle column, so it never scrolls sideways.
  const frameWidth = previewDevice === "phone" ? 300 : 500;
  const frameZoom = previewAreaWidth ? Math.min(1, Math.max(0.5, (previewAreaWidth - 32) / frameWidth)) : 1;

  // ── Shared preview props ──
  const logoOwn = (s.themeJson as any)?.logo_own === true;
  const previewProps = {
    brandLogo: logoOwn ? null : brandLogo ?? null,
    photoQuoteTheme: s.themeJson,
    profile: s.profile, previewTheme: s.previewTheme,
    currentThemeOverrides: s.currentThemeOverrides, sections: s.sections,
    coverUrl: s.coverUrl, coverOffsetY: s.coverOffsetY, coverFlipX: s.coverFlipX, coverHeight: s.coverHeight,
    avatarUrl: s.avatarUrl, avatarBgColor: s.avatarBgColor, avatarRotation: s.avatarRotation,
    logoUrl: s.logoUrl, logoFrostedBg: s.logoFrostedBg, logoPosition: s.logoPosition,
    logoSize: s.logoSize, logoOpacity: s.logoOpacity, logoPadding: s.logoPadding,
    logoNameGap: s.logoNameGap, logoVerticalAlign: s.logoVerticalAlign, logoGlow: s.logoGlow,
    ctaConfig: s.ctaConfig, ctaIconsOnly: s.ctaIconsOnly,
    showSectionIcons: s.showSectionIcons,
    socialIconsOnly: s.socialIconsOnly, socialBtnColor: s.socialBtnColor, socialBtnStyle: s.socialBtnStyle,
    editName: s.editName, editCompany: s.editCompany, displayJobTitle: s.displayJobTitle,
    boldLastName: s.boldLastName, uppercaseName: s.uppercaseName,
    nameLetterSpacing: s.nameLetterSpacing, nameFontWeight: s.nameFontWeight,
    firstNameFontWeight: s.firstNameFontWeight, nameItalic: s.nameItalic,
    nameFontSize: s.nameFontSize, subtitleFontSize: s.subtitleFontSize,
    subtitleItalic: s.subtitleItalic, subtitleSpacing: s.subtitleSpacing,
    showCompany: s.showCompany, companyColor: s.companyColor, nameLineHeight: s.nameLineHeight,
    nameTextStroke: s.nameTextStroke, nameTextStrokeWidth: s.nameTextStrokeWidth,
    onAvatarChange: s.handleAvatarChange, setEditingSection: s.setEditingSection,
    identityPosition: s.identityPosition,
    onIdentityPositionChange: s.handleIdentityPositionChange,
    logoCustomPosition: s.logoCustomPosition,
    onLogoCustomPositionChange: s.handleLogoCustomPositionChange,
    cardFrame: cardFrameOf(s.themeJson), frameBackdrop: frameBackdropOf(s.themeJson),
    lookChangeRef,
    templateText,
    templateSettings,
    onEditText: (part: "name" | "heading") => openText(part === "name" ? "name" : "fonts"),
    onEditLogo: () => openLogo(),
    onOpenTrust: () => navigate(TRUST_SETTINGS_PATH),
  };

  // ════════════════════════════════════════════════
  //  LEFT PANEL — Section Library (minimal)
  // ════════════════════════════════════════════════
  /** Desktop: open a section's settings in the right panel. */
  /** Opens the logo settings (under Company in the hero settings): from a tap on the logo, or on "Add your logo", on the card. */
  const openLogo = () => {
    if (isCompact) s.setEditingSection("hero"); else selectSection("hero");
    setLogoFocus(Date.now());
  };
  const selectSection = (id: string | null) => {
    s.setEditingSection(id);
    if (id) setRightTab("content");
  };
  /** A tip's button: switches the section on if it is off and opens its settings, or opens the colours. */
  const actOnSuggestion = (action: SuggestionAction) => {
    if ("colours" in action) {
      s.setEditingSection(null);
      if (isCompact) setPanel("style"); else setRightTab("style");
      return;
    }
    const sec = s.sections.find((x) => x.id === action.section);
    if (sec && !sec.enabled) s.toggleSection(action.section);
    if (isCompact) s.setEditingSection(action.section); else selectSection(action.section);
  };
  // "AI Write Copy" only drafts: nothing reaches the card until the pro taps Use.
  const putAiDraft = (sectionId: "hero" | "about", key: "tagline" | "text", value: string) => {
    const sec = s.sections.find((x) => x.id === sectionId);
    s.handleSectionContentSave(sectionId, { ...((sec?.content ?? {}) as Record<string, any>), [key]: value });
    toast.success(sectionId === "hero" ? "Tagline added to your card." : "About text added to your card.");
  };
  const aiDraftEl = s.aiContent ? (
    <div data-ai-draft className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
      <p className="text-xs leading-snug text-muted-foreground">A draft, written from your trade and name. Check it reads true before you use it.</p>
      {([
        ["Tagline", s.aiContent.tagline, "hero", "tagline", "Use as tagline"],
        ["About", s.aiContent.bio, "about", "text", "Use as About"],
      ] as const).filter(([, text]) => !!text).map(([label, text, sectionId, key, action]) => (
        <div key={label}>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-primary">{label}</p>
          <p className="text-xs [[data-editor-sheet]_&]:text-sm">{text}</p>
          <Button variant="outline" size="sm" className="mt-1.5 h-8 text-xs [[data-editor-sheet]_&]:h-11 [[data-editor-sheet]_&]:text-sm" onClick={() => putAiDraft(sectionId, key, text)}>{action}</Button>
        </div>
      ))}
    </div>
  ) : null;
  const suggestionProps = { sections: s.sections, cardStatus: s.published ? "published" : "draft", hasOwnColours: hasCustomColours(s.themeJson), onAct: actOnSuggestion };

  const templatesPanel = (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => { previewTemplate(null); setLeftView("sections"); }}
          aria-label="Back to sections"
          title="Back to sections"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h2 className="text-sm font-semibold text-foreground">Templates</h2>
      </div>
      <TemplateCarousel {...templatePickerProps} roomy />
    </div>
  );

  const leftPanel = leftView === "templates" ? templatesPanel : (
    <div className="space-y-2">
      <Button
        variant="outline"
        size="sm"
        className="w-full h-10 gap-2 rounded-xl text-[12px] font-semibold border-border/40 hover:border-primary/30 hover:bg-primary/[0.04]"
        onClick={() => setLeftView("templates")}
      >
        <LayoutTemplate className="h-3.5 w-3.5 text-primary" />
        Templates
      </Button>

      <div className="flex items-center justify-between px-1.5 pt-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Sections</h2>
        <span className="text-[10px] text-muted-foreground">Drag to reorder</span>
      </div>

      <BuilderSectionLibrary
        sections={s.sections}
        setSections={s.setSections}
        toggleSection={s.toggleSection}
        setEditingSection={selectSection}
        saveSections={s.saveSections}
        // Duplicate is not offered: a card draws each kind of section once, so a copy would never show.
        onDelete={handleDeleteSection}
        selectedId={editingKnown ? s.editingSection : null}
        onReorder={markSectionsOrdered}
      />
      <TrustSectionRow premium={!!skinForLayout(s.previewTheme.header.layout)} />

      <Button
        variant="ghost"
        size="sm"
        className="w-full gap-1.5 text-[11px] text-muted-foreground hover:text-primary border border-dashed border-border/50 hover:border-primary/30 hover:bg-primary/[0.03] h-9 rounded-xl transition-all duration-200"
        onClick={() => setBlockMarketOpen(true)}
      >
        <Plus className="h-3 w-3" />
        Add Section
      </Button>

      <div className="h-px bg-border/30 !my-3" />

      <ImproveMyCard
        defaultCollapsed
        sections={s.sections}
        profile={s.profile}
        avatarUrl={s.avatarUrl}
        coverUrl={s.coverUrl}
        onToggleSection={s.toggleSection}
        onSectionContentSave={s.handleSectionContentSave}
        onScrollToSection={(id) => selectSection(id)}
      />

      <BuilderAISuggestions {...suggestionProps} />

      {aiDraftEl}

      {!isPro && (
        <div className="rounded-xl border border-primary/10 bg-gradient-to-b from-primary/[0.04] to-transparent p-3.5 space-y-2.5 mt-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg bg-primary/10 flex items-center justify-center">
              <Crown className="h-3 w-3 text-primary" />
            </div>
            <span className="text-[11px] font-semibold text-foreground">Unlock Pro</span>
          </div>
          <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
            {BETA_UPGRADE_MESSAGE}
          </p>
          <AskForMoreRoom size="sm" className="w-full h-8 text-[10px] rounded-xl shadow-sm" limit="Pro card tools" />
        </div>
      )}
    </div>
  );

  // ── Settings blocks shared by the desktop panel and the phone sheets ──
  // The logo settings: under Company in "Your Details" (also the hero settings) and in Style > Photos, same values.
  const logoTemplateId = templateForLayout(s.previewTheme.header.layout)?.id
    // The six older templates that place the logo themselves; Classic and Bold Banner keep the full controls.
    ?? (s.previewTheme.header.layout in OLDER_LAYOUT_LOGO ? s.previewTheme.header.layout : null);
  // The template whose picture boxes the size hints follow (the saved look, not a hovered one).
  const photoTemplateId = photoTemplateIdOf(s.themeJson);
  const logoEl = (
    <LogoUploader
      bare focusKey={logoFocus} templateId={logoTemplateId}
      brand={{ planKey, canOwn: cardLimitFor(planKey) !== 1, own: logoOwn, onOwnChange: s.handleLogoOwnChange, cardId: (s.card as any)?.id, brandUrl: rowMainLogo(brandRow) }}
      logoUrl={s.logoUrl} onLogoChange={s.handleLogoChange}
      logoFrostedBg={s.logoFrostedBg} onLogoFrostedBgChange={s.handleLogoFrostedBgChange}
      logoGlow={s.logoGlow} onLogoGlowChange={s.handleLogoGlowChange}
      logoPosition={s.logoPosition} onLogoPositionChange={s.handleLogoPositionChange}
      logoSize={s.logoSize} onLogoSizeChange={s.handleLogoSizeChange}
      logoOpacity={s.logoOpacity} onLogoOpacityChange={s.handleLogoOpacityChange}
      logoPadding={s.logoPadding} onLogoPaddingChange={s.handleLogoPaddingChange}
      logoNameGap={s.logoNameGap} onLogoNameGapChange={s.handleLogoNameGapChange}
      logoVerticalAlign={s.logoVerticalAlign} onLogoVerticalAlignChange={s.handleLogoVerticalAlignChange}
    />
  );
  const identityEl = (
          <CardBuilderIdentity
            profile={s.profile} editName={s.editName} setEditName={s.setEditName}
            editCompany={s.editCompany} setEditCompany={s.setEditCompany}
            editJobTitle={s.editJobTitle} setEditJobTitle={s.setEditJobTitle}
            jobTitle={s.jobTitle} setJobTitle={s.setJobTitle}
            boldLastName={s.boldLastName} setBoldLastName={s.setBoldLastName}
            uppercaseName={s.uppercaseName} setUppercaseName={s.setUppercaseName}
            onOpenText={() => openText("name")}
            professionName={s.professionName}
            identitySaveTimers={s.identitySaveTimers}
            identitySaveState={s.identitySaveState} setIdentitySaveState={s.setIdentitySaveState}
            nameLetterSpacing={s.nameLetterSpacing} setNameLetterSpacing={s.setNameLetterSpacing}
            nameFontWeight={s.nameFontWeight} setNameFontWeight={s.setNameFontWeight}
            firstNameFontWeight={s.firstNameFontWeight} setFirstNameFontWeight={s.setFirstNameFontWeight}
            nameItalic={s.nameItalic} setNameItalic={s.setNameItalic}
            nameFontSize={s.nameFontSize} setNameFontSize={s.setNameFontSize}
            subtitleFontSize={s.subtitleFontSize} setSubtitleFontSize={s.setSubtitleFontSize}
            subtitleItalic={s.subtitleItalic} setSubtitleItalic={s.setSubtitleItalic}
            subtitleSpacing={s.subtitleSpacing} setSubtitleSpacing={s.setSubtitleSpacing}
            showCompany={s.showCompany} setShowCompany={s.setShowCompany}
            companyColor={s.companyColor} setCompanyColor={s.setCompanyColor}
            nameLineHeight={s.nameLineHeight} setNameLineHeight={s.setNameLineHeight}
            nameTextStroke={s.nameTextStroke} setNameTextStroke={s.setNameTextStroke}
            nameTextStrokeWidth={s.nameTextStrokeWidth} setNameTextStrokeWidth={s.setNameTextStrokeWidth}
            saveThemeField={s.saveThemeField} qc={s.qc} hideWrapper
            logoSlot={logoEl}
            showScanner={shouldOfferCardScan(s.profile as any)}
          />
  );

  const ctaEl = (
          <div className="space-y-2">
            {/* The new templates draw their own buttons with names, so this switch is offered only where it does something. */}
            <div className={isV2HeaderLayout(s.previewTheme.header.layout) ? "hidden" : "flex items-center justify-between"}>
              <span className="text-[11px] text-muted-foreground">Icons only</span>
              <Switch checked={s.ctaIconsOnly} onCheckedChange={(v) => { s.setCtaIconsOnly(v); s.saveThemeField({ cta_icons_only: v }); }} className="scale-[0.7]" aria-label="Action buttons: icons only" />
            </div>
            <CtaEditor ctas={s.ctaConfig} onChange={s.handleCtaConfigChange} />
          </div>
  );

  const photoToolsEl = (
        <CardPhotoTools
          avatarUrl={s.avatarUrl} coverUrl={s.coverUrl} profession={s.professionName}
          onAvatarChange={s.handleAvatarChange} onCoverChange={s.handleCoverChange}
          avatarBgColor={s.avatarBgColor} avatarRotation={s.avatarRotation}
          onAvatarBgColorChange={s.handleAvatarBgColorChange}
          onAvatarRotationChange={s.handleAvatarRotationChange}
          coverOffsetY={s.coverOffsetY} onCoverOffsetYChange={s.handleCoverOffsetYChange}
          coverFlipX={s.coverFlipX} onCoverFlipXChange={s.handleCoverFlipXChange}
          coverHeight={s.coverHeight} onCoverHeightChange={s.handleCoverHeightChange}
          logoUrl={s.logoUrl} onLogoChange={s.handleLogoChange}
          logoFrostedBg={s.logoFrostedBg} onLogoFrostedBgChange={s.handleLogoFrostedBgChange}
          logoGlow={s.logoGlow} onLogoGlowChange={s.handleLogoGlowChange}
          logoPosition={s.logoPosition} onLogoPositionChange={s.handleLogoPositionChange}
          logoSize={s.logoSize} onLogoSizeChange={s.handleLogoSizeChange}
          logoOpacity={s.logoOpacity} onLogoOpacityChange={s.handleLogoOpacityChange}
          logoPadding={s.logoPadding} onLogoPaddingChange={s.handleLogoPaddingChange}
          logoNameGap={s.logoNameGap} onLogoNameGapChange={s.handleLogoNameGapChange}
          logoVerticalAlign={s.logoVerticalAlign} onLogoVerticalAlignChange={s.handleLogoVerticalAlignChange}
          logoTemplateId={logoTemplateId}
          photoTemplateId={photoTemplateId}
          onRepositionPhoto={canReposition ? () => { s.setEditingSection("hero"); setRepositionMode(true); } : undefined}
          {...avatarThemeProps}
          // A template places and shapes the photo and cover itself. Only the settings it follows are offered:
          // nothing here is a control that does nothing.
          {...(!canReposition ? {
            templateDrawsPhoto: true,
            onAvatarBorderWidthChange: undefined, onAvatarSizeChange: undefined, onAvatarBannerTextChange: undefined,
            onAvatarBannerBgChange: undefined, onAvatarBannerPositionChange: undefined, onAvatarBannerAnimationChange: undefined,
            onCoverHeightChange: undefined,
            ...(isV2HeaderLayout(s.previewTheme.header.layout) ? { onAvatarShapeChange: undefined } : {}),
          } : {})}
        />
  );

  const photoImportEl = (
        <div className="flex gap-1.5 mt-2">
          <Button variant="outline" size="sm" className="flex-1 h-7 text-[11px]" onClick={() => setPhotoImportOpen(true)}>
            <Camera className="h-3 w-3 mr-1" /> Import Photos
          </Button>
          <Button variant="outline" size="sm" className="flex-1 h-7 text-[11px]" onClick={() => setContentImportOpen(true)}>
            <Download className="h-3 w-3 mr-1" /> Import Content
          </Button>
        </div>
  );

  /** Applies a colour or style change (never the layout) and offers Undo, which puts back exactly what it replaced. */
  const applyLook = (fields: Record<string, any>, message: string) => {
    const before = { fields: pickPresetFields(s.themeJson) };
    lookChangeRef.current?.();
    s.saveThemeField(fields);
    if (lookToast.current !== undefined) toast.dismiss(lookToast.current);
    lookToast.current = toast.success(message, {
      description: "Your template, layout and sizes are untouched.",
      duration: 8000,
      action: {
        label: "Undo",
        onClick: () => {
          lookChangeRef.current?.();
          s.saveThemeField(before.fields);
          toast("Undone", { description: "Your colours and fonts are back the way they were." });
        },
      },
    });
  };

  const stylePresetsEl = (
          <StylePresetSelector
            activePresetId={activePresetId}
            isPro={isPro}
            onSelect={(preset: StylePreset) => {
              // Colours and the two fonts only: the template, layout, sizes and logo stay exactly as they are.
              applyLook(stylePresetFields(s.themeJson, preset), `${preset.name} style applied`);
            }}
            onUpgrade={() => { toast(BETA_UPGRADE_MESSAGE); }}
          />
  );

  // ── Colours: one custom colour at a time. Only the palette changes. ──
  const changeColour = (key: "primary" | "secondary" | "accent" | "background", value: string) => {
    const now = Date.now();
    // Dragging inside the colour picker is one change, with one Undo.
    const sameDrag = colourUndo.current?.key === key && now - colourUndo.current.at < 1500;
    colourUndo.current = { at: now, key };
    const fields = paletteFields({ ...s.themeJson, palette: s.previewTheme.palette }, { [key]: value });
    if (sameDrag) { s.saveThemeField(fields); return; }
    applyLook(fields, "Colour changed");
  };
  const colorsEl = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-4 gap-2.5">
              {([
                { key: "primary", label: "Primary" },
                { key: "accent", label: "Accent" },
                { key: "secondary", label: "Text" },
                { key: "background", label: "Background" },
              ] as const).map((c) => (
                <label key={c.key} className="group block cursor-pointer text-center">
                  <span
                    className="relative block h-10 overflow-hidden rounded-xl border border-border/40 shadow-sm transition-shadow duration-200 group-hover:shadow-md group-focus-within:ring-2 group-focus-within:ring-ring [[data-editor-sheet]_&]:h-11"
                    style={{ background: s.previewTheme.palette[c.key] }}
                  >
                    <input
                      type="color"
                      aria-label={`${c.label} colour`}
                      value={toHex6(s.previewTheme.palette[c.key])}
                      onChange={(e) => changeColour(c.key, e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </span>
                  <span className="mt-1.5 block text-[10px] font-medium text-muted-foreground [[data-editor-sheet]_&]:text-xs">{c.label}</span>
                </label>
              ))}
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">Tap a colour to change it. Colour presets are in the Full Theme Editor.</p>
          </div>
  );

  // ── Text: fonts, sizes and the name's style, all saved in theme_json.fonts ──
  const textFonts = cardFontsOf(s.themeJson) ?? {};
  // "Template default": the worn template's own fonts, or the style's when the card wears none.
  const textTemplate = wornTemplate ?? wholeTemplateById(wornWholeTemplateId(s.themeJson));
  const packTokens = s.stylePack?.theme_tokens as Record<string, any> | undefined;
  const textDefaults = textTemplate?.fonts ?? { primary: packTokens?.fontPrimary ?? "Inter", secondary: packTokens?.fontSecondary ?? "Inter" };
  const saveText = (next: Record<string, any>) => {
    // One Undo step per change; dragging one slider is a single step.
    const now = Date.now();
    const what = Array.from(new Set([...Object.keys(textFonts), ...Object.keys(next)])).filter((k) => textFonts[k] !== next[k]).sort().join(",");
    const last = textUndo.current[textUndo.current.length - 1];
    if (!last || last.what !== what || now - last.at > 1200) {
      textUndo.current.push({ at: now, what, fields: { fonts: s.themeJson?.fonts ?? null, ...Object.fromEntries(LEGACY_TEXT_KEYS.map((k) => [k, s.themeJson?.[k] ?? null])) } });
      if (textUndo.current.length > 30) textUndo.current.shift();
      setTextUndoCount(textUndo.current.length);
    } else last.at = now;
    s.saveThemeField({ fonts: next, ...clearedLegacyText() });
  };
  const undoText = () => {
    const step = textUndo.current.pop();
    setTextUndoCount(textUndo.current.length);
    if (step) s.saveThemeField(step.fields);
  };
  /** Opens the Text panel at a part: from a tap on the name or a heading, or from Content. */
  const openText = (part: TextPart) => {
    s.setEditingSection(null);
    if (isCompact) setPanel("style"); else setRightTab("style");
    setTextFocus({ part, n: Date.now() });
  };
  const typographyEl = (
    <CardTextPanel
      fonts={textFonts}
      defaults={textDefaults}
      onChange={saveText}
      focus={textFocus}
      onUndo={textUndoCount > 0 ? undoText : undefined}
      onEditName={() => (isCompact ? s.setEditingSection("hero") : selectSection("hero"))}
    />
  );

  const socialStyleEl = (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Icons only</span>
              <Switch checked={s.socialIconsOnly} onCheckedChange={(v) => { s.setSocialIconsOnly(v); s.saveThemeField({ social_icons_only: v }); }} className="scale-[0.7]" aria-label="Social links: icons only" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Style</span>
              <div className="flex gap-0.5 rounded-lg border border-border/40 bg-muted/30 p-0.5">
                {(["auto", "filled", "outline"] as const).map((st) => (
                  <button key={st} onClick={() => { s.setSocialBtnStyle(st); s.saveThemeField({ social_btn_style: st }); }}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-medium transition-all duration-150 ${s.socialBtnStyle === st ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >{st.charAt(0).toUpperCase() + st.slice(1)}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Color</span>
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Social button colour" value={s.socialBtnColor || "#4361ee"}
                  onChange={(e) => { s.setSocialBtnColor(e.target.value); s.saveThemeField({ social_btn_color: e.target.value }); }}
                  className="h-6 w-6 rounded-md border border-border/40 cursor-pointer bg-transparent p-0"
                />
                {s.socialBtnColor && (
                  <button onClick={() => { s.setSocialBtnColor(""); s.saveThemeField({ social_btn_color: "" }); }}
                    className="text-[10px] text-muted-foreground hover:text-foreground transition-colors">Reset</button>
                )}
              </div>
            </div>
          </div>
  );

  const displayEl = (
          <div className="space-y-1 rounded-xl border border-border/15 p-3.5 bg-gradient-to-b from-muted/10 to-transparent">
            {[
              { label: "Section icons", checked: s.showSectionIcons, onChange: (val: boolean) => { s.setShowSectionIcons(val); s.saveThemeField({ section_icons: val }); } },
              { label: "Social icons only", checked: s.socialIconsOnly, onChange: (v: boolean) => { s.setSocialIconsOnly(v); s.saveThemeField({ social_icons_only: v }); } },
              ...(isV2HeaderLayout(s.previewTheme.header.layout) ? [] : [{ label: "CTA icons only", checked: s.ctaIconsOnly, onChange: (v: boolean) => { s.setCtaIconsOnly(v); s.saveThemeField({ cta_icons_only: v }); } }]),
              { label: "Scan to Save", checked: (s.themeJson as any)?.scan_to_save !== false, onChange: (v: boolean) => { s.saveThemeField({ scan_to_save: v }); } },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between py-1">
                <span className="text-[11px] text-muted-foreground/70">{item.label}</span>
                <Switch checked={item.checked} onCheckedChange={item.onChange} className="scale-[0.7]" aria-label={item.label} />
              </div>
            ))}
          </div>
  );

  // Card frame: full screen (the default) or framed. Saves only its own fields.
  const cardFrameEl = (
    <CardFrameSetting themeJson={s.themeJson} hasCover={!!s.coverUrl} onChange={(fields) => { lookChangeRef.current?.(); s.saveThemeField(fields); }} />
  );

  // ── Reposition: drag the photo or logo on the card ──
  const hasCustomPosition = !!s.identityPosition || !!s.logoCustomPosition;
  const repositionEl = (
    <div className="space-y-2 rounded-xl border border-border/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={repositionMode ? "default" : "outline"}
          size="sm"
          className="h-9 gap-2 [[data-editor-sheet]_&]:h-11"
          aria-pressed={repositionMode}
          onClick={() => setRepositionMode((v) => !v)}
        >
          <Move className="h-4 w-4" /> {repositionMode ? "Done repositioning" : "Reposition"}
        </Button>
        {hasCustomPosition && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 gap-1.5 text-muted-foreground [[data-editor-sheet]_&]:h-11"
            onClick={() => { s.handleIdentityPositionChange(null); s.handleLogoCustomPositionChange(null); }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset position
          </Button>
        )}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground" aria-live="polite">
        {repositionMode
          ? "Drag your photo or the logo on your cover. With a keyboard, Tab to it and use the arrow keys."
          : "Move your photo, or the logo on your cover, to a better spot."}
      </p>
    </div>
  );

  // ── A section's own fields. Typing shows on the card straight away; Save Changes keeps it. ──
  const fieldsFor = (sec: (typeof s.sections)[number]) => (
    <SectionEditor
      key={`${sec.id}:${editorNonce}`}
      inline
      sectionId={sec.id}
      sectionLabel={sec.label}
      content={(sec.content || {}) as SectionContent}
      templateDrawsTop={isV2HeaderLayout(s.previewTheme.header.layout)}
      open
      onOpenChange={(open) => {
        if (open) return;
        if (isCompact) { s.setEditingSection(null); return; }
        // Desktop: stay on the section; Cancel puts the saved wording back.
        setSectionDraft(null);
        setEditorNonce((n) => n + 1);
      }}
      onSave={(content) => { setSectionDraft(null); s.handleSectionContentSave(sec.id, content); }}
      onDraftChange={(content) => setSectionDraft({ id: sec.id, content })}
      profession={(s.profile as any)?.professions?.name ?? ""}
      userName={s.profile?.name ?? ""}
      company={s.profile?.company ?? ""}
      sectionEnabled={!!(sec as any).enabled}
      photoTemplateId={photoTemplateId}
    />
  );
  const sectionFields = editingSec ? fieldsFor(editingSec) : null;
  const socialSec = s.sections.find((sec) => sec.id === "social");
  const selectedLabel = !editingKnown ? "Card"
    : s.editingSection === "quote_calculator" ? "Instant Quote"
    : editingSec?.label ?? "Hero";

  // ════════════════════════════════════════════════
  //  RIGHT PANEL — Content / Style
  // ════════════════════════════════════════════════
  const tabClass = "relative text-[12px] h-full rounded-lg font-semibold text-muted-foreground transition-colors duration-200 data-[state=active]:bg-transparent data-[state=active]:text-accent-foreground data-[state=active]:shadow-none data-[state=inactive]:hover:bg-transparent data-[state=inactive]:hover:text-foreground";
  // The blue pill that slides to the open tab.
  const tabPill = (
    <motion.span
      layoutId="card-editor-tab-pill"
      aria-hidden
      data-tab-pill
      className="absolute inset-0 rounded-lg bg-accent shadow-sm"
      transition={{ type: "spring", stiffness: 480, damping: 38 }}
    />
  );
  const rightPanel = (
    <Tabs value={rightTab} onValueChange={(v) => setRightTab(v as "content" | "style")} className="w-full">
      <TabsList className="w-full grid grid-cols-2 h-11 mb-4 bg-muted/15 rounded-xl p-1 border border-border/10 shadow-sm">
        <TabsTrigger value="content" className={tabClass}>
          {rightTab === "content" && tabPill}
          <span className="relative flex items-center gap-1.5"><Pencil className="h-3.5 w-3.5" /> Content</span>
        </TabsTrigger>
        <TabsTrigger value="style" className={tabClass}>
          {rightTab === "style" && tabPill}
          <span className="relative flex items-center gap-1.5"><Palette className="h-3.5 w-3.5" /> Style</span>
        </TabsTrigger>
      </TabsList>

      {/* ── Content — the selected section's fields, or the card's own details ── */}
      <TabsContent value="content" className="mt-0 space-y-3">
        {!editingKnown && (
          <>
            <PanelSection title="Your Details" icon={Type} defaultOpen>{identityEl}</PanelSection>
            <PanelSection title={videoPanelTitle} icon={Video} defaultOpen>{cardVideoEl}</PanelSection>
            <PanelSection title="AI assistant" icon={Sparkles}>{receptionistEl}</PanelSection>
            <PanelSection title="Photo quote" icon={Camera}>{photoQuoteEl}</PanelSection>
            {templateSettingsEl && <PanelSection title="Template settings" icon={LayoutTemplate} defaultOpen>{templateSettingsEl}</PanelSection>}
            {templateTextEl && <PanelSection title="Template wording" icon={LayoutTemplate} defaultOpen>{templateTextEl}</PanelSection>}
            <PanelSection title="Action Buttons" icon={MousePointerClick} defaultOpen>{ctaEl}</PanelSection>
            <PanelSection title="Social Links" icon={Globe} defaultOpen>
              <div className="space-y-4">
                {socialSec && fieldsFor(socialSec)}
                {socialStyleEl}
              </div>
            </PanelSection>
          </>
        )}

        {editingKnown && s.editingSection === "hero" && (
          <>
            {canReposition && repositionEl}
            <PanelSection title="Your Details" icon={Type} defaultOpen>{identityEl}</PanelSection>
            <PanelSection title={videoPanelTitle} icon={Video} defaultOpen>{cardVideoEl}</PanelSection>
            <PanelSection title="AI assistant" icon={Sparkles}>{receptionistEl}</PanelSection>
            <PanelSection title="Photo quote" icon={Camera}>{photoQuoteEl}</PanelSection>
            {templateSettingsEl && <PanelSection title="Template settings" icon={LayoutTemplate} defaultOpen>{templateSettingsEl}</PanelSection>}
            {templateTextEl && <PanelSection title="Template wording" icon={LayoutTemplate} defaultOpen>{templateTextEl}</PanelSection>}
            <PanelSection title="Action Buttons" icon={MousePointerClick} defaultOpen>{ctaEl}</PanelSection>
            {editingSec && <PanelSection title="Headline" icon={Pencil} defaultOpen>{sectionFields}</PanelSection>}
          </>
        )}

        {editingKnown && s.editingSection === "social" && (
          <>
            {sectionFields}
            <PanelSection title="Button Style" icon={Globe} defaultOpen>{socialStyleEl}</PanelSection>
          </>
        )}

        {editingKnown && s.editingSection !== "hero" && s.editingSection !== "social" && sectionFields}
      </TabsContent>

      {/* ── Style — presets, theme, colours, typography, photos, layout ── */}
      <TabsContent value="style" className="mt-0 space-y-3">
        <PanelSection title="Style Presets" icon={Sparkles} defaultOpen>
          {stylePresetsEl}
        </PanelSection>

        <Button variant="outline" className="w-full h-10 text-[12px] gap-2 border-border/20 hover:border-primary/25 hover:bg-primary/[0.03] rounded-xl shadow-sm transition-all duration-200" onClick={() => s.setThemeEditorOpen(true)}>
          <Sliders className="h-3.5 w-3.5" /> Full Theme Editor
        </Button>

        <PanelSection title="Colors" icon={Palette}>
          {colorsEl}
        </PanelSection>

        <PanelSection title="Text" icon={Type} openKey={textFocus?.n}>
          {typographyEl}
        </PanelSection>

        <PanelSection title="Photos" icon={Camera}>
          {photoToolsEl}
          {photoImportEl}
        </PanelSection>

        <PanelSection title="Card frame" icon={Smartphone}>
          {cardFrameEl}
        </PanelSection>

        <PanelSection title="Layout" icon={Settings2}>
          {displayEl}
        </PanelSection>
      </TabsContent>
    </Tabs>
  );

  // ── Mobile tab config ──
  // Keep the section list at least ~260px wide so names, pencil, "..." and switch all fit on small laptops.
  const leftPanelPct = (() => {
    if (typeof window === "undefined") return 22;
    const editorWidth = Math.max(600, window.innerWidth - 256);
    return Math.min(34, Math.max(22, Math.ceil((260 / editorWidth) * 100)));
  })();

  // ── Phone sheet ──
  const closeSheet = () => { setPanel(null); s.setEditingSection(null); };
  const draftSections = sectionDraft
    ? s.sections.map((sec) => (sec.id === sectionDraft.id ? { ...sec, content: sectionDraft.content } : sec))
    : s.sections;
  // A hovered template also shows its section order, without saving it.
  const previewSections = hoverTemplate ? applyTemplateSections(hoverTemplate, draftSections) : draftSections;
  const sheetTitle = sheetView === "section"
    ? (s.editingSection === "quote_calculator" ? "Instant Quote" : editingSec?.label ?? "Hero")
    : sheetView === "style" ? "Style" : sheetView === "improve" ? "Improve my card" : sheetView === "templates" ? "Templates" : "Sections";
  const sheetBack = sheetView === "section" && panel
    ? () => s.setEditingSection(null)
    : sheetView === "improve" ? () => setPanel("sections") : sheetView === "templates" ? () => setPanel("style") : undefined;
  return (
    <MotionConfig reducedMotion="user">
    <BrandLogoProvider brand={logoOwn ? null : brandLogo ?? null}>
    <div
      ref={setRootEl}
      data-card-editor-root
      className="flex flex-col -mx-4 md:-mx-6 lg:-mx-8 -mt-4 md:-mt-6 lg:-mt-8 max-lg:-mb-20 lg:-mb-8"
      style={{ height: `calc(100dvh - ${bounds.top}px)`, ...(bounds.below ? { marginTop: 8 } : {}) }}
    >

      {/* ── Top Bar ── */}
      <CardBuilderHeader
        globalSaveState={s.globalSaveState}
        published={s.published}
        onPublishToggle={s.handlePublishToggle}
        handle={cardPath(s.profile?.handle, s.card as any)}
        name={s.profile?.name}
        onAskAssistant={() => setAssistantOpen(true)}
        onDesignAssistant={() => setAiAssistantOpen(true)}
        onWriteCopy={s.handleAIGenerate}
        isWriting={s.isGenerating}
        cardSwitcher={<CardSwitcher handle={s.profile?.handle} activeCardId={s.activeCardId} />}
        shareSheetOpen={shareSheetOpen}
        onShareSheetOpenChange={setShareSheetOpen}
      />


      {/* ══════════════════════════════════════════════════ */}
      {/*  DESKTOP — Three-panel layout                     */}
      {/* ══════════════════════════════════════════════════ */}
      {!isCompact && (
      <div className="hidden lg:flex flex-1 min-h-0">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          {/* Left Panel — Section Library */}
          <ResizablePanel ref={leftPanelRef} defaultSize={leftPanelPct} minSize={Math.min(leftPanelPct, 30)} maxSize={Math.max(46, leftPanelPct)}>
            <div className="h-full flex flex-col bg-background/80 backdrop-blur-sm">
              <div className="flex-1 overflow-y-auto scrollbar-thin">
                <div className="p-2 space-y-1 min-w-0">
                  {leftPanel}
                </div>
              </div>
            </div>
          </ResizablePanel>

          <ResizableHandle className="w-[3px] bg-transparent hover:bg-primary/15 transition-colors duration-200 data-[resize-handle-active]:bg-primary/30 relative after:absolute after:inset-y-0 after:-left-px after:w-px after:bg-border/10" />

          {/* Center Panel — Preview Canvas */}
          <ResizablePanel defaultSize={67 - leftPanelPct} minSize={30}>
            <div data-card-stage className="card-editor-stage h-full flex flex-col">
              <div ref={setPreviewAreaEl} data-card-preview-area className="flex-1 overflow-auto">
                <div className="flex min-h-full w-fit min-w-full flex-col items-center gap-4 px-4 pt-4 pb-20">
                  {/* Phone / Tablet switch */}
                  <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border/40 bg-background p-0.5 shadow-sm" role="group" aria-label="Preview size">
                    {([
                      { id: "phone" as const, icon: Smartphone, label: "Phone" },
                      { id: "tablet" as const, icon: Tablet, label: "Tablet" },
                    ]).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setPreviewDevice(d.id)}
                        aria-pressed={previewDevice === d.id}
                        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          previewDevice === d.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <d.icon className="h-3.5 w-3.5" />
                        {d.label}
                      </button>
                    ))}
                  </div>

                  {/* One phone frame, drawn by the preview itself */}
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="shrink-0"
                    style={{ zoom: frameZoom }}
                  >
                    {/* Leans a little toward the mouse; flat while the photo or logo is being moved */}
                    <TiltFrame disabled={repositionMode}>
                    <CardBuilderPreview
                      {...previewProps}
                      sections={previewSections}
                      setEditingSection={selectSection}
                      onHeaderTap={() => selectSection("hero")}
                      activeSectionId={editingKnown ? s.editingSection : null}
                      repositionMode={repositionMode}
                      hoverHints
                      scale={frameZoom}
                      previewDevice={previewDevice}
                      hideToolbar
                    />
                    </TiltFrame>
                  </motion.div>
                </div>
              </div>
            </div>
          </ResizablePanel>

          <ResizableHandle className="w-[3px] bg-transparent hover:bg-primary/15 transition-colors duration-200 data-[resize-handle-active]:bg-primary/30 relative after:absolute after:inset-y-0 after:-left-px after:w-px after:bg-border/10" />

          {/* Right Panel — Design Controls */}
          <ResizablePanel ref={rightPanelRef} defaultSize={33} minSize={24} maxSize={42}>
            <div className="h-full flex flex-col bg-background/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border/15 shrink-0 min-h-[56px]">
                <div className="h-7 w-7 shrink-0 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center shadow-sm ring-1 ring-primary/10">
                  <Settings2 className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 data-testid="editor-panel-title" className="text-[13px] font-semibold text-foreground leading-tight truncate">{selectedLabel}</h2>
                  <span className="text-[10px] text-muted-foreground block truncate">
                    {editingKnown ? "Section settings" : "Name, buttons and links"}
                  </span>
                </div>
                {editingKnown && (
                  <TooltipProvider delayDuration={200}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 rounded-lg"
                          aria-label="Close section settings"
                          onClick={() => s.setEditingSection(null)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">Back to card settings</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
              <div className="flex-1 overflow-y-auto scrollbar-thin">
                <div className="p-4">
                  {rightPanel}
                </div>
              </div>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
      )}

      {/* ══════════════════════════════════════════════════ */}
      {/*  PHONE AND TABLET — card first, settings in a sheet */}
      {/* ══════════════════════════════════════════════════ */}
      {isCompact && (
        <div className="lg:hidden flex-1 flex flex-col min-h-0">
          <div data-card-stage className="card-editor-stage flex-1 min-h-0">
          <div ref={compactScrollRef} data-card-scroll className="h-full overflow-y-auto overflow-x-hidden overscroll-contain">
            <div className="md:py-4" style={{ paddingBottom: sheetOpen ? "50dvh" : undefined }}>
              <CardBuilderPreview
                {...previewProps}
                sections={previewSections}
                frameless
                onHeaderTap={() => s.setEditingSection("hero")}
                activeSectionId={sheetOpen ? s.editingSection : null}
                repositionMode={repositionMode}
              />
            </div>
          </div>
          </div>

          {/* Repositioning: the sheet is out of the way; this strip brings it back */}
          {repositionMode && (
            <div className="shrink-0 flex items-center gap-3 border-t border-primary/20 bg-primary/5 px-3 py-2">
              <Move className="h-4 w-4 shrink-0 text-primary" />
              <p className="min-w-0 flex-1 text-xs leading-snug text-foreground" aria-live="polite">Drag your photo, or the logo on your cover.</p>
              <Button size="sm" className="h-11 shrink-0 px-4" onClick={() => setRepositionMode(false)}>Done</Button>
            </div>
          )}

          {/* Bottom bar */}
          <nav
            aria-label="Card editor"
            className="shrink-0 grid grid-cols-3 gap-1 border-t border-border/50 bg-background px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))]"
          >
            {([
              { id: "sections", label: "Sections", icon: Layers, run: () => { s.setEditingSection(null); setPanel("sections"); } },
              { id: "style", label: "Style", icon: Palette, run: () => { s.setEditingSection(null); setPanel("style"); } },
              { id: "share", label: "Share", icon: Share2, run: () => { closeSheet(); setShareSheetOpen(true); } },
            ]).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={b.run}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  panel === b.id && sheetOpen ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`}
              >
                <b.icon className="h-5 w-5" />
                {b.label}
              </button>
            ))}
          </nav>

          <EditorBottomSheet
            open={sheetOpen}
            onOpenChange={(open) => { if (!open) closeSheet(); }}
            title={sheetTitle}
            onBack={sheetBack}
            viewKey={sheetView}
            bounds={bounds}
          >
            {/* Sections / Style switch, with the blue pill that slides between them */}
            {(sheetView === "sections" || sheetView === "style") && (
              <div role="tablist" aria-label="Card settings" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1">
                {([
                  { id: "sections" as const, label: "Sections", icon: Layers },
                  { id: "style" as const, label: "Style", icon: Palette },
                ]).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={sheetView === t.id}
                    onClick={() => setPanel(t.id)}
                    className={`relative flex min-h-[44px] items-center justify-center rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      sheetView === t.id ? "text-accent-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {sheetView === t.id && (
                      <motion.span
                        layoutId="card-editor-sheet-pill"
                        aria-hidden
                        data-tab-pill
                        className="absolute inset-0 rounded-lg bg-accent shadow-sm"
                        transition={{ type: "spring", stiffness: 480, damping: 38 }}
                      />
                    )}
                    <span className="relative flex items-center gap-2"><t.icon className="h-4 w-4" /> {t.label}</span>
                  </button>
                ))}
              </div>
            )}

            {sheetView === "sections" && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setPanel("improve")}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Sparkles className="h-5 w-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">Improve my card</span>
                    <span className="block text-xs text-muted-foreground">Tips and AI help for your card</span>
                  </span>
                  <ScoreRing score={cardScore} size={36} />
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
                <MobileSectionsList
                  sections={s.sections}
                  setSections={s.setSections}
                  toggleSection={s.toggleSection}
                  onOpenSection={s.setEditingSection}
                  saveSections={s.saveSections}
                  onReorder={markSectionsOrdered}
                />
                <TrustSectionRow premium={!!skinForLayout(s.previewTheme.header.layout)} />
                <Button variant="outline" className="h-12 w-full gap-2 border-dashed" onClick={() => setBlockMarketOpen(true)}>
                  <Plus className="h-4 w-4" /> Add section
                </Button>
              </div>
            )}

            {sheetView === "improve" && (
              <div className="space-y-3">
                <ImproveMyCard
                  sections={s.sections}
                  profile={s.profile}
                  avatarUrl={s.avatarUrl}
                  coverUrl={s.coverUrl}
                  onToggleSection={s.toggleSection}
                  onSectionContentSave={s.handleSectionContentSave}
                  onScrollToSection={(id) => s.setEditingSection(id)}
                />
                <BuilderAISuggestions {...suggestionProps} />
                <Button className="h-12 w-full gap-2" onClick={() => setAiAssistantOpen(true)}>
                  <Sparkles className="h-4 w-4" /> AI Design Assistant
                </Button>
                <Button variant="outline" className="h-12 w-full gap-2" onClick={s.handleAIGenerate} disabled={s.isGenerating}>
                  {s.isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {s.isGenerating ? "Writing…" : "AI Write Copy"}
                </Button>
                {aiDraftEl}
                <Button variant="outline" className="h-12 w-full gap-2" onClick={() => { closeSheet(); setAssistantOpen(true); }}>
                  <Sparkles className="h-4 w-4" /> Ask the card assistant
                </Button>
              </div>
            )}

            {sheetView === "templates" && <TemplateCarousel {...templatePickerProps} maxSlideHeight={280} />}

            {sheetView === "style" && (
              <div className="space-y-3">
                <div>
                  <h3 className="mb-1 px-1 text-sm font-semibold text-foreground">Templates</h3>
                  <TemplateCarousel {...templatePickerProps} maxSlideHeight={280} />
                </div>
                <PanelSection title="Style Presets" icon={Sparkles} defaultOpen>{stylePresetsEl}</PanelSection>
                <Button variant="outline" className="h-12 w-full gap-2" onClick={() => s.setThemeEditorOpen(true)}>
                  <Sliders className="h-4 w-4" /> Full Theme Editor
                </Button>
                <PanelSection title="Colors" icon={Palette} defaultOpen>{colorsEl}</PanelSection>
                <PanelSection title="Text" icon={Type} defaultOpen openKey={textFocus?.n}>{typographyEl}</PanelSection>
                <PanelSection title="Photos" icon={Camera}>
                  {photoToolsEl}
                  {photoImportEl}
                </PanelSection>
                <PanelSection title="Card frame" icon={Smartphone}>{cardFrameEl}</PanelSection>
                <PanelSection title="Social Links" icon={Globe}>{socialStyleEl}</PanelSection>
                <PanelSection title="Display Settings" icon={Settings2}>{displayEl}</PanelSection>
              </div>
            )}

            {sheetView === "section" && s.editingSection === "hero" && (
              <div className="space-y-3">
                {canReposition && repositionEl}
                <PanelSection title="Your Details" icon={Type} defaultOpen>{identityEl}</PanelSection>
            <PanelSection title={videoPanelTitle} icon={Video} defaultOpen>{cardVideoEl}</PanelSection>
            <PanelSection title="AI assistant" icon={Sparkles}>{receptionistEl}</PanelSection>
            <PanelSection title="Photo quote" icon={Camera}>{photoQuoteEl}</PanelSection>
            {templateSettingsEl && <PanelSection title="Template settings" icon={LayoutTemplate} defaultOpen>{templateSettingsEl}</PanelSection>}
            {templateTextEl && <PanelSection title="Template wording" icon={LayoutTemplate} defaultOpen>{templateTextEl}</PanelSection>}
                <PanelSection title="Action Buttons" icon={MousePointerClick} defaultOpen>{ctaEl}</PanelSection>
                {editingSec && (
                  <PanelSection title="Headline" icon={Pencil} defaultOpen>
                    {sectionFields}
                  </PanelSection>
                )}
              </div>
            )}

            {sheetView === "section" && s.editingSection !== "hero" && sectionFields}
            {/* The desktop list removes a section from its "..." menu; on the phone it is here. */}
            {sheetView === "section" && editingSec && !["hero", "contact", "social"].includes(editingSec.id) && (
              <Button
                variant="ghost"
                className="mt-4 h-12 w-full gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => { const id = editingSec.id; closeSheet(); handleDeleteSection(id); }}
              >
                <Trash2 className="h-4 w-4" /> Remove this section
              </Button>
            )}
          </EditorBottomSheet>
        </div>
      )}

      {/* ── Dialogs ── */}
      <CardThemeEditor
        open={s.themeEditorOpen}
        onOpenChange={s.setThemeEditorOpen}
        currentOverrides={s.currentThemeOverrides}
        stylePackPalettes={(s.stylePack?.default_palettes as any[]) ?? undefined}
        stylePackFonts={
          s.stylePack?.theme_tokens
            ? { primary: (s.stylePack.theme_tokens as any).fontPrimary ?? "Inter", secondary: (s.stylePack.theme_tokens as any).fontSecondary ?? "Inter" }
            : undefined
        }
        stylePackTokens={(s.stylePack?.theme_tokens as Record<string, any>) ?? undefined}
        onSave={s.handleThemeSave}
        onPreview={s.handleThemePreview}
        textDefaults={textDefaults}
      />

      <CardAssistant
        context={{
          name: s.profile?.name || "",
          profession: s.professionName,
          company: s.profile?.company || undefined,
          sections: s.sections.filter((sec) => sec.enabled).map((sec) => sec.label).join(", "),
          hasAvatar: !!s.avatarUrl,
          hasBackdrop: !!s.coverUrl,
          cardStatus: s.published ? "published" : "draft",
        }}
        sectionTargets={s.sections.map((sec) => ({ id: sec.id, label: sec.label, enabled: sec.enabled }))}
        onCopyToSection={s.handleCopyToSection}
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
        hideTrigger
      />

      <PhotoImportDialog
        open={photoImportOpen}
        onOpenChange={setPhotoImportOpen}
        profession={s.professionName}
        onImportComplete={handlePhotoImport}
      />

      <ContentImportDialog
        open={contentImportOpen}
        onOpenChange={setContentImportOpen}
        onImportComplete={handleContentImport}
      />

      <BlockMarketplaceDialog
        open={blockMarketOpen}
        onOpenChange={setBlockMarketOpen}
        installedBlockIds={installedBlockIds}
        onInstallBlock={handleInstallBlock}
        userPlan={planKey}
        missingSections={Object.entries(SECTION_LABELS).filter(([id]) => !s.sections.some((sec) => sec.id === id)).map(([id, label]) => ({ id, label }))}
        onAddSection={(id) => {
          if (s.sections.some((sec) => sec.id === id)) return;
          const next = [...s.sections, { id, label: SECTION_LABELS[id] ?? id, enabled: true, content: {} }];
          s.setSections(next);
          s.saveSections(next, true);
          setBlockMarketOpen(false);
          toast.success(`${SECTION_LABELS[id] ?? "Section"} added`);
        }}
      />

      <AIDesignAssistantDialog
        open={aiAssistantOpen}
        onOpenChange={setAiAssistantOpen}
        onCardGenerated={handleAICardGenerated}
        userName={s.profile?.name || undefined}
        userCompany={s.profile?.company || undefined}
        userProfession={s.professionName}
        isPro={isPro}
      />

      <UpgradeTemplateSheet template={getWholeTemplate(upgradeTemplateId) ?? null} data={templateData} keepColours={keepColours} onClose={() => setUpgradeTemplateId(null)} />
      <TemplateCoach open={coachOpen} onDone={() => setCoachOpen(false)} />

      <CardCompleteCelebration fire={completeFire} />
    </div>
    </BrandLogoProvider>
    </MotionConfig>
  );
}

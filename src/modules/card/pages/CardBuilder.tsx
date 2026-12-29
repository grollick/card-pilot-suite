import CardTemplateChooser from "@/modules/card/components/CardTemplateChooser";
import StylePresetSelector, { type StylePreset } from "@/modules/card/components/StylePresetSelector";
import {
  Palette, Pencil, Camera, Globe, Layers, Sliders, LayoutTemplate,
  Sparkles, Loader2, MousePointerClick, Crown, Plus, Eye, Smartphone,
  Type, PaintBucket, LayoutGrid, ChevronDown, ChevronRight, Settings2, Download, Share2, Move,
} from "lucide-react";
import BlockMarketplaceDialog from "@/modules/card/components/BlockMarketplaceDialog";
import { canAccessBlock, type MarketplaceBlock } from "@/lib/blockMarketplace";
import AIDesignAssistantDialog, { type AICardResult } from "@/modules/card/components/AIDesignAssistantDialog";
import ImproveMyCard from "@/modules/card/components/ImproveMyCard";
import { Button } from "@/components/ui/button";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import PhotoImportDialog, { type ImportedProject } from "@/modules/card/components/PhotoImportDialog";
import ContentImportDialog, { type ImportResult } from "@/modules/card/components/ContentImportDialog";
import CardPhotoTools from "@/modules/card/components/CardPhotoTools";
import SectionEditor, { type SectionContent } from "@/modules/card/components/SectionEditor";
import CardAssistant from "@/modules/card/components/CardAssistant";
import CardThemeEditor from "@/modules/card/components/CardThemeEditor";
import CardBuilderHeader from "@/modules/card/components/CardBuilderHeader";
import CardSwitcher from "@/modules/card/components/CardSwitcher";

import CardBuilderIdentity from "@/modules/card/components/CardBuilderIdentity";
import CardBuilderSections from "@/modules/card/components/CardBuilderSections";
import CardBuilderPreview from "@/modules/card/components/CardBuilderPreview";
import EditorBottomSheet from "@/modules/card/components/EditorBottomSheet";
import MobileSectionsList from "@/modules/card/components/MobileSectionsList";
import BuilderAISuggestions from "@/modules/card/components/BuilderAISuggestions";
import BuilderSectionLibrary from "@/modules/card/components/BuilderSectionLibrary";
import TemplateSelector from "@/modules/card/components/TemplateSelector";
import { getTemplate } from "@/lib/cardTemplates";
import { useCardBuilderState } from "@/hooks/useCardBuilderState";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { motion } from "framer-motion";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import CtaEditor from "@/modules/card/components/CtaEditor";
import AskForMoreRoom, { BETA_UPGRADE_MESSAGE } from "@/components/beta/AskForMoreRoom";

const TEMPLATE_STYLE_PALETTES: Record<string, { primary: string; secondary: string; accent: string; background: string }> = {
  Modern: { primary: "#2563eb", secondary: "#0f172a", accent: "#14b8a6", background: "#f8fafc" },
  Elegant: { primary: "#9f1239", secondary: "#3f1d2e", accent: "#d4a017", background: "#fffaf3" },
  Bold: { primary: "#dc2626", secondary: "#111827", accent: "#f59e0b", background: "#fff7ed" },
  Minimal: { primary: "#374151", secondary: "#111827", accent: "#6b7280", background: "#f9fafb" },
};

/* ── Collapsible section wrapper ── */
function PanelSection({ title, icon: Icon, children, defaultOpen = false, badge }: {
  title: string; icon: typeof Layers; children: React.ReactNode; defaultOpen?: boolean; badge?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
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
  const s = useCardBuilderState();
  const { user } = useAuth();
  const { planKey } = usePlanLimits();
  const isPro = planKey !== "starter";
  const isCompact = useIsCompact();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [showTemplateChooser, setShowTemplateChooser] = useState(false);
  const [photoImportOpen, setPhotoImportOpen] = useState(false);
  const [contentImportOpen, setContentImportOpen] = useState(false);
  const [rightTab, setRightTab] = useState("info");
  const [previewDevice, setPreviewDevice] = useState<"phone" | "tablet">("phone");
  const [blockMarketOpen, setBlockMarketOpen] = useState(false);
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  // ── Phone editor: one bottom sheet, one share sheet ──
  const [panel, setPanel] = useState<"sections" | "style" | "improve" | null>(null);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [repositionMode, setRepositionMode] = useState(false);
  const [sectionDraft, setSectionDraft] = useState<{ id: string; content: SectionContent } | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState({ top: 56, left: 0, width: 0, below: false });
  const compactScrollRef = useRef<HTMLDivElement>(null);

  const editingKnown = !!s.editingSection && (s.editingSection === "hero" || s.sections.some((sec) => sec.id === s.editingSection));
  const sheetView: "section" | "sections" | "style" | "improve" | null = editingKnown ? "section" : panel;
  const sheetOpen = isCompact && sheetView !== null;

  // Where the editor sits on the page, so it can fill the screen below the top bar
  // and the sheet can line up with it (beside the side menu on tablets).
  useLayoutEffect(() => {
    if (!rootEl || !isCompact) return;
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
    if (rootEl.parentElement) ro.observe(rootEl.parentElement);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [rootEl, isCompact]);

  // Unsaved typing belongs to one section only.
  useEffect(() => { setSectionDraft(null); }, [s.editingSection]);

  // Bring the part being edited into view above the sheet.
  useEffect(() => {
    if (!sheetOpen || !s.editingSection) return;
    const id = s.editingSection;
    const frame = requestAnimationFrame(() => {
      const scroller = compactScrollRef.current;
      const target = scroller?.querySelector<HTMLElement>(
        `[data-card-section="${CSS.escape(id)}"]`,
      ) ?? (id === "hero" ? scroller?.querySelector<HTMLElement>("[data-card-header]") : null);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [sheetOpen, s.editingSection]);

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
  const [activePresetId, setActivePresetId] = useState<string | null>(
    () => (s.card?.theme_json as any)?.style_preset_id ?? null
  );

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
      ...(result.theme.font_primary && { fonts: { primary: result.theme.font_primary, secondary: result.theme.font_secondary || result.theme.font_primary } }),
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
    setSelectedTemplateId(templateId);
    const template = getTemplate(templateId);
    if (!template) return;
    const newSections = template.sections.map(ts => {
      const existing = s.sections.find(es => es.id === ts.id);
      return { id: ts.id, label: existing?.label || ts.id.charAt(0).toUpperCase() + ts.id.slice(1).replace(/_/g, " "), enabled: ts.enabled, content: existing?.content };
    });
    s.sections.forEach(es => { if (!newSections.find(ns => ns.id === es.id)) newSections.push({ ...es, enabled: false } as any); });
    s.setSections(newSections);
    s.saveSections(newSections, true);
    const palette = TEMPLATE_STYLE_PALETTES[template.style];
    if (palette) s.saveThemeField({ palette: { ...palette } });
  };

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
    const next = s.sections.filter((sec) => sec.id !== id);
    s.setSections(next);
    s.saveSections(next, true);
    toast.success("Section removed");
  };

  const editingSec = s.sections.find((sec) => sec.id === s.editingSection);

  // Avatar theme props
  const avatarThemeProps = {
    avatarShape: s.previewTheme.header.avatarShape,
    onAvatarShapeChange: (shape: any) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarShape: shape } } });
    },
    avatarBorderWidth: ((s.card?.theme_json as any)?.tokens?.header?.avatarBorderWidth) ?? 3,
    onAvatarBorderWidthChange: (val: number) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBorderWidth: val } } });
    },
    avatarSize: ((s.card?.theme_json as any)?.tokens?.header?.avatarSize) ?? 80,
    onAvatarSizeChange: (val: number) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarSize: val } } });
    },
    avatarBannerText: ((s.card?.theme_json as any)?.tokens?.header?.avatarBannerText) ?? "",
    onAvatarBannerTextChange: (val: string) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerText: val } } });
    },
    avatarBannerBg: ((s.card?.theme_json as any)?.tokens?.header?.avatarBannerBg) ?? "",
    onAvatarBannerBgChange: (val: string) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerBg: val } } });
    },
    avatarBannerPosition: ((s.card?.theme_json as any)?.tokens?.header?.avatarBannerPosition) ?? "bottom",
    onAvatarBannerPositionChange: (val: string) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
      s.saveThemeField({ tokens: { ...existing, header: { ...(existing.header ?? {}), avatarBannerPosition: val } } });
    },
    avatarBannerAnimation: ((s.card?.theme_json as any)?.tokens?.header?.avatarBannerAnimation) ?? "none",
    onAvatarBannerAnimationChange: (val: string) => {
      const existing = (s.card?.theme_json as any)?.tokens ?? {};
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

  // ── Shared preview props ──
  const previewProps = {
    profile: s.profile, previewTheme: s.previewTheme,
    currentThemeOverrides: s.currentThemeOverrides, sections: s.sections,
    coverUrl: s.coverUrl, coverOffsetY: s.coverOffsetY, coverFlipX: s.coverFlipX, coverHeight: s.coverHeight,
    avatarUrl: s.avatarUrl, avatarBgColor: s.avatarBgColor, avatarRotation: s.avatarRotation,
    logoUrl: s.logoUrl, logoFrostedBg: s.logoFrostedBg, logoPosition: s.logoPosition,
    logoSize: s.logoSize, logoOpacity: s.logoOpacity, logoPadding: s.logoPadding,
    logoNameGap: s.logoNameGap, logoVerticalAlign: s.logoVerticalAlign,
    ctaConfig: s.ctaConfig, ctaIconsOnly: s.ctaIconsOnly,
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
  };

  // ════════════════════════════════════════════════
  //  LEFT PANEL — Section Library (minimal)
  // ════════════════════════════════════════════════
  const leftPanel = (
    <div className="space-y-2">
      <PanelSection title="Templates" icon={LayoutTemplate} defaultOpen={false}>
        <TemplateSelector
          selectedTemplateId={selectedTemplateId}
          onSelect={handleApplyTemplate}
          professionName={s.professionName}
          compact
        />
      </PanelSection>

      <PanelSection title="Sections" icon={Layers}>
        <BuilderSectionLibrary
          sections={s.sections}
          setSections={s.setSections}
          toggleSection={s.toggleSection}
          setEditingSection={s.setEditingSection}
          saveSections={s.saveSections}
          onDuplicate={handleDuplicateSection}
          onDelete={handleDeleteSection}
        />
      </PanelSection>

      <Button
        variant="ghost"
        size="sm"
        className="w-full gap-1.5 text-[11px] text-muted-foreground/50 hover:text-primary border border-dashed border-border/20 hover:border-primary/25 hover:bg-primary/[0.03] h-9 mt-2 rounded-xl transition-all duration-200"
        onClick={() => setBlockMarketOpen(true)}
      >
        <Plus className="h-3 w-3" />
        Add Section
      </Button>

      <div className="h-px bg-border/20 my-2" />

      <PanelSection title="AI Tools" icon={Sparkles} defaultOpen={false}>
        <div className="space-y-2">
          <Button size="sm" className="w-full gap-1.5 h-9 text-[11px] rounded-lg" onClick={() => setAiAssistantOpen(true)}>
            <Sparkles className="h-3 w-3" /> AI Design Assistant
          </Button>
          <Button variant="outline" size="sm" className="w-full h-9 text-[11px] rounded-lg" onClick={s.handleAIGenerate} disabled={s.isGenerating}>
            {s.isGenerating ? <Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1.5" />}
            {s.isGenerating ? "Writing…" : "AI Write Copy"}
          </Button>
        </div>
      </PanelSection>

      <ImproveMyCard
        sections={s.sections}
        profile={s.profile}
        avatarUrl={s.avatarUrl}
        coverUrl={s.coverUrl}
        onToggleSection={s.toggleSection}
        onSectionContentSave={s.handleSectionContentSave}
        onScrollToSection={(id) => s.setEditingSection(id)}
      />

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
  const identityEl = (
          <CardBuilderIdentity
            profile={s.profile} editName={s.editName} setEditName={s.setEditName}
            editCompany={s.editCompany} setEditCompany={s.setEditCompany}
            editJobTitle={s.editJobTitle} setEditJobTitle={s.setEditJobTitle}
            jobTitle={s.jobTitle} setJobTitle={s.setJobTitle}
            boldLastName={s.boldLastName} setBoldLastName={s.setBoldLastName}
            uppercaseName={s.uppercaseName} setUppercaseName={s.setUppercaseName}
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
          />
  );

  const ctaEl = (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Icons only</span>
              <Switch checked={s.ctaIconsOnly} onCheckedChange={(v) => { s.setCtaIconsOnly(v); s.saveThemeField({ cta_icons_only: v }); }} className="scale-[0.7]" />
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
          {...avatarThemeProps}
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

  const stylePresetsEl = (
          <StylePresetSelector
            activePresetId={activePresetId}
            isPro={isPro}
            onSelect={(preset: StylePreset) => {
              setActivePresetId(preset.id);
              s.saveThemeField({
                palette: { ...preset.palette },
                fonts: { ...preset.fonts },
                tokens: { ...preset.tokens },
                style_preset_id: preset.id,
              });
            }}
            onUpgrade={() => { toast(BETA_UPGRADE_MESSAGE); }}
          />
  );

  const colorsEl = (
          <div className="grid grid-cols-4 gap-2.5">
            {[
              { label: "Primary", color: s.previewTheme.palette.primary },
              { label: "Secondary", color: s.previewTheme.palette.secondary },
              { label: "Accent", color: s.previewTheme.palette.accent },
              { label: "Background", color: s.previewTheme.palette.background },
            ].map((c) => (
              <div key={c.label} className="text-center group cursor-pointer">
                <div
                  className="h-10 rounded-xl border border-border/20 shadow-sm transition-all duration-200 cursor-pointer group-hover:scale-105 group-hover:shadow-md group-hover:ring-2 group-hover:ring-primary/20"
                  style={{ background: c.color }}
                />
                <span className="text-[9px] text-muted-foreground/60 mt-1.5 block font-medium">{c.label}</span>
              </div>
            ))}
          </div>
  );

  const typographyEl = (
          <div className="rounded-xl border border-border/15 p-3.5 space-y-3 bg-gradient-to-b from-muted/10 to-transparent">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground/60">Heading</span>
              <span className="font-semibold text-foreground/80" style={{ fontFamily: s.previewTheme.fonts.primary }}>{s.previewTheme.fonts.primary}</span>
            </div>
            <div className="h-px bg-border/10" />
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground/60">Body</span>
              <span className="font-medium text-foreground/80" style={{ fontFamily: s.previewTheme.fonts.secondary }}>{s.previewTheme.fonts.secondary}</span>
            </div>
          </div>
  );

  const socialStyleEl = (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">Icons only</span>
              <Switch checked={s.socialIconsOnly} onCheckedChange={(v) => { s.setSocialIconsOnly(v); s.saveThemeField({ social_icons_only: v }); }} className="scale-[0.7]" />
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
                <input type="color" value={s.socialBtnColor || "#4361ee"}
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
              { label: "CTA icons only", checked: s.ctaIconsOnly, onChange: (v: boolean) => { s.setCtaIconsOnly(v); s.saveThemeField({ cta_icons_only: v }); } },
              { label: "Scan to Save", checked: (s.card?.theme_json as any)?.scan_to_save === true, onChange: (v: boolean) => { s.saveThemeField({ scan_to_save: v }); } },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between py-1">
                <span className="text-[11px] text-muted-foreground/70">{item.label}</span>
                <Switch checked={item.checked} onCheckedChange={item.onChange} className="scale-[0.7]" />
              </div>
            ))}
          </div>
  );

  // ════════════════════════════════════════════════
  //  RIGHT PANEL — Info / Photos / Design / Layout
  // ════════════════════════════════════════════════
  const rightPanel = (
    <Tabs value={rightTab} onValueChange={setRightTab} className="w-full">
      <TabsList className="w-full grid grid-cols-4 h-11 mb-4 bg-muted/15 rounded-xl p-1 border border-border/10 shadow-sm">
        <TabsTrigger value="info" className="text-[10px] gap-1 h-full rounded-lg font-semibold data-[state=active]:bg-background data-[state=active]:shadow-md data-[state=active]:ring-1 data-[state=active]:ring-border/10 transition-all duration-200">
          <Pencil className="h-3 w-3" /> Info
        </TabsTrigger>
        <TabsTrigger value="photos" className="text-[10px] gap-1 h-full rounded-lg font-semibold data-[state=active]:bg-background data-[state=active]:shadow-md data-[state=active]:ring-1 data-[state=active]:ring-border/10 transition-all duration-200">
          <Camera className="h-3 w-3" /> Photos
        </TabsTrigger>
        <TabsTrigger value="design" className="text-[10px] gap-1 h-full rounded-lg font-semibold data-[state=active]:bg-background data-[state=active]:shadow-md data-[state=active]:ring-1 data-[state=active]:ring-border/10 transition-all duration-200">
          <PaintBucket className="h-3 w-3" /> Design
        </TabsTrigger>
        <TabsTrigger value="layout" className="text-[10px] gap-1 h-full rounded-lg font-semibold data-[state=active]:bg-background data-[state=active]:shadow-md data-[state=active]:ring-1 data-[state=active]:ring-border/10 transition-all duration-200">
          <LayoutGrid className="h-3 w-3" /> Layout
        </TabsTrigger>
      </TabsList>

      {/* ── Info Tab — Name, title, company, CTAs ── */}
      <TabsContent value="info" className="mt-0 space-y-3">
        <PanelSection title="Your Details" icon={Type} defaultOpen>
          {identityEl}
        </PanelSection>

        <PanelSection title="Action Buttons" icon={MousePointerClick} defaultOpen>
          {ctaEl}
        </PanelSection>
      </TabsContent>

      {/* ── Photos Tab — Avatar, cover, logo ── */}
      <TabsContent value="photos" className="mt-0 space-y-3">
        {photoToolsEl}
        {photoImportEl}
      </TabsContent>

      {/* ── Design Tab — Presets, colors, typography, social style ── */}
      <TabsContent value="design" className="mt-0 space-y-3">
        <PanelSection title="Style Presets" icon={Sparkles} defaultOpen>
          {stylePresetsEl}
        </PanelSection>

        <Button variant="outline" className="w-full h-10 text-[12px] gap-2 border-border/20 hover:border-primary/25 hover:bg-primary/[0.03] rounded-xl shadow-sm transition-all duration-200" onClick={() => s.setThemeEditorOpen(true)}>
          <Sliders className="h-3.5 w-3.5" /> Full Theme Editor
        </Button>

        <PanelSection title="Colors" icon={Palette}>
          {colorsEl}
        </PanelSection>

        <PanelSection title="Typography" icon={Type}>
          {typographyEl}
        </PanelSection>

        <PanelSection title="Social Links" icon={Globe} defaultOpen={false}>
          {socialStyleEl}
        </PanelSection>
      </TabsContent>

      {/* ── Layout Tab — Display toggles + section order ── */}
      <TabsContent value="layout" className="mt-0 space-y-3">
        <PanelSection title="Display Settings" icon={Settings2} defaultOpen>
          {displayEl}
        </PanelSection>

        <PanelSection title="Section Order" icon={Layers} defaultOpen>
          <CardBuilderSections
            sections={s.sections} setSections={s.setSections}
            toggleSection={s.toggleSection} setEditingSection={s.setEditingSection}
            showSectionIcons={s.showSectionIcons} setShowSectionIcons={s.setShowSectionIcons}
            saveThemeField={s.saveThemeField} saveSections={s.saveSections}
            isGenerating={s.isGenerating} aiContent={s.aiContent} onAIGenerate={s.handleAIGenerate}
            ctaConfig={s.ctaConfig} ctaIconsOnly={s.ctaIconsOnly} setCtaIconsOnly={s.setCtaIconsOnly}
            onCtaConfigChange={s.handleCtaConfigChange}
            socialIconsOnly={s.socialIconsOnly} setSocialIconsOnly={s.setSocialIconsOnly}
            socialBtnColor={s.socialBtnColor} setSocialBtnColor={s.setSocialBtnColor}
            socialBtnStyle={s.socialBtnStyle} setSocialBtnStyle={s.setSocialBtnStyle}
            hideWrapper
          />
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
  const previewSections = isCompact && sectionDraft && sectionDraft.id === s.editingSection
    ? s.sections.map((sec) => (sec.id === sectionDraft.id ? { ...sec, content: sectionDraft.content } : sec))
    : s.sections;
  const sheetTitle = sheetView === "section"
    ? (s.editingSection === "quote_calculator" ? "Instant Quote" : editingSec?.label ?? "Hero")
    : sheetView === "style" ? "Style" : sheetView === "improve" ? "Improve my card" : "Sections";
  const sheetBack = sheetView === "section" && panel
    ? () => s.setEditingSection(null)
    : sheetView === "improve" ? () => setPanel("sections") : undefined;
  const sectionFields = editingSec ? (
    <SectionEditor
      key={editingSec.id}
      inline
      sectionId={editingSec.id}
      sectionLabel={editingSec.label}
      content={(editingSec.content || {}) as SectionContent}
      open
      onOpenChange={(open) => { if (!open) s.setEditingSection(null); }}
      onSave={(content) => s.handleSectionContentSave(editingSec.id, content)}
      onDraftChange={(content) => setSectionDraft({ id: editingSec.id, content })}
      profession={(s.profile as any)?.professions?.name ?? ""}
      userName={s.profile?.name ?? ""}
      company={s.profile?.company ?? ""}
      sectionEnabled={!!(editingSec as any).enabled}
    />
  ) : null;

  return (
    <div
      ref={setRootEl}
      data-card-editor-root
      className="flex flex-col -mx-4 md:-mx-6 lg:-mx-8 -mt-4 md:-mt-6 lg:-mt-8 max-lg:-mb-20"
      style={isCompact
        ? { height: `calc(100dvh - ${bounds.top}px)`, ...(bounds.below ? { marginTop: 8 } : {}) }
        : { height: "calc(100vh - 3.5rem)" }}
    >

      {/* ── Top Bar ── */}
      <CardBuilderHeader
        globalSaveState={s.globalSaveState}
        published={s.published}
        onPublishToggle={s.handlePublishToggle}
        handle={s.profile?.handle}
        name={s.profile?.name}
        previewDevice={previewDevice}
        onPreviewDeviceChange={setPreviewDevice}
        cardSwitcher={<CardSwitcher handle={s.profile?.handle} activeCardId={s.activeCardId} />}
        shareSheetOpen={shareSheetOpen}
        onShareSheetOpenChange={setShareSheetOpen}
      />


      {/* ══════════════════════════════════════════════════ */}
      {/*  DESKTOP — Three-panel layout                     */}
      {/* ══════════════════════════════════════════════════ */}
      <div className="hidden lg:flex flex-1 min-h-0">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          {/* Left Panel — Section Library */}
          <ResizablePanel defaultSize={leftPanelPct} minSize={Math.min(leftPanelPct, 30)} maxSize={Math.max(30, leftPanelPct)}>
            <div className="h-full flex flex-col bg-background/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-border/15 shrink-0">
                <div className="h-7 w-7 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center shadow-sm ring-1 ring-primary/10">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                </div>
                <div>
                  <span className="text-[12px] font-semibold text-foreground block leading-tight">Components</span>
                  <span className="text-[10px] text-muted-foreground/50">Drag to reorder</span>
                </div>
              </div>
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
            <div className="h-full flex flex-col bg-gradient-to-b from-muted/10 via-muted/5 to-muted/10" style={{
              backgroundImage: `
                radial-gradient(circle at 50% 0%, hsl(var(--primary) / 0.02) 0%, transparent 50%),
                radial-gradient(circle, hsl(var(--border) / 0.04) 1px, transparent 1px)
              `,
              backgroundSize: "100% 100%, 24px 24px",
            }}>
              <div className="flex-1 overflow-y-auto">
                <div className="p-10 flex items-start justify-center min-h-full">
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full max-w-md"
                  >
                    {/* Device frame */}
                    <div className="rounded-[2.5rem] bg-gradient-to-b from-foreground/[0.06] to-foreground/[0.03] p-2.5 shadow-xl shadow-black/[0.04] ring-1 ring-foreground/[0.04]">
                      {/* Notch */}
                      <div className="flex justify-center -mb-1 relative z-10">
                        <div className="h-5 w-28 bg-foreground/[0.07] rounded-b-2xl" />
                      </div>
                      <div className="rounded-[2rem] overflow-hidden bg-background shadow-inner ring-1 ring-border/5">
                        <CardBuilderPreview {...previewProps} previewDevice={previewDevice} hideToolbar />
                      </div>
                    </div>
                  </motion.div>
                </div>
              </div>
            </div>
          </ResizablePanel>

          <ResizableHandle className="w-[3px] bg-transparent hover:bg-primary/15 transition-colors duration-200 data-[resize-handle-active]:bg-primary/30 relative after:absolute after:inset-y-0 after:-left-px after:w-px after:bg-border/10" />

          {/* Right Panel — Design Controls */}
          <ResizablePanel defaultSize={33} minSize={24} maxSize={42}>
            <div className="h-full flex flex-col bg-background/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-border/15 shrink-0">
                <div className="h-7 w-7 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center shadow-sm ring-1 ring-primary/10">
                  <Settings2 className="h-3.5 w-3.5 text-primary" />
                </div>
                <div>
                  <span className="text-[12px] font-semibold text-foreground block leading-tight">Design</span>
                  <span className="text-[10px] text-muted-foreground/50">Customize your card</span>
                </div>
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

      {/* ══════════════════════════════════════════════════ */}
      {/*  PHONE AND TABLET — card first, settings in a sheet */}
      {/* ══════════════════════════════════════════════════ */}
      {isCompact && (
        <div className="lg:hidden flex-1 flex flex-col min-h-0">
          <div ref={compactScrollRef} data-card-scroll className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-muted/20">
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
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
                <MobileSectionsList
                  sections={s.sections}
                  setSections={s.setSections}
                  toggleSection={s.toggleSection}
                  onOpenSection={s.setEditingSection}
                  saveSections={s.saveSections}
                />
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
                <BuilderAISuggestions sections={s.sections} />
                <Button className="h-12 w-full gap-2" onClick={() => setAiAssistantOpen(true)}>
                  <Sparkles className="h-4 w-4" /> AI Design Assistant
                </Button>
                <Button variant="outline" className="h-12 w-full gap-2" onClick={s.handleAIGenerate} disabled={s.isGenerating}>
                  {s.isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {s.isGenerating ? "Writing…" : "AI Write Copy"}
                </Button>
                {s.aiContent && (
                  <div className="rounded-lg bg-primary/5 border border-primary/20 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mb-1">AI Tagline</p>
                    <p className="text-sm">{s.aiContent.tagline}</p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mt-2 mb-1">AI Bio</p>
                    <p className="text-sm">{s.aiContent.bio}</p>
                  </div>
                )}
                <Button variant="outline" className="h-12 w-full gap-2" onClick={() => { closeSheet(); setAssistantOpen(true); }}>
                  <Sparkles className="h-4 w-4" /> Ask the card assistant
                </Button>
              </div>
            )}

            {sheetView === "style" && (
              <div className="space-y-3">
                <PanelSection title="Style Presets" icon={Sparkles} defaultOpen>{stylePresetsEl}</PanelSection>
                <Button variant="outline" className="h-12 w-full gap-2" onClick={() => s.setThemeEditorOpen(true)}>
                  <Sliders className="h-4 w-4" /> Full Theme Editor
                </Button>
                <PanelSection title="Colors" icon={Palette} defaultOpen>{colorsEl}</PanelSection>
                <PanelSection title="Typography" icon={Type} defaultOpen>{typographyEl}</PanelSection>
                <PanelSection title="Photos" icon={Camera}>
                  {photoToolsEl}
                  {photoImportEl}
                </PanelSection>
                <PanelSection title="Social Links" icon={Globe}>{socialStyleEl}</PanelSection>
                <PanelSection title="Display Settings" icon={Settings2}>{displayEl}</PanelSection>
                <PanelSection title="Template" icon={LayoutTemplate}>
                  <TemplateSelector selectedTemplateId={selectedTemplateId} onSelect={handleApplyTemplate} professionName={s.professionName} compact />
                </PanelSection>
              </div>
            )}

            {sheetView === "section" && s.editingSection === "hero" && (
              <div className="space-y-3">
                <Button
                  variant={repositionMode ? "default" : "outline"}
                  size="sm"
                  className="h-11 gap-2"
                  aria-pressed={repositionMode}
                  onClick={() => setRepositionMode((v) => !v)}
                >
                  <Move className="h-4 w-4" /> {repositionMode ? "Done repositioning" : "Reposition"}
                </Button>
                <PanelSection title="Your Details" icon={Type} defaultOpen>{identityEl}</PanelSection>
                <PanelSection title="Action Buttons" icon={MousePointerClick} defaultOpen>{ctaEl}</PanelSection>
                {editingSec && (
                  <PanelSection title="Headline" icon={Pencil} defaultOpen>
                    {sectionFields}
                  </PanelSection>
                )}
              </div>
            )}

            {sheetView === "section" && s.editingSection !== "hero" && sectionFields}
          </EditorBottomSheet>
        </div>
      )}

      {/* ── Dialogs ── */}
      {editingSec && !isCompact && (
        <SectionEditor
          sectionId={editingSec.id}
          sectionLabel={editingSec.label}
          content={(editingSec.content || {}) as SectionContent}
          open={!!s.editingSection}
          onOpenChange={(open) => { if (!open) s.setEditingSection(null); }}
          onSave={(content) => s.handleSectionContentSave(editingSec.id, content)}
          profession={(s.profile as any)?.professions?.name ?? ""}
          userName={s.profile?.name ?? ""}
          company={s.profile?.company ?? ""}
          sectionEnabled={!!(editingSec as any).enabled}
        />
      )}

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
        hideTrigger={isCompact}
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
    </div>
  );
}

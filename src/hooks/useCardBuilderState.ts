import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import {
  useCard,
  useUpsertCard,
  useProfile,
  useStylePack,
  DEFAULT_SECTIONS,
  type CardSection,
} from "@/hooks/useCard";
import { useProfessionOptions } from "@/hooks/useCards";

import { useGenerateCardContent } from "@/hooks/useGenerateContent";
import { resolveCardTheme, type ResolvedCardTheme } from "@/lib/cardTokens";
import { themeForPlan } from "@/lib/cardTemplates";
import { withSyncedTemplateId } from "@/lib/cardLook";
import { cardFontsOf, clearedLegacyText } from "@/lib/cardText";
import type { CtaItem } from "@/modules/card/components/CtaEditor";
import { DEFAULT_CTA_CONFIG, defaultCtaConfig } from "@/modules/card/components/CtaEditor";
import type { CardThemeOverrides } from "@/modules/card/components/CardThemeEditor";
import type { SectionContent } from "@/modules/card/components/SectionEditor";

const FALLBACK_PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };

/** `hasPro`: the pro's plan includes Pro templates. Without it, a card wearing one shows its closest free template. */
export function useCardBuilderState({ hasPro = true }: { hasPro?: boolean } = {}) {
  const [searchParams] = useSearchParams();
  const activeCardId = searchParams.get("card");
  const { data: card, isLoading: cardLoading } = useCard(activeCardId);
  const { data: profile } = useProfile();
  const { data: stylePack } = useStylePack(profile?.style_pack);
  const upsertCard = useUpsertCard(activeCardId);

  const { generate, isGenerating, content: aiContent } = useGenerateCardContent();
  const qc = useQueryClient();

  // ── State ──
  const [sections, setSections] = useState<CardSection[]>(DEFAULT_SECTIONS);
  const [published, setPublished] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarBgColor, setAvatarBgColor] = useState("transparent");
  const [avatarRotation, setAvatarRotation] = useState(0);
  const [coverOffsetY, setCoverOffsetY] = useState(0);
  const [coverFlipX, setCoverFlipX] = useState(false);
  const [coverHeight, setCoverHeight] = useState(144);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoFrostedBg, setLogoFrostedBg] = useState(true);
  const [logoGlow, setLogoGlow] = useState(false);
  const [logoPosition, setLogoPosition] = useState<"top-left" | "top-right" | "bottom-left" | "bottom-right" | "beside-name" | "beside-name-right">("top-right");
  const [logoSize, setLogoSize] = useState<"small" | "medium" | "large" | "xl" | "xxl">("medium");
  const [logoOpacity, setLogoOpacity] = useState(100);
  const [logoPadding, setLogoPadding] = useState(4);
  const [logoNameGap, setLogoNameGap] = useState(8);
  const [logoVerticalAlign, setLogoVerticalAlign] = useState<"top" | "center" | "bottom">("center");
  const [logoCustomPosition, setLogoCustomPosition] = useState<{ x: number; y: number } | null>(null);
  const [ctaConfig, setCtaConfig] = useState<CtaItem[]>(DEFAULT_CTA_CONFIG);
  const [ctaIconsOnly, setCtaIconsOnly] = useState(false);
  const [socialIconsOnly, setSocialIconsOnly] = useState(true);
  const [socialBtnColor, setSocialBtnColor] = useState<string>("");
  const [socialBtnStyle, setSocialBtnStyle] = useState<"auto" | "filled" | "outline">("auto");
  const [showSectionIcons, setShowSectionIcons] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [themeEditorOpen, setThemeEditorOpen] = useState(false);
  const [themePreviewOverrides, setThemePreviewOverrides] = useState<CardThemeOverrides | null>(null);
  // Local pending theme fields — applied immediately to preview, synced to DB async
  const [pendingThemeFields, setPendingThemeFields] = useState<Record<string, any>>({});
  const [editName, setEditName] = useState<string | null>(null);
  const [editCompany, setEditCompany] = useState<string | null>(null);
  const [editJobTitle, setEditJobTitle] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState<string | null>(null);
  const [boldLastName, setBoldLastName] = useState(false);
  const [uppercaseName, setUppercaseName] = useState(false);
  const [nameLetterSpacing, setNameLetterSpacing] = useState(0);
  const [nameFontWeight, setNameFontWeight] = useState(700);
  const [firstNameFontWeight, setFirstNameFontWeight] = useState<number | null>(null);
  const [nameItalic, setNameItalic] = useState(false);
  const [nameFontSize, setNameFontSize] = useState<number | null>(null);
  const [subtitleFontSize, setSubtitleFontSize] = useState<number | null>(null);
  const [subtitleItalic, setSubtitleItalic] = useState(false);
  const [subtitleSpacing, setSubtitleSpacing] = useState<number | null>(null);
  const [showCompany, setShowCompany] = useState(true);
  const [identityPosition, setIdentityPosition] = useState<{ x: number; y: number } | null>(null);
  const [nameLineHeight, setNameLineHeight] = useState<number | null>(null);
  const [nameTextStroke, setNameTextStroke] = useState(false);
  const [nameTextStrokeWidth, setNameTextStrokeWidth] = useState(1);
  const [companyColor, setCompanyColor] = useState<string | null>(null);
  const identitySaveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [identitySaveState, setIdentitySaveState] = useState<Record<string, "saving" | "saved" | null>>({});
  const [globalSaveState, setGlobalSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const globalSaveTimer = useRef<ReturnType<typeof setTimeout>>();
  const hydrated = useRef(false);
  const hydratedCardId = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const coverUrlRef = useRef<string | null>(null);

  const { data: professionOptions = [] } = useProfessionOptions();
  const cardProfession = professionOptions.find((p: any) => p.id === (card as any)?.profession_id);
  const professionName = cardProfession?.name ?? (profile as any)?.professions?.name ?? "Professional";
  const displayJobTitle = jobTitle || professionName;


  const pendingThemeFieldsRef = useRef<Record<string, any>>({});

  // Scope all local drafts and delayed saves to the selected card.
  useLayoutEffect(() => {
    hydrated.current = false;
    hydratedCardId.current = null;
    coverUrlRef.current = null;
    pendingThemeFieldsRef.current = {};
    setSections(DEFAULT_SECTIONS);
    setPublished(false);
    setCoverUrl(null);
    setAvatarBgColor("transparent");
    setAvatarRotation(0);
    setCoverOffsetY(0);
    setCoverFlipX(false);
    setCoverHeight(144);
    setLogoUrl(null);
    setLogoFrostedBg(true);
    setLogoGlow(false);
    setLogoPosition("top-right");
    setLogoSize("medium");
    setLogoOpacity(100);
    setLogoPadding(4);
    setLogoNameGap(8);
    setLogoVerticalAlign("center");
    setLogoCustomPosition(null);
    setCtaConfig(DEFAULT_CTA_CONFIG);
    setCtaIconsOnly(false);
    setSocialIconsOnly(true);
    setSocialBtnColor("");
    setSocialBtnStyle("auto");
    setShowSectionIcons(false);
    setEditingSection(null);
    setThemeEditorOpen(false);
    setThemePreviewOverrides(null);
    setPendingThemeFields({});
    setEditName(null);
    setEditCompany(null);
    setEditJobTitle(null);
    setJobTitle(null);
    setBoldLastName(false);
    setUppercaseName(false);
    setNameLetterSpacing(0);
    setNameFontWeight(700);
    setFirstNameFontWeight(null);
    setNameItalic(false);
    setNameFontSize(null);
    setSubtitleFontSize(null);
    setSubtitleItalic(false);
    setSubtitleSpacing(null);
    setShowCompany(true);
    setIdentityPosition(null);
    setNameLineHeight(null);
    setNameTextStroke(false);
    setNameTextStrokeWidth(1);
    setCompanyColor(null);
    setIdentitySaveState({});
    setGlobalSaveState("idle");
    return () => {
      clearTimeout(saveTimer.current);
      clearTimeout(globalSaveTimer.current);
      Object.values(identitySaveTimers.current).forEach(clearTimeout);
      identitySaveTimers.current = {};
    };
  }, [activeCardId]);

  // ── Hydrate from DB ──
  useLayoutEffect(() => {
    if (card && (!hydrated.current || hydratedCardId.current !== (card as any).id)) {
      hydrated.current = true;
      hydratedCardId.current = (card as any).id;

      const dbSections = card.sections_json as unknown as CardSection[] | null;
      if (dbSections && Array.isArray(dbSections) && dbSections.length > 0) setSections(dbSections);
      setPublished(card.status === "published");
      const t = card.theme_json as any;
      if (t?.cover_url) { setCoverUrl(t.cover_url); coverUrlRef.current = t.cover_url; }
      if (t?.avatar_bg_color) setAvatarBgColor(t.avatar_bg_color);
      if (typeof t?.avatar_rotation === "number") setAvatarRotation(t.avatar_rotation);
      if (typeof t?.cover_offset_y === "number") setCoverOffsetY(t.cover_offset_y);
      if (typeof t?.cover_flip_x === "boolean") setCoverFlipX(t.cover_flip_x);
      if (typeof t?.cover_height === "number") setCoverHeight(t.cover_height);
      if (typeof t?.logo_url === "string") setLogoUrl(t.logo_url || null);
      if (typeof t?.logo_frosted_bg === "boolean") setLogoFrostedBg(t.logo_frosted_bg);
      if (typeof t?.logo_glow === "boolean") setLogoGlow(t.logo_glow);
      if (t?.logo_position) setLogoPosition(t.logo_position);
      if (t?.logo_size) setLogoSize(t.logo_size);
      if (typeof t?.logo_opacity === "number") setLogoOpacity(t.logo_opacity);
      if (typeof t?.logo_padding === "number") setLogoPadding(t.logo_padding);
      if (typeof t?.logo_name_gap === "number") setLogoNameGap(t.logo_name_gap);
      if (t?.logo_vertical_align) setLogoVerticalAlign(t.logo_vertical_align);
      if (t?.logo_custom_position) {
        const lcp = t.logo_custom_position;
        // Migrate old pixel-based positions (>100) to null — they're incompatible with percentage-based system
        if (lcp.x > 100 || lcp.y > 100 || lcp.x < -10 || lcp.y < -10) {
          setLogoCustomPosition(null);
        } else {
          setLogoCustomPosition(lcp);
        }
      }
      if (t?.job_title) setJobTitle(t.job_title);
      if (typeof t?.bold_last_name === "boolean") setBoldLastName(t.bold_last_name);
      if (typeof t?.uppercase_name === "boolean") setUppercaseName(t.uppercase_name);
      if (typeof t?.name_letter_spacing === "number") setNameLetterSpacing(t.name_letter_spacing);
      if (typeof t?.name_font_weight === "number") setNameFontWeight(t.name_font_weight);
      if (typeof t?.first_name_font_weight === "number") setFirstNameFontWeight(t.first_name_font_weight);
      if (typeof t?.name_italic === "boolean") setNameItalic(t.name_italic);
      if (typeof t?.name_font_size === "number") setNameFontSize(t.name_font_size);
      if (typeof t?.subtitle_font_size === "number") setSubtitleFontSize(t.subtitle_font_size);
      if (typeof t?.subtitle_italic === "boolean") setSubtitleItalic(t.subtitle_italic);
      if (typeof t?.subtitle_spacing === "number") setSubtitleSpacing(t.subtitle_spacing);
      if (typeof t?.show_company === "boolean") setShowCompany(t.show_company);
      if (t?.identity_position) setIdentityPosition(t.identity_position);
      if (typeof t?.name_line_height === "number") setNameLineHeight(t.name_line_height);
      if (typeof t?.name_text_stroke === "boolean") setNameTextStroke(t.name_text_stroke);
      if (typeof t?.name_text_stroke_width === "number") setNameTextStrokeWidth(t.name_text_stroke_width);
      if (typeof t?.company_color === "string") setCompanyColor(t.company_color);
      if (typeof t?.section_icons === "boolean") setShowSectionIcons(t.section_icons);
      if (typeof t?.cta_icons_only === "boolean") setCtaIconsOnly(t.cta_icons_only);
      if (typeof t?.social_icons_only === "boolean") setSocialIconsOnly(t.social_icons_only);
      if (t?.social_btn_color) setSocialBtnColor(t.social_btn_color);
      if (t?.social_btn_style) setSocialBtnStyle(t.social_btn_style);
      if (t?.cta_config && Array.isArray(t.cta_config)) setCtaConfig(t.cta_config as CtaItem[]);
    }
  }, [card, activeCardId]);

  useEffect(() => {
    if (profile?.avatar_url) setAvatarUrl(profile.avatar_url);
  }, [profile]);

  // A card with no saved buttons shows the same starting list as the public card (the pro's main action first).
  const hasSavedButtons = Array.isArray((card?.theme_json as any)?.cta_config);
  const primaryCta = (profile as any)?.primary_cta as string | null | undefined;
  useEffect(() => {
    if (card && !hasSavedButtons) setCtaConfig(defaultCtaConfig(primaryCta));
  }, [card?.id, hasSavedButtons, primaryCta]);

  // ── Save helpers ──

  const themeSaveSeq = useRef(0);
  const themeSaveCard = useRef<string | null | undefined>(undefined);
  const themeSaveChain = useRef<Promise<void>>(Promise.resolve());
  const saveThemeField = useCallback(async (given: Record<string, any>) => {
    // The template a card names always matches the layout it draws.
    const fields = withSyncedTemplateId({ ...((card?.theme_json as any) ?? {}), ...pendingThemeFieldsRef.current }, given);
    // Apply locally FIRST for instant preview update
    setPendingThemeFields(prev => {
      const next = { ...prev, ...fields };
      pendingThemeFieldsRef.current = next;
      return next;
    });

    // Saves go out one at a time, in the order they were made: a quick run of changes (a slider
    // being dragged) can never finish out of order and leave an older value saved. A save that
    // a newer one has already replaced is skipped, since the newer one carries everything unsaved.
    const turn = ++themeSaveSeq.current;
    const forCard = activeCardId;
    themeSaveCard.current = forCard;
    const waitFor = themeSaveChain.current;
    let release!: () => void;
    themeSaveChain.current = new Promise<void>((resolve) => { release = resolve; });
    await waitFor;
    try {
      // Only a newer save of the same card replaces this one.
      if (turn !== themeSaveSeq.current && themeSaveCard.current === forCard) return;
      setGlobalSaveState("saving");
      const existing = (card?.theme_json as any) ?? {};
      const mergedTheme = {
        ...existing,
        ...pendingThemeFieldsRef.current,
        cover_url: coverUrlRef.current,
        ...fields,
      } as any;

      await upsertCard.mutateAsync({
        theme_json: mergedTheme,
      });

      qc.invalidateQueries({ queryKey: ["public-card"] });
      setGlobalSaveState("saved");
      clearTimeout(globalSaveTimer.current);
      globalSaveTimer.current = setTimeout(() => setGlobalSaveState("idle"), 2500);
    } catch {
      setGlobalSaveState("error");
      clearTimeout(globalSaveTimer.current);
      globalSaveTimer.current = setTimeout(() => setGlobalSaveState("idle"), 4000);
    } finally {
      release();
    }
  }, [card, upsertCard, qc, activeCardId]);

  const saveSections = useCallback(
    async (newSections: CardSection[], immediate = false, quiet = false) => {
      clearTimeout(saveTimer.current);
      const doSave = async () => {
        try {
          setGlobalSaveState("saving");
          await upsertCard.mutateAsync({
            sections_json: newSections as any,
          });
          qc.invalidateQueries({ queryKey: ["public-card"] });
          setGlobalSaveState("saved");
          clearTimeout(globalSaveTimer.current);
          globalSaveTimer.current = setTimeout(() => setGlobalSaveState("idle"), 2500);
          if (!quiet) toast.success("Card saved");
        } catch {
          setGlobalSaveState("error");
          clearTimeout(globalSaveTimer.current);
          globalSaveTimer.current = setTimeout(() => setGlobalSaveState("idle"), 4000);
          toast.error("Could not save changes. Please try again.");
        }
      };
      if (immediate) await doSave();
      else saveTimer.current = setTimeout(doSave, 800);
    },
    [upsertCard, qc],
  );

  // ── Section handlers ──
  const toggleSection = useCallback((id: string) => {
    setSections((prev) => {
      const next = prev.map((sec) => sec.id === id ? { ...sec, enabled: !sec.enabled } : sec);
      saveSections(next);
      return next;
    });
  }, [saveSections]);

  const handleSectionContentSave = useCallback((sectionId: string, content: SectionContent) => {
    setSections((prev) => {
      const next = prev.map((sec) => sec.id === sectionId ? { ...sec, content } : sec);
      saveSections(next, true);
      return next;
    });
  }, [saveSections]);

  const handleCopyToSection = useCallback((sectionId: string, text: string) => {
    const clean = text.replace(/[#*_`~>\-]/g, "").replace(/\n{3,}/g, "\n\n").trim();
    setSections((prev) => {
      const next = prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const existing = (sec.content || {}) as SectionContent;
        let updated: SectionContent;
        switch (sectionId) {
          case "hero": {
            const lines = clean.split("\n").filter(Boolean);
            updated = { ...existing, tagline: lines[0] || clean, subtitle: lines.slice(1).join(" ") };
            break;
          }
          case "about": updated = { ...existing, text: clean }; break;
          case "contact": updated = { ...existing, heading: clean.slice(0, 60), description: clean }; break;
          case "booking": updated = { ...existing, bookingHeading: clean.slice(0, 60) }; break;
          case "services": {
            const items = clean.split("\n").filter(Boolean).map((l) => ({ name: l.slice(0, 80), description: "", price: "" }));
            updated = { ...existing, items: items.length > 0 ? items : existing.items };
            break;
          }
          case "testimonials":
            updated = { ...existing, testimonials: [...(existing.testimonials || []), { name: "Client", text: clean, role: "" }] };
            break;
          default: updated = existing;
        }
        return { ...sec, content: updated, enabled: true };
      });
      saveSections(next, true);
      return next;
    });
  }, [saveSections]);

  // ── Field handlers ──
  const handlePublishToggle = useCallback(async (val: boolean) => {
    setPublished(val);
    clearTimeout(saveTimer.current);
    try {
      await upsertCard.mutateAsync({
        status: val ? "published" : "draft",
      });
      qc.invalidateQueries({ queryKey: ["public-card"] });
      if (val) {
        toast.success("Card published!", {
          description: "🔒 Your card is protected with email obfuscation, phone masking, bot detection, and spam filtering to keep your info safe.",
          duration: 6000,
        });
      } else {
        toast.success("Card unpublished");
      }
    } catch {
      // Revert optimistic state
      setPublished(!val);
      toast.error(val ? "Publish failed. Please try again." : "Failed to unpublish. Please try again.");
    }
  }, [upsertCard, qc]);

  const handleAvatarChange = useCallback((url: string) => {
    setAvatarUrl(url);
    qc.invalidateQueries({ queryKey: ["profile"] });
  }, [qc]);

  const handleCoverChange = useCallback(async (url: string) => {
    setCoverUrl(url);
    coverUrlRef.current = url;
    try {
      const existing = (card?.theme_json as any) ?? {};
      await upsertCard.mutateAsync({
        theme_json: { ...existing, ...pendingThemeFieldsRef.current, cover_url: url } as any,
      });
      qc.invalidateQueries({ queryKey: ["public-card"] });
    } catch { toast.error("Failed to save backdrop"); }
  }, [card, upsertCard, qc]);

  const makeThemeHandler = <T,>(field: string, setter: (v: T) => void) =>
    (val: T) => { setter(val); saveThemeField({ [field]: val }); };

  const handleAvatarBgColorChange = makeThemeHandler("avatar_bg_color", setAvatarBgColor);
  const handleAvatarRotationChange = makeThemeHandler("avatar_rotation", setAvatarRotation);
  const handleCoverOffsetYChange = makeThemeHandler("cover_offset_y", setCoverOffsetY);
  const handleCoverFlipXChange = makeThemeHandler("cover_flip_x", setCoverFlipX);
  const handleCoverHeightChange = makeThemeHandler("cover_height", setCoverHeight);
  const handleLogoChange = makeThemeHandler("logo_url", setLogoUrl);
  /** This card carries its own logo instead of following the brand logo. */
  const handleLogoOwnChange = (own: boolean) => saveThemeField({ logo_own: own });
  const handleLogoFrostedBgChange = makeThemeHandler("logo_frosted_bg", setLogoFrostedBg);
  const handleLogoGlowChange = makeThemeHandler("logo_glow", setLogoGlow);
  const handleLogoOpacityChange = makeThemeHandler("logo_opacity", setLogoOpacity);
  const handleLogoPaddingChange = makeThemeHandler("logo_padding", setLogoPadding);
  const handleLogoNameGapChange = makeThemeHandler("logo_name_gap", setLogoNameGap);
  const handleLogoVerticalAlignChange = makeThemeHandler("logo_vertical_align", setLogoVerticalAlign);
  const handleLogoCustomPositionChange = useCallback((pos: { x: number; y: number } | null) => {
    setLogoCustomPosition(pos);
    saveThemeField({ logo_custom_position: pos });
  }, [saveThemeField]);
  const handleLogoPositionChange = makeThemeHandler("logo_position", setLogoPosition);
  const handleLogoSizeChange = makeThemeHandler("logo_size", setLogoSize);
  const handleCtaConfigChange = useCallback((newConfig: CtaItem[]) => {
    setCtaConfig(newConfig);
    saveThemeField({ cta_config: newConfig });
  }, [saveThemeField]);

  const handleIdentityPositionChange = useCallback((pos: { x: number; y: number } | null) => {
    setIdentityPosition(pos);
    saveThemeField({ identity_position: pos });
  }, [saveThemeField]);

  const handleAIGenerate = useCallback(async () => {
    if (!profile) return;
    const result = await generate({
      profession: professionName,
      name: profile.name || "",
      company: profile.company || undefined,
    });
    // A draft only: the editor shows it with Use buttons, and nothing is on the card until one is tapped.
    if (result) toast.success("Draft ready. Check it, then tap Use to put it on your card.");
  }, [profile, professionName, generate]);

  // ── Theme resolution ──
  // Merge DB theme_json with any pending local fields for instant preview
  const effectiveThemeJson = useMemo(() => {
    const base = (card?.theme_json as any) ?? {};
    return { ...base, ...pendingThemeFields };
  }, [card?.theme_json, pendingThemeFields]);

  // A Pro template on a plan without it shows as its closest free template, here and on the public card. What is saved stays as it is.
  const shownThemeJson = useMemo(() => themeForPlan(effectiveThemeJson as Record<string, any>, hasPro), [effectiveThemeJson, hasPro]);

  // Clear pending fields once DB has caught up
  useEffect(() => {
    if (Object.keys(pendingThemeFields).length > 0 && card?.theme_json) {
      const dbJson = card.theme_json as any;
      const allSynced = Object.keys(pendingThemeFields).every(
        key => JSON.stringify(dbJson[key]) === JSON.stringify(pendingThemeFields[key])
      );
      if (allSynced) { pendingThemeFieldsRef.current = {}; setPendingThemeFields({}); }
    }
  }, [card?.theme_json, pendingThemeFields]);

  const savedThemeOverrides: CardThemeOverrides = {
    palette: shownThemeJson.palette ?? undefined,
    // One reading of the text settings, old keys folded in (cardFontsOf).
    fonts: (cardFontsOf(shownThemeJson) as any) ?? undefined,
    tokens: shownThemeJson.tokens ?? undefined,
    gradientBg: effectiveThemeJson.gradientBg ?? undefined,
    bgPattern: effectiveThemeJson.bgPattern ?? undefined,
    metallicEffect: effectiveThemeJson.metallicEffect ?? undefined,
    heroBackgroundId: effectiveThemeJson.heroBackgroundId ?? undefined,
    cardLayout: effectiveThemeJson.cardLayout ?? undefined,
  };

  // When theme editor is open, show live preview overrides; otherwise show saved
  const currentThemeOverrides: CardThemeOverrides = themePreviewOverrides
    ? { ...savedThemeOverrides, ...themePreviewOverrides }
    : savedThemeOverrides;

  const previewTheme: ResolvedCardTheme = useMemo(() => {
    const tokens = (stylePack?.theme_tokens as Record<string, any>) ?? {};
    const palettes = (stylePack?.default_palettes as any[]) ?? [];
    const basePalette = palettes[0] ?? FALLBACK_PALETTE;

    // Use live preview overrides from theme editor when available, then pending fields
    const liveOverrides = themePreviewOverrides ?? {};
    const effectivePalette = (liveOverrides as any).palette ?? shownThemeJson.palette;
    const effectiveFonts = cardFontsOf(shownThemeJson, (liveOverrides as any).fonts);
    const effectiveTokens = (liveOverrides as any).tokens ?? shownThemeJson.tokens;

    const palette = effectivePalette ? { ...basePalette, ...effectivePalette } : basePalette;
    let merged = { ...tokens };
    if (effectiveFonts) merged = { ...merged, fontPrimary: effectiveFonts.primary ?? merged.fontPrimary, fontSecondary: effectiveFonts.secondary ?? merged.fontSecondary };
    if (effectiveTokens) {
      const t = effectiveTokens;
      if (t.button) merged = { ...merged, button: { ...(merged.button ?? {}), ...t.button } };
      if (t.header) merged = { ...merged, header: { ...(merged.header ?? {}), ...t.header } };
      if (t.section) merged = { ...merged, section: { ...(merged.section ?? {}), ...t.section } };
      if (t.spacingScale) merged = { ...merged, spacingScale: t.spacingScale };
      if (t.shadow) merged = { ...merged, shadow: { ...(merged.shadow ?? {}), ...t.shadow } };
      if (t.radius) merged = { ...merged, radius: { ...(merged.radius ?? {}), ...t.radius } };
    }
    return resolveCardTheme(merged, palette, effectiveFonts);
  }, [stylePack, shownThemeJson, themePreviewOverrides]);

  const handleThemePreview = useCallback((overrides: CardThemeOverrides) => {
    setThemePreviewOverrides(overrides);
  }, []);

  /** Show a look on the card without saving it (a template being hovered), or null to go back. */
  const previewLook = useCallback((overrides: CardThemeOverrides | null) => {
    setThemePreviewOverrides(overrides);
  }, []);

  /** Keeps what the theme editor changed. It goes through the same queue as every other look change, so nothing saves out of order. */
  const handleThemeSave = useCallback(async (overrides: CardThemeOverrides) => {
    setThemePreviewOverrides(null);
    // The sheet hands over only what changed in it.
    const fields: Record<string, any> = {};
    for (const k of ["palette", "fonts", "tokens", "gradientBg", "bgPattern", "metallicEffect", "heroBackgroundId", "cardLayout"] as const) {
      if (k in overrides) fields[k] = (overrides as any)[k];
    }
    // The sheet's fonts already hold the old text keys' values, so the old keys go.
    if (fields.fonts) Object.assign(fields, clearedLegacyText());
    if (Object.keys(fields).length) await saveThemeField(fields);
  }, [saveThemeField]);

  // The sheet saves its own changes when it closes; closing only puts the saved look back on screen.
  const handleThemeEditorOpenChange = useCallback((open: boolean) => {
    setThemeEditorOpen(open);
    if (!open) setThemePreviewOverrides(null);
  }, []);

  const handleDragEnd = useCallback((active: string, over: string) => {
    setSections((prev) => {
      const oldIndex = prev.findIndex((s) => s.id === active);
      const newIndex = prev.findIndex((s) => s.id === over);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return prev;
      const next = [...prev];
      const [moved] = next.splice(oldIndex, 1);
      next.splice(newIndex, 0, moved);
      saveSections(next);
      return next;
    });
  }, [saveSections]);

  return {
    // Data
    card, stylePack, cardLoading, activeCardId,
    profile: (card as any)?.company ? ({ ...(profile as any), company: (card as any).company }) : profile,

    // Sections
    sections, setSections, toggleSection, handleSectionContentSave, handleCopyToSection,
    editingSection, setEditingSection,
    // Publish
    published, handlePublishToggle,
    // Identity
    editName, setEditName, editCompany, setEditCompany, editJobTitle, setEditJobTitle,
    jobTitle, setJobTitle, professionName, displayJobTitle,
    boldLastName, setBoldLastName,
    uppercaseName, setUppercaseName,
    nameLetterSpacing, setNameLetterSpacing,
    nameFontWeight, setNameFontWeight,
    firstNameFontWeight, setFirstNameFontWeight,
    nameItalic, setNameItalic,
    nameFontSize, setNameFontSize,
    subtitleFontSize, setSubtitleFontSize,
    subtitleItalic, setSubtitleItalic,
    subtitleSpacing, setSubtitleSpacing,
    showCompany, setShowCompany,
    identityPosition, handleIdentityPositionChange,
    nameLineHeight, setNameLineHeight,
    nameTextStroke, setNameTextStroke,
    nameTextStrokeWidth, setNameTextStrokeWidth,
    companyColor, setCompanyColor,
    identitySaveTimers, identitySaveState, setIdentitySaveState,
    // Photos / Logo
    avatarUrl, coverUrl, avatarBgColor, avatarRotation, coverOffsetY, coverFlipX, coverHeight,
    logoUrl, logoFrostedBg, logoGlow, logoPosition, logoSize, logoOpacity, logoPadding, logoNameGap, logoVerticalAlign, logoCustomPosition,
    handleAvatarChange, handleCoverChange,
    handleAvatarBgColorChange, handleAvatarRotationChange, handleCoverOffsetYChange, handleCoverFlipXChange, handleCoverHeightChange,
    handleLogoChange, handleLogoOwnChange, handleLogoFrostedBgChange, handleLogoGlowChange,
    handleLogoOpacityChange, handleLogoPaddingChange, handleLogoPositionChange, handleLogoSizeChange, handleLogoNameGapChange, handleLogoVerticalAlignChange, handleLogoCustomPositionChange,
    // CTA & Social
    ctaConfig, ctaIconsOnly, setCtaIconsOnly,
    socialIconsOnly, setSocialIconsOnly, socialBtnColor, setSocialBtnColor,
    socialBtnStyle, setSocialBtnStyle,
    handleCtaConfigChange,
    // Section display
    showSectionIcons, setShowSectionIcons,
    // Theme
    themeEditorOpen, setThemeEditorOpen: handleThemeEditorOpenChange,
    currentThemeOverrides, previewTheme, handleThemeSave, handleThemePreview, previewLook,
    themeJson: effectiveThemeJson as Record<string, any>,
    basePalette: (((stylePack?.default_palettes as any[]) ?? [])[0] ?? FALLBACK_PALETTE) as { primary: string; secondary: string; accent: string; background: string },
    // Save
    saveThemeField, saveSections, globalSaveState,
    // AI
    handleAIGenerate, isGenerating, aiContent,
    // Drag
    handleDragEnd,
    // Query client
    qc,
  };
}

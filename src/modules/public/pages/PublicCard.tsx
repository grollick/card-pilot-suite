import {
  Phone,
  MessageSquare,
  MessageCircle,
  Mail,
  Download,
  Star,
  Send,
  Calendar,
  FileText,
  Globe,
  Loader2,
  MapPin,
  ScanLine,
  Instagram,
  Facebook,
  Linkedin,
  Twitter,
  Youtube,
  User,
  Briefcase,
  Image,
  Share2,
  Play,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { Link, useNavigate, useParams } from "react-router-dom";
import { usePublicCard, CTA_TYPES, type CardSection } from "@/hooks/useCard";
import { usePublicReviews } from "@/hooks/useReviews";
import { usePublicProjects } from "@/hooks/useProjects";
import ReviewForm from "@/modules/public/components/ReviewForm";
import { supabase } from "@/integrations/supabase/client";
import { captureLead } from "@/lib/captureLead";
import { obfuscateEmail, maskPhone, detectBot } from "@/lib/contactProtection";
import { toast } from "sonner";
import ExampleCardBanner from "@/components/ExampleCardBanner";
import { ExampleCardContext, EXAMPLE_CARD_FORM_MESSAGE } from "@/lib/exampleCard";
import { downloadVCard } from "@/lib/vcard";
import { clearPointerLocksSoon } from "@/lib/pointerLocks";
import {
  resolveCardTheme,
  isTemplateHeaderLayout,
  getGoogleFontsUrl,
  type ResolvedCardTheme,
} from "@/lib/cardTokens";
import CardHeader from "@/modules/card/components/CardHeader";
import { getPatternSvg } from "@/modules/card/components/CardThemeEditor";
import CardButton from "@/modules/card/components/CardButton";
import CardSectionWrapper from "@/modules/card/components/CardSectionWrapper";
import QRShareDialog from "@/modules/card/components/QRShareDialog";
import NFCShareDialog from "@/modules/card/components/NFCShareDialog";
import WalletPassDialog from "@/modules/card/components/WalletPassDialog";
import QuoteRequestForm from "@/modules/card/components/QuoteRequestForm";
import SmartEngagementPopup from "@/modules/card/components/SmartEngagementPopup";
import StickyActionBar from "@/modules/card/components/StickyActionBar";
import GalleryLightbox from "@/modules/card/components/GalleryLightbox";
import ProjectShowcase from "@/modules/card/components/ProjectShowcase";
import QuoteCalculator, { getSavedCalcPreset } from "@/modules/card/components/QuoteCalculator";
import ScanToSaveWidget from "@/modules/card/components/ScanToSaveWidget";
import { getHeroBackgroundForProfession, getHeroBackgroundById } from "@/lib/heroBackgrounds";
import { showsBranding } from "@/lib/plans";
import ModernCardLayout from "@/modules/card/components/ModernCardLayout";
import CardTemplateHero, { CardActions, CardSectionHeading, templatePhotos, templateServiceNames } from "@/modules/card/components/CardTemplateHero";
import { CardSlot, CardSlots } from "@/modules/card/components/CardSlots";
import { useNextBookingSlots, useTemplateHours } from "@/hooks/useNextBookingSlots";
import CardTemplateV2, { v2PageBackground } from "@/modules/card/components/CardTemplateV2";
import { isVerifiedLevel } from "@/modules/card/components/CardBuilderPreview";
import { templateForLayout, templateTextOf, templateSettingsOf, themeForPlan, walletButtonsFor } from "@/lib/cardTemplates";
import { tierAtLeast } from "@/lib/planTiers";
import { Helmet } from "react-helmet-async";
import { getVerificationLevel } from "@/components/trust/VerificationBadge";
import { formatServicePrice, formatServiceDuration } from "@/lib/serviceDisplay";

// ── Visitor meta for analytics ──
function getVisitorMeta() {
  return {
    referrer: document.referrer || null,
    utm_source: new URLSearchParams(window.location.search).get("utm_source"),
    utm_medium: new URLSearchParams(window.location.search).get("utm_medium"),
    utm_campaign: new URLSearchParams(window.location.search).get("utm_campaign"),
    user_agent: navigator.userAgent,
    language: navigator.language,
    screen: `${screen.width}x${screen.height}`,
    timestamp: new Date().toISOString(),
  };
}

const CTA_ICONS: Record<string, React.ReactNode> = {
  call: <Phone className="h-4 w-4" />,
  text: <MessageSquare className="h-4 w-4" />,
  whatsapp: <MessageCircle className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  book: <Calendar className="h-4 w-4" />,
  quote: <FileText className="h-4 w-4" />,
  vcard: <Download className="h-4 w-4" />,
  website: <Globe className="h-4 w-4" />,
};

const SOCIAL_ICONS: Record<string, React.ReactNode> = {
  instagram: <Instagram className="h-5 w-5" />,
  facebook: <Facebook className="h-5 w-5" />,
  linkedin: <Linkedin className="h-5 w-5" />,
  twitter: <Twitter className="h-5 w-5" />,
  youtube: <Youtube className="h-5 w-5" />,
  website: <Globe className="h-5 w-5" />,
};

// ── Default palette when no style pack ──
const DEFAULT_PALETTE = {
  primary: "#4361ee",
  secondary: "#6b7280",
  accent: "#7c3aed",
  background: "#ffffff",
};

// ── Promotion Banner Component ──
function PromoBanner({ userId, palette, fonts }: { userId: string; palette: any; fonts: any }) {
  const [promo, setPromo] = useState<any>(null);
  useEffect(() => {
    supabase
      .from("promotions")
      .select("title, description, badge_text, discount_text, expires_at")
      .eq("user_id", userId)
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const p = data[0];
          if (!p.expires_at || new Date(p.expires_at) > new Date()) {
            setPromo(p);
          }
        }
      });
  }, [userId]);

  if (!promo) return null;

  return (
    <div
      style={{
        background: `linear-gradient(90deg, ${palette.primary}, ${palette.accent || palette.primary})`,
        color: "#fff",
        padding: "10px 16px",
        fontFamily: `'${fonts.secondary}', sans-serif`,
        textAlign: "center",
        position: "relative",
        zIndex: 5,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
        {promo.badge_text && (
          <span style={{ background: "rgba(255,255,255,0.2)", borderRadius: 4, padding: "2px 8px", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {promo.badge_text}
          </span>
        )}
        <span style={{ fontSize: 13, fontWeight: 600 }}>{promo.discount_text || promo.title}</span>
      </div>
      {promo.description && (
        <p style={{ fontSize: 11, opacity: 0.9, marginTop: 2 }}>{promo.description}</p>
      )}
    </div>
  );
}

export default function PublicCard() {
  const { handle, cardSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, isLoading, isError } = usePublicCard(handle, cardSlug);

  // Card pages carry their own description; take the site-wide default out while one is shown.
  useEffect(() => {
    const fallback = document.head.querySelector('meta[name="description"]:not([data-rh])');
    if (!fallback) return;
    const parent = fallback.parentNode;
    const next = fallback.nextSibling;
    fallback.remove();
    return () => { if (parent && !fallback.isConnected) parent.insertBefore(fallback, next); };
  }, []);

  const [formSent, setFormSent] = useState(false);
  const [formData, setFormData] = useState({ name: "", phone: "", email: "", message: "" });
  const [honeypot, setHoneypot] = useState("");
  const [formLoadTime] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [contactRevealed, setContactRevealed] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(() => new URLSearchParams(window.location.search).get("review") === "1");
  const viewTracked = useRef(false);

  useEffect(() => {
    clearPointerLocksSoon();
  }, []);

  const profile = data?.profile;
  // Demo account: example banner on top, and no form on the card sends anything.
  const isDemo = !!data?.isDemo;
  const { data: publicReviews = [] } = usePublicReviews(profile?.id);
  const { data: dbProjects = [] } = usePublicProjects(profile?.id);

  // The card's saved look. A Pro template on a plan that no longer includes it shows as its closest free template; nothing is changed in what is saved.
  const cardThemeJson = useMemo(
    // The plan is only acted on when the card is told it; an unknown plan shows the saved template.
    () => themeForPlan(data?.card?.theme_json as Record<string, any> | undefined, (data?.profile as any)?.plan == null || tierAtLeast((data?.profile as any)?.plan, "pro")),
    [data?.card?.theme_json, (data?.profile as any)?.plan],
  );

  // ── Resolve theme from style pack ──
  const theme: ResolvedCardTheme = useMemo(() => {
    const tokens = (data?.stylePack?.theme_tokens as Record<string, any>) ?? {};
    const palettes = (data?.stylePack?.default_palettes as any[]) ?? [];
    const basePalette = palettes[0] ?? DEFAULT_PALETTE;
    const themeJson = cardThemeJson;
    // User overrides from card builder theme editor take priority
    const palette = themeJson.palette
      ? { ...basePalette, ...themeJson.palette }
      : basePalette;
    // Merge custom fonts into tokens
    let mergedTokens = { ...tokens };
    if (themeJson.fonts) {
      mergedTokens = { ...mergedTokens, fontPrimary: themeJson.fonts.primary, fontSecondary: themeJson.fonts.secondary };
    }
    // Merge card style token overrides
    if (themeJson.tokens) {
      const t = themeJson.tokens;
      if (t.button) mergedTokens = { ...mergedTokens, button: { ...(mergedTokens.button ?? {}), ...t.button } };
      if (t.header) mergedTokens = { ...mergedTokens, header: { ...(mergedTokens.header ?? {}), ...t.header } };
      if (t.section) mergedTokens = { ...mergedTokens, section: { ...(mergedTokens.section ?? {}), ...t.section } };
      if (t.spacingScale) mergedTokens = { ...mergedTokens, spacingScale: t.spacingScale };
      if (t.shadow) mergedTokens = { ...mergedTokens, shadow: { ...(mergedTokens.shadow ?? {}), ...t.shadow } };
      if (t.radius) mergedTokens = { ...mergedTokens, radius: { ...(mergedTokens.radius ?? {}), ...t.radius } };
    }
    return resolveCardTheme(mergedTokens, palette, themeJson.fonts);
  }, [data?.stylePack, cardThemeJson]);

  // Booking First template: the next open times, shown right under the name.
  const v2 = templateForLayout(theme.header.layout);
  const nextSlots = useNextBookingSlots(handle, (theme.header.layout === "compact" || !!v2?.needs?.slots) && !!data?.hasAvailability, (data as any)?.availability, v2?.needs?.slotsSameDay ? 6 : 3, !!v2 && !v2.needs?.slotsSameDay);
  // Live template: the postal code or ZIP a visitor typed under "Am I covered?", handed to the quote request.
  const [coveredCode, setCoveredCode] = useState<string | null>(null);
  const hoursLine = useTemplateHours(handle, !!v2?.needs?.hours && !!data?.hasAvailability, (data as any)?.availability);

  // ── Load Google Fonts ──
  const fontsUrl = useMemo(() => {
    const tokens = (data?.stylePack?.theme_tokens as Record<string, any>) ?? {};
    const themeJson = cardThemeJson;
    const mergedTokens = themeJson.fonts
      ? { ...tokens, fontPrimary: themeJson.fonts.primary, fontSecondary: themeJson.fonts.secondary }
      : tokens;
    const extra = templateForLayout(themeJson.tokens?.header?.layout)?.extraFont;
    return getGoogleFontsUrl(mergedTokens, extra ? { ...(themeJson.fonts ?? {}), nameFont: themeJson.fonts?.nameFont ?? extra } : themeJson.fonts);
  }, [data?.stylePack, cardThemeJson]);

  useEffect(() => {
    if (!fontsUrl) return;
    const existing = document.querySelector(`link[href="${fontsUrl}"]`);
    if (existing) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = fontsUrl;
    document.head.appendChild(link);
  }, [fontsUrl]);

  // ── Track card view via edge function (enriches with geo/device data + sends notification) ──
  useEffect(() => {
    if (!handle || !profile?.id || viewTracked.current) return;
    viewTracked.current = true;
    const track = () => {
      supabase.functions.invoke("track-card-view", {
        body: {
          handle,
          meta: getVisitorMeta(),
        },
      }).catch(() => {
        // Silent fail — analytics is non-critical
      });
    };
    if ("requestIdleCallback" in window) {
      (window as any).requestIdleCallback(track);
    } else {
      setTimeout(track, 100);
    }
  }, [handle, profile?.id]);

  // ── Loading ──
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: theme.palette.background }}>
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: theme.palette.secondary }} />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Card not found</p>
      </div>
    );
  }

  const { card, services, recentViewCount } = data!;
  const isOwner = user?.id === profile.id;
  const isUnpublished = !card || card.status !== "published";

  // Non-owners cannot see unpublished cards
  if (isUnpublished && !isOwner) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        {isDemo && <ExampleCardBanner />}
        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2">
          <p className="text-muted-foreground">This card isn't available right now.</p>
          <Link to="/" className="text-xs text-primary hover:underline">Create your own card</Link>
        </div>
      </div>
    );
  }
  const sections: CardSection[] =
    card && Array.isArray(card.sections_json) ? (card.sections_json as unknown as CardSection[]) : [];
  const enabledSections = new Set(sections.filter((s) => s.enabled).map((s) => s.id));
  // Booking shows only when the pro switched the booking section on AND set hours.
  const canBook = Boolean(data?.hasAvailability) && enabledSections.has("booking");
  if (!canBook) enabledSections.delete("booking");
  const sectionContent = (id: string) => sections.find((s) => s.id === id)?.content as Record<string, any> | undefined;
  const professionName = (profile as any)?.professions?.name ?? profile.company ?? "Professional";
  const cardUrl = `${window.location.origin}/${handle}`;
  const themeJson = cardThemeJson;
  const displayJobTitle = (themeJson.job_title as string) || professionName;
  const coverUrl = themeJson.cover_url as string | undefined;
  const showSectionIcons = themeJson.section_icons === true;
  const metallicEffect = themeJson.metallicEffect as import("@/modules/card/components/CardThemeEditor").MetallicEffect | undefined;

  // ── Dynamic hero background ──
  const resolvedHeroBackground = (() => {
    const savedId = themeJson.heroBackgroundId as string | undefined;
    if (savedId) return getHeroBackgroundById(savedId) ?? null;
    if (!coverUrl) return getHeroBackgroundForProfession(professionName);
    return null;
  })();

  // CTA config from theme_json or fallback to legacy primary_cta
  type CtaItem = { id: string; label: string; enabled: boolean; isPrimary: boolean };
  const ctaConfig: CtaItem[] = themeJson.cta_config && Array.isArray(themeJson.cta_config)
    ? (themeJson.cta_config as CtaItem[])
    : [
        { id: profile.primary_cta ?? "call", label: CTA_TYPES.find(c => c.value === (profile.primary_cta ?? "call"))?.label ?? "Call", enabled: true, isPrimary: true },
        ...["call", "text", "email", "vcard"]
          .filter(c => c !== (profile.primary_cta ?? "call"))
          .map(c => ({ id: c, label: CTA_TYPES.find(ct => ct.value === c)?.label ?? c, enabled: true, isPrimary: false })),
      ];
  const enabledCtas = ctaConfig.filter(c => c.enabled && (c.id !== "book" || canBook));
  const primaryCtaItem = enabledCtas.find(c => c.isPrimary) || enabledCtas[0];
  const secondaryCtaItems = enabledCtas.filter(c => c !== primaryCtaItem);
  const primaryCta = primaryCtaItem?.id ?? "call";
  const ctaIconsOnly = themeJson.cta_icons_only === true;
  const socialIconsOnly = themeJson.social_icons_only !== false; // default true
  const socialBtnColor = (themeJson.social_btn_color as string) || "";
  const socialBtnStyle = (themeJson.social_btn_style as string) || "auto";

  const handleCtaClick = (cta: string) => {
    supabase.from("analytics_events").insert({
      user_id: profile.id,
      handle: handle!,
      event_type: "button_click" as const,
      meta_json: { cta },
    }).then();

    if (cta === "call" && profile.phone) window.location.href = `tel:${profile.phone}`;
    else if (cta === "text" && profile.phone) window.location.href = `sms:${profile.phone}`;
    else if (cta === "whatsapp" && profile.phone) {
      const cleanPhone = profile.phone.replace(/[^0-9+]/g, "").replace(/^\+/, "");
      window.open(`https://wa.me/${cleanPhone}`, "_blank");
    } else if (cta === "email" && profile.email) window.location.href = `mailto:${profile.email}`;
    else if (cta === "book") {
      const bookingSection = document.getElementById("booking-section");
      if (bookingSection) bookingSection.scrollIntoView({ behavior: "smooth" });
    } else if (cta === "quote") {
      const quoteSection = document.getElementById("quote-request-section");
      if (quoteSection) quoteSection.scrollIntoView({ behavior: "smooth" });
    } else if (cta === "vcard") {
      downloadVCard({
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        company: profile.company,
        handle: profile.handle,
        profession: professionName,
      });
    }
  };

  const handleFormSubmit = async () => {
    if (!formData.name) return;
    if (isDemo) { toast.info(EXAMPLE_CARD_FORM_MESSAGE); return; }

    // Bot detection
    const botCheck = detectBot(honeypot, formLoadTime);
    if (botCheck.isBot) {
      // Silently pretend success to not reveal detection
      setFormSent(true);
      return;
    }

    setSubmitting(true);
    try {
      const visitorMeta = getVisitorMeta();

      await captureLead({
        ownerId: profile.id,
        name: formData.name,
        email: formData.email || null,
        phone: formData.phone || null,
        source: "card_form",
        activityType: "form_submitted",
        activityTitle: "Contact form submitted via digital card",
        activityDescription: formData.message || null,
        handle: handle ?? null,
        metaJson: visitorMeta,
      });

      setFormSent(true);
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  // Secondary CTAs (from config)
  const secondaryCtas = secondaryCtaItems.map(c => c.id);

  // Card theme-aware inline styles
  const { palette, fonts, radii, spacing, shadows } = theme;
  const gradientBg = (themeJson as any)?.gradientBg as { enabled: boolean; color2: string; direction: string } | undefined;
  const bgPattern = (themeJson as any)?.bgPattern as { type: string; opacity: number } | undefined;

  const cardBackground = gradientBg?.enabled
    ? `linear-gradient(${gradientBg.direction}, ${palette.background}, ${gradientBg.color2})`
    : palette.background;

  const cardContainerStyle: React.CSSProperties = {
    borderRadius: radii.card,
    boxShadow: shadows.card,
    background: cardBackground,
    ...(v2PageBackground(theme) ?? {}),
    fontFamily: `'${fonts.secondary}', sans-serif`,
    overflow: "hidden",
    maxWidth: 440,
    width: "100%",
    position: "relative",
  };

  const SECTION_ICONS: Record<string, LucideIcon> = {
    about: User,
    video_intro: Play,
    services: Briefcase,
    projects: Image,
    quote_calculator: FileText,
    testimonials: Star,
    gallery: Image,
    social: Share2,
    contact: Mail,
    quote_request: FileText,
    booking: Calendar,
  };

  const sectionTitleStyle: React.CSSProperties = {
    fontFamily: `'${fonts.sectionHeadingFont || fonts.primary}', sans-serif`,
    fontWeight: fonts.sectionHeadingFontWeight ?? 600,
    fontSize: fonts.sectionHeadingFontSize ?? 12,
    letterSpacing: "0.08em",
    textTransform: (fonts.sectionHeadingTransform && fonts.sectionHeadingTransform !== "none" ? fonts.sectionHeadingTransform : "uppercase") as any,
    color: palette.secondary,
    marginBottom: 8,
  };

  // A card that chose a template shows its sections in the order set in the editor.
  const slotOrder = themeJson.template_id ? sections.map((s) => s.id) : null;

  const SectionTitle = ({ id, label }: { id: string; label: string }) => {
    const Icon = SECTION_ICONS[id];
    if (theme.section.headingStyle) {
      return <CardSectionHeading theme={theme} label={label} icon={showSectionIcons && Icon ? <Icon size={14} style={{ opacity: 0.7 }} /> : undefined} />;
    }
    return (
      <p style={{ ...sectionTitleStyle, display: "flex", alignItems: "center", gap: 6 }}>
        {showSectionIcons && Icon && <Icon size={14} style={{ opacity: 0.7 }} />}
        {label}
      </p>
    );
  };

  const isModernLayout = (themeJson as any).cardLayout === "modern";
  const cardMetadata = <Helmet><title>{`${profile.name || "Professional"} | ${displayJobTitle || profile.company || "Local service pro"} | guzzl.pro`}</title><meta name="description" content={String(sectionContent("hero")?.tagline || themeJson.tagline || "")} /></Helmet>;

  if (isModernLayout) {
    return (
      <ExampleCardContext.Provider value={isDemo}>
        {isDemo && <ExampleCardBanner />}
        {cardMetadata}
        <ModernCardLayout
          profile={profile}
          card={card}
          theme={theme}
          themeJson={themeJson}
          sections={sections}
          enabledSections={enabledSections}
          sectionContent={sectionContent}
          services={services}
          publicReviews={publicReviews}
          dbProjects={dbProjects}
          recentViewCount={recentViewCount}
          professionName={professionName}
          handle={handle!}
          cardUrl={cardUrl}
          isOwner={isOwner}
          contactRevealed={contactRevealed}
          setContactRevealed={setContactRevealed}
          showReviewForm={showReviewForm}
          setShowReviewForm={setShowReviewForm}
          formSent={formSent}
          formData={formData}
          setFormData={setFormData}
          honeypot={honeypot}
          setHoneypot={setHoneypot}
          submitting={submitting}
          handleFormSubmit={handleFormSubmit}
          handleCtaClick={handleCtaClick}
          onDownloadVCard={() => {
            supabase.from("analytics_events").insert({
              user_id: profile.id,
              handle: handle!,
              event_type: "contact_saved" as const,
              meta_json: getVisitorMeta(),
            }).then();
            downloadVCard({ name: profile.name, email: profile.email, phone: profile.phone, company: profile.company, handle: profile.handle, profession: professionName });
          }}
          onTrackEvent={(eventType, meta) => {
            supabase.from("analytics_events").insert({
              user_id: profile.id,
              handle: handle!,
              event_type: eventType as any,
              meta_json: meta ?? {},
            }).then();
          }}
        />
        {!isOwner && (
          <SmartEngagementPopup
            handle={handle!}
            profileName={(card as any)?.company || (profile as any).company || profile.name || ""}
            palette={palette}
            fonts={fonts}
            delaySeconds={8}
            onAction={(action) => {
              if (action === "quote") document.getElementById("quote-request-section")?.scrollIntoView({ behavior: "smooth" });
              else if (action === "book") document.getElementById("booking-section")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
        )}
        <StickyActionBar
          profileId={profile.id}
          handle={handle!}
          phone={profile.phone}
          email={profile.email}
          professionName={professionName}
          palette={palette}
          enabledCtaIds={enabledCtas.map(c => c.id)}
          onCtaClick={handleCtaClick}
          isOwner={isOwner}
        />
      </ExampleCardContext.Provider>
    );
  }

  return (
    <ExampleCardContext.Provider value={isDemo}>
    {isDemo && <ExampleCardBanner />}
    <div
      className="min-h-screen flex items-start justify-center p-4 py-8"
      style={{ background: `linear-gradient(135deg, ${palette.primary}08, ${palette.accent}06, ${palette.background})` }}
    >
      {cardMetadata}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        style={cardContainerStyle}
      >
        {bgPattern?.type && bgPattern.type !== "none" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              zIndex: (bgPattern as any).coverage === "gaps" ? 0 : 1,
              opacity: bgPattern.opacity,
              backgroundImage: getPatternSvg(bgPattern.type as any, (bgPattern as any).color || palette.secondary),
              backgroundSize: bgPattern.type === "noise" ? "200px 200px" : `${(bgPattern as any).scale ?? 20}px ${(bgPattern as any).scale ?? 20}px`,
            }}
          />
        )}
        {/* Draft preview banner */}
        {isOwner && isUnpublished && (
          <div
            style={{
              background: `linear-gradient(90deg, ${palette.primary}, ${palette.accent || palette.primary})`,
              color: "#fff",
              textAlign: "center",
              padding: "8px 16px",
              fontSize: 12,
              fontWeight: 600,
              fontFamily: `'${fonts.secondary}', sans-serif`,
              letterSpacing: "0.02em",
            }}
          >
            Draft Preview — only you can see this
          </div>
        )}
        {/* Promotion Banner */}
        <PromoBanner userId={profile.id} palette={palette} fonts={fonts} />
        {/* ── Header ── */}
        {enabledSections.has("hero") && (() => {
          const isHeroLayout = theme.header.layout === "hero";

          // Second template set: the whole top of the card, the same component the editor preview draws.
          if (v2) {
            return (
              <div style={{ position: "relative", zIndex: 2 }}>
                <CardTemplateV2
                  theme={theme}
                  name={profile.name || "Your Name"}
                  profession={displayJobTitle}
                  company={themeJson.show_company !== false ? ((card as any)?.company || profile.company) : null}
                  city={profile.city}
                  avatarUrl={profile.avatar_url}
                  coverUrl={coverUrl}
                  coverOffsetY={typeof themeJson.cover_offset_y === "number" ? themeJson.cover_offset_y : 0}
                  coverFlipX={themeJson.cover_flip_x === true}
                  isOnDuty={profile.is_on_duty === true}
                  verified={isVerifiedLevel((profile as any).verification_level)}
                  actions={enabledCtas}
                  onAction={handleCtaClick}
                  sections={sections}
                  canBook={canBook}
                  slots={nextSlots}
                  onBook={() => navigate(`/book/${handle}`)}
                  hours={hoursLine}
                  text={templateTextOf(themeJson, v2.id)}
                  settings={templateSettingsOf(themeJson, v2.id)}
                  logoUrl={(themeJson.logo_url as string) || null}
                  cardUrl={`${window.location.origin}/${handle}`}
                  onCovered={enabledSections.has("quote_request") ? (code) => {
                    setCoveredCode(code);
                    document.getElementById("quote-request-section")?.scrollIntoView?.({ behavior: "smooth" });
                  } : undefined}
                  wallet={walletButtonsFor(navigator.userAgent)}
                  onWallet={(platform) => {
                    supabase.functions.invoke("generate-wallet-pass", { body: { handle, platform } })
                      .then(({ data: pass }) => { if (pass?.url) window.open(pass.url, "_blank"); else toast.info("Wallet passes are not ready yet."); });
                  }}
                  lightbox
                />
              </div>
            );
          }

          // Template heroes: the same component the editor preview draws.
          if (isTemplateHeaderLayout(theme.header.layout)) {
            return (
              <div style={{ padding: `${spacing.section}px`, paddingBottom: 0, position: "relative", zIndex: 2 }}>
                <CardTemplateHero
                  theme={theme}
                  name={profile.name || "Your Name"}
                  profession={displayJobTitle}
                  company={(card as any)?.company || profile.company || undefined}
                  showCompany={themeJson.show_company !== false}
                  city={profile.city}
                  avatarUrl={profile.avatar_url}
                  coverUrl={coverUrl}
                  coverOffsetY={typeof themeJson.cover_offset_y === "number" ? themeJson.cover_offset_y : 0}
                  coverFlipX={themeJson.cover_flip_x === true}
                  logoUrl={(themeJson.logo_url as string) || null}
                  uppercaseName={themeJson.uppercase_name === true}
                  nameItalic={themeJson.name_italic === true}
                  nameFontSize={typeof themeJson.name_font_size === "number" ? themeJson.name_font_size : null}
                  nameFontWeight={typeof themeJson.name_font_weight === "number" ? themeJson.name_font_weight : 700}
                  nameLetterSpacing={typeof themeJson.name_letter_spacing === "number" ? themeJson.name_letter_spacing : 0}
                  isAvailable={profile.is_on_duty === true}
                  actions={enabledCtas}
                  iconsOnly={ctaIconsOnly}
                  onAction={handleCtaClick}
                  photos={templatePhotos(sections)}
                  services={templateServiceNames(sections)}
                  bookingOn={canBook}
                  slots={nextSlots}
                  onBook={() => navigate(`/book/${handle}`)}
                />
              </div>
            );
          }
          
          // Build inline CTA buttons for immersive hero layout
          const heroCtaButtons = isHeroLayout && primaryCtaItem ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ctaIconsOnly ? (
                <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
                  {enabledCtas.map((ctaItem) => (
                    <motion.button
                      key={ctaItem.id}
                      onClick={() => handleCtaClick(ctaItem.id)}
                      title={ctaItem.label}
                      whileHover={{ scale: 1.1, boxShadow: "0 4px 16px -2px rgba(255,255,255,0.3)" }}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: "spring", stiffness: 400, damping: 20 }}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        background: ctaItem.isPrimary ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.15)",
                        color: ctaItem.isPrimary ? palette.primary : "#FFFFFF",
                        border: ctaItem.isPrimary ? "none" : "1.5px solid rgba(255,255,255,0.3)",
                        backdropFilter: "blur(8px)",
                      }}
                    >
                      {CTA_ICONS[ctaItem.id]}
                    </motion.button>
                  ))}
                </div>
              ) : (
                <>
                  <button
                    onClick={() => handleCtaClick(primaryCta)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "12px 24px",
                      borderRadius: theme.button.shape === "pill" ? 9999 : theme.radii.button,
                      background: "rgba(255,255,255,0.95)",
                      color: palette.primary,
                      border: "none",
                      fontWeight: 600,
                      fontSize: 14,
                      fontFamily: `'${fonts.secondary}', sans-serif`,
                      cursor: "pointer",
                      boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
                    }}
                  >
                    {CTA_ICONS[primaryCta]}
                    <span>{primaryCtaItem.label}</span>
                  </button>
                  {secondaryCtaItems.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(secondaryCtaItems.length, 3)}, 1fr)`, gap: 8 }}>
                      {secondaryCtaItems.map((ctaItem) => (
                        <button
                          key={ctaItem.id}
                          onClick={() => handleCtaClick(ctaItem.id)}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 4,
                            padding: "10px 8px",
                            borderRadius: radii.button,
                            border: "1px solid rgba(255,255,255,0.25)",
                            background: "rgba(255,255,255,0.12)",
                            backdropFilter: "blur(8px)",
                            color: "#FFFFFF",
                            cursor: "pointer",
                            fontSize: 11,
                            fontWeight: 500,
                            fontFamily: `'${fonts.secondary}', sans-serif`,
                          }}
                        >
                          {CTA_ICONS[ctaItem.id]}
                          {ctaItem.label}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : undefined;

          return (
            <div style={{ padding: `${spacing.section}px`, paddingBottom: 0 }}>
              <CardSectionWrapper theme={theme} index={0} metallicEffect={metallicEffect} className="relative z-[2] overflow-hidden">
                <div style={{ margin: `-${theme.spacing.inner}px`, marginBottom: 0 }}>
                  <CardHeader
                    theme={theme}
                    name={profile.name || "Your Name"}
                    boldLastName={themeJson.bold_last_name === true}
                    uppercaseName={themeJson.uppercase_name === true}
                    nameLetterSpacing={typeof themeJson.name_letter_spacing === "number" ? themeJson.name_letter_spacing : 0}
                    nameFontWeight={typeof themeJson.name_font_weight === "number" ? themeJson.name_font_weight : 700}
                    firstNameFontWeight={typeof themeJson.first_name_font_weight === "number" ? themeJson.first_name_font_weight : null}
                    nameItalic={themeJson.name_italic === true}
                    nameFontSize={typeof themeJson.name_font_size === "number" ? themeJson.name_font_size : null}
                    subtitleFontSize={typeof themeJson.subtitle_font_size === "number" ? themeJson.subtitle_font_size : null}
                    subtitleItalic={themeJson.subtitle_italic === true}
                    subtitleSpacing={typeof themeJson.subtitle_spacing === "number" ? themeJson.subtitle_spacing : null}
                    showCompany={themeJson.show_company !== false}
                    companyColor={typeof themeJson.company_color === "string" ? themeJson.company_color : null}
                    nameLineHeight={typeof themeJson.name_line_height === "number" ? themeJson.name_line_height : null}
                    nameTextStroke={themeJson.name_text_stroke === true}
                    nameTextStrokeWidth={typeof themeJson.name_text_stroke_width === "number" ? (themeJson.name_text_stroke_width as number) : 1}
                    profession={displayJobTitle}
                    company={profile.company ?? undefined}
                    avatarUrl={profile.avatar_url}
                    coverUrl={coverUrl}
                    avatarBgColor={themeJson.avatar_bg_color as string | undefined}
                    avatarRotation={themeJson.avatar_rotation as number | undefined}
                    avatarBorderWidth={(themeJson.tokens as any)?.header?.avatarBorderWidth ?? 3}
                    avatarSize={(themeJson.tokens as any)?.header?.avatarSize ?? 80}
                    avatarBannerText={(themeJson.tokens as any)?.header?.avatarBannerText ?? ""}
                    avatarBannerBg={(themeJson.tokens as any)?.header?.avatarBannerBg ?? ""}
                    avatarBannerPosition={(themeJson.tokens as any)?.header?.avatarBannerPosition ?? "bottom"}
                    avatarBannerAnimation={(themeJson.tokens as any)?.header?.avatarBannerAnimation ?? "none"}
                    coverOffsetY={themeJson.cover_offset_y as number | undefined}
                    coverFlipX={themeJson.cover_flip_x as boolean | undefined}
                    coverHeight={themeJson.cover_height as number | undefined}
                    logoUrl={themeJson.logo_url as string | undefined}
                    logoFrostedBg={themeJson.logo_frosted_bg !== false}
                    logoGlow={themeJson.logo_glow === true}
                    logoPosition={(themeJson.logo_position as any) ?? "top-right"}
                    logoSize={(themeJson.logo_size as any) ?? "medium"}
                    logoOpacity={typeof themeJson.logo_opacity === "number" ? (themeJson.logo_opacity as number) : 100}
                    logoPadding={typeof themeJson.logo_padding === "number" ? (themeJson.logo_padding as number) : 4}
                    logoNameGap={typeof themeJson.logo_name_gap === "number" ? (themeJson.logo_name_gap as number) : 8}
                    logoVerticalAlign={(themeJson.logo_vertical_align as any) ?? "center"}
                    logoCustomPosition={themeJson.logo_custom_position as { x: number; y: number } | undefined}
                    avatarOffset={themeJson.identity_position as { x: number; y: number } | undefined}
                    metallicEffect={metallicEffect}
                    heroBackground={resolvedHeroBackground}
                    ctaChildren={heroCtaButtons}
                    glassHero={theme.section.cardStyle === "glass"}
                    verificationLevel={getVerificationLevel(profile)}
                    isAvailable={profile.is_on_duty === true}
                  />
                </div>

                {/* Location tag */}
                {profile.city && (
                  <div style={{ display: "flex", alignItems: "center", gap: 4, color: `${palette.secondary}90`, fontSize: 12, marginTop: 8, padding: "0 4px" }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                    {profile.city}
                  </div>
                )}

                {/* CTA Buttons inside the tile */}
                {primaryCtaItem && theme.header.layout !== "hero" && theme.button.layout && (
                  <div style={{ padding: "0 4px", marginTop: 12 }}>
                    <CardActions theme={theme} actions={enabledCtas} iconsOnly={ctaIconsOnly} onAction={handleCtaClick} />
                  </div>
                )}
                {primaryCtaItem && theme.header.layout !== "hero" && !theme.button.layout && (
                  <div style={{ padding: "0 4px", marginTop: 12 }}>
                    {ctaIconsOnly ? (
                      <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                        {enabledCtas.map((ctaItem) => (
                          <motion.button
                            key={ctaItem.id}
                            onClick={() => handleCtaClick(ctaItem.id)}
                            title={ctaItem.label}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.92 }}
                            transition={{ type: "spring", stiffness: 400, damping: 20 }}
                            style={{
                              width: 40, height: 40, borderRadius: "50%",
                              display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                              background: ctaItem.isPrimary ? palette.primary : "transparent",
                              color: ctaItem.isPrimary ? palette.background : palette.primary,
                              border: ctaItem.isPrimary ? "none" : `1.5px solid ${palette.primary}40`,
                            }}
                          >
                            {CTA_ICONS[ctaItem.id]}
                          </motion.button>
                        ))}
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 6 }}>
                        {enabledCtas.map((ctaItem) => (
                          <motion.button
                            key={ctaItem.id}
                            onClick={() => handleCtaClick(ctaItem.id)}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.96 }}
                            transition={{ type: "spring", stiffness: 400, damping: 20 }}
                            style={{
                              flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                              padding: "10px 12px", borderRadius: radii.button,
                              background: ctaItem.isPrimary ? palette.primary : `${palette.primary}10`,
                              color: ctaItem.isPrimary ? palette.background : palette.primary,
                              border: "none", fontWeight: 700, fontSize: 12,
                              fontFamily: `'${fonts.secondary}', sans-serif`, cursor: "pointer",
                            }}
                          >
                            {CTA_ICONS[ctaItem.id]}
                            <span>{ctaItem.label}</span>
                          </motion.button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardSectionWrapper>
            </div>
          );
        })()}

        <div style={{ padding: `${spacing.section}px`, display: "flex", flexDirection: "column", gap: spacing.section, position: "relative", zIndex: 2 }}>
          <CardSlots order={slotOrder} hide={v2?.owns}>

          {themeJson.scan_to_save !== false && (
            <CardButton
              theme={theme}
              fullWidth
              metallicEffect={metallicEffect}
              onClick={() => document.getElementById("scan-to-save-section")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              <ScanLine className="h-4 w-4" />
              <span>Scan Your Card</span>
            </CardButton>
          )}

          {/* ── Sharing Tools ── */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            <QRShareDialog url={cardUrl} name={profile.name || "Contact"} />
            <NFCShareDialog url={cardUrl} name={profile.name || "Contact"} />
            <WalletPassDialog handle={handle!} name={profile.name || "Contact"} />
          </div>

          {/* ── About ── */}
          <CardSlot id="about">
          {enabledSections.has("about") && (
            <CardSectionWrapper theme={theme} index={0} metallicEffect={metallicEffect}>
              <SectionTitle id="about" label="About" />
              <p style={{ fontSize: 14, lineHeight: 1.7, color: palette.secondary, margin: 0 }}>
                {sectionContent("about")?.text || "Passionate professional dedicated to delivering exceptional results."}
              </p>
            </CardSectionWrapper>
          )}
          </CardSlot>

          {/* ── Video Introduction ── */}
          <CardSlot id="video_intro">
          {enabledSections.has("video_intro") && (() => {
            const vc = sectionContent("video_intro");
            const videoUrl = vc?.videoUrl;
            if (!videoUrl) return null;

            const getEmbedUrl = (url: string) => {
              const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?/]+)/);
              if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
              const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
              if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
              const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
              if (loomMatch) return `https://www.loom.com/embed/${loomMatch[1]}`;
              return url;
            };

            return (
              <div>
                <SectionTitle id="video_intro" label={vc?.videoHeading || "Watch"} />
                <CardSectionWrapper theme={theme} index={0.5} metallicEffect={metallicEffect}>
                  <div style={{ borderRadius: radii.button, overflow: "hidden", aspectRatio: "16/9" }}>
                    <iframe
                      src={getEmbedUrl(videoUrl)}
                      style={{ width: "100%", height: "100%", border: "none" }}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  {vc?.videoCaption && (
                    <p style={{ fontSize: 12, color: palette.secondary, margin: "8px 0 0", lineHeight: 1.5, textAlign: "center" }}>
                      {vc.videoCaption}
                    </p>
                  )}
                </CardSectionWrapper>
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Services ── */}
          <CardSlot id="services">
          {enabledSections.has("services") && (() => {
            const cardServices = sectionContent("services")?.items as { name: string; description?: string; price?: string }[] | undefined;
            const hasCardServices = cardServices && cardServices.length > 0;
            const hasDbServices = services.length > 0;

            if (!hasCardServices && !hasDbServices) return null;

            return (
              <CardSectionWrapper theme={theme} index={1} metallicEffect={metallicEffect}>
                <SectionTitle id="services" label="Services" />
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {hasCardServices
                    ? (cardServices ?? []).filter((s) => s.name).map((s, i) => (
                        <motion.div
                          key={i}
                          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: radii.button, cursor: "default" }}
                          whileHover={{ backgroundColor: `${palette.primary}08`, x: 4 }}
                          transition={{ duration: 0.15 }}
                        >
                          <div>
                            <span style={{ fontSize: 14, fontWeight: 500, color: palette.primary }}>{s.name}</span>
                            {s.description && (
                              <p style={{ fontSize: 12, color: palette.secondary, margin: "4px 0 0", opacity: 0.8 }}>{s.description}</p>
                            )}
                          </div>
                          {formatServicePrice(s.price) && (
                            <span style={{ fontSize: 13, color: palette.secondary, fontWeight: 500 }}>{formatServicePrice(s.price)}</span>
                          )}
                        </motion.div>
                      ))
                    : services.map((s) => (
                        <motion.div
                          key={s.id}
                          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: radii.button, cursor: "default" }}
                          whileHover={{ backgroundColor: `${palette.primary}08`, x: 4 }}
                          transition={{ duration: 0.15 }}
                        >
                          <span style={{ fontSize: 14, fontWeight: 500, color: palette.primary }}>{s.name}</span>
                          <span className="text-xs text-muted-foreground">{formatServiceDuration(s.duration_min)}</span>
                          {formatServicePrice(s.price) && (
                            <span style={{ fontSize: 13, color: palette.secondary }}>{formatServicePrice(s.price)}</span>
                          )}
                        </motion.div>
                      ))
                  }
                </div>
              </CardSectionWrapper>
            );
          })()}
          </CardSlot>

          {/* ── Before / After Projects (card section content) ── */}
          <CardSlot id="projects">
          {enabledSections.has("projects") && (() => {
            const projectItems = sectionContent("projects")?.items as { title: string; beforeImage: string; afterImage: string; description?: string }[] | undefined;
            if (!projectItems || projectItems.length === 0) return null;

            return (
              <div>
                <SectionTitle id="projects" label={sectionContent("projects")?.heading || "Our Work"} />
                <ProjectShowcase
                  projects={projectItems}
                  theme={theme}
                  metallicEffect={metallicEffect}
                  baseIndex={15}
                />
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Project Gallery from DB ── */}
          {dbProjects.length > 0 && (
            <div>
              <SectionTitle id="project-gallery" label="Project Gallery" />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
                {dbProjects.map((proj, i) => (
                  <a
                    key={proj.id}
                    href={`/project/${proj.id}`}
                    style={{
                      display: "block",
                      borderRadius: radii.card,
                      overflow: "hidden",
                      border: `1px solid ${palette.secondary}20`,
                      background: palette.background,
                      textDecoration: "none",
                      transition: "transform 0.2s, box-shadow 0.2s",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 4px 16px ${palette.primary}15`; }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = ""; }}
                  >
                    {(proj.after_image_url || proj.before_image_url) && (
                      <img
                        src={(proj.after_image_url || proj.before_image_url)!}
                        alt={proj.title}
                        loading="lazy"
                        style={{ width: "100%", height: 120, objectFit: "cover" }}
                      />
                    )}
                    <div style={{ padding: "8px 10px" }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: palette.primary, margin: 0, fontFamily: `'${fonts.primary}', sans-serif` }}>
                        {proj.title}
                      </p>
                      {proj.location && (
                        <p style={{ fontSize: 10, color: palette.secondary, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 3 }}>
                          <MapPin style={{ width: 10, height: 10 }} /> {proj.location}
                        </p>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          <CardSlot id="quote_calculator">
          {enabledSections.has("quote_calculator") && getSavedCalcPreset(sectionContent("quote_calculator")) && (
            <div id="quote-calculator-section">
              <SectionTitle id="quote_calculator" label={sectionContent("quote_calculator")?.heading || "Instant Quote"} />
              <QuoteCalculator
                theme={theme}
                profileId={profile.id}
                handle={handle!}
                profession={professionName}
                metallicEffect={metallicEffect}
                customPreset={getSavedCalcPreset(sectionContent("quote_calculator"))!}
              />
            </div>
          )}
          </CardSlot>

          <CardSlot id="booking">
          {enabledSections.has("booking") && (
            <div id="booking-section">
              <Link to={`/book/${handle}`} style={{ textDecoration: "none" }}>
                <CardButton theme={theme} fullWidth metallicEffect={metallicEffect}>
                  <Calendar className="h-4 w-4" />
                  <span>{sectionContent("booking")?.bookingHeading || "Book an Appointment"}</span>
                </CardButton>
              </Link>
            </div>
          )}
          </CardSlot>

          {/* ── Testimonials ── */}
          <CardSlot id="testimonials">
          {enabledSections.has("testimonials") && (() => {
            const testimonials = sectionContent("testimonials")?.testimonials as { name: string; text: string; role?: string }[] | undefined;
            const hasContent = testimonials && testimonials.length > 0;
            if (!hasContent) return null;

            return (
              <div>
                <SectionTitle id="testimonials" label="Testimonials" />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {testimonials!.map((t, i) => (
                        <CardSectionWrapper key={i} theme={theme} index={i + 2} metallicEffect={metallicEffect}>
                          <div style={{ display: "flex", gap: 2, marginBottom: 8 }}>
                            {[...Array(5)].map((_, j) => (
                              <Star key={j} className="h-3.5 w-3.5" style={{ fill: "#f59e0b", color: "#f59e0b" }} />
                            ))}
                          </div>
                          <p style={{ fontSize: 14, fontStyle: "italic", color: palette.secondary, margin: 0, lineHeight: 1.6 }}>
                            "{t.text}"
                          </p>
                          <p style={{ fontSize: 12, color: `${palette.secondary}99`, margin: 0, marginTop: 8 }}>
                            — {t.name}{t.role ? `, ${t.role}` : ""}
                          </p>
                        </CardSectionWrapper>
                      ))}
                </div>
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Client Reviews (from database) ── */}
          {publicReviews.length > 0 && (() => {
            const avgRating = publicReviews.reduce((sum, r) => sum + r.rating, 0) / publicReviews.length;
            const distribution = [5, 4, 3, 2, 1].map(n => ({
              stars: n,
              count: publicReviews.filter(r => r.rating === n).length,
              pct: Math.round((publicReviews.filter(r => r.rating === n).length / publicReviews.length) * 100),
            }));
            const isTopRated = avgRating >= 4.5 && publicReviews.length >= 5;
            const isFavorite = publicReviews.filter(r => r.rating === 5).length >= publicReviews.length * 0.7;

            return (
              <div>
                <SectionTitle id="reviews" label="What Customers Are Saying" />

                {/* Trust badges */}
                {(isTopRated || isFavorite || publicReviews.length >= 10) && (
                  <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
                    {isTopRated && (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: "#f59e0b20", color: "#d97706" }}>
                        ⭐ Top Rated
                      </span>
                    )}
                    {publicReviews.length >= 10 && (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: `${palette.primary}15`, color: palette.primary }}>
                        ✓ Verified Reviews
                      </span>
                    )}
                    {isFavorite && (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: "#2563eb20", color: "#2563eb" }}>
                        ❤ Customer Favorite
                      </span>
                    )}
                  </div>
                )}

                {/* Aggregated rating summary */}
                <CardSectionWrapper theme={theme} index={6} metallicEffect={metallicEffect}>
                  <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                    <div style={{ textAlign: "center", minWidth: 80 }}>
                      <p style={{ fontSize: 36, fontWeight: 700, color: palette.primary, margin: 0, lineHeight: 1 }}>
                        {avgRating.toFixed(1)}
                      </p>
                      <div style={{ display: "flex", justifyContent: "center", gap: 2, margin: "6px 0 4px" }}>
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star
                            key={s}
                            className="h-3.5 w-3.5"
                            style={{
                              fill: s <= Math.round(avgRating) ? "#f59e0b" : `${palette.secondary}30`,
                              color: s <= Math.round(avgRating) ? "#f59e0b" : `${palette.secondary}30`,
                            }}
                          />
                        ))}
                      </div>
                      <p style={{ fontSize: 11, color: palette.secondary, margin: 0, opacity: 0.7 }}>
                        {publicReviews.length} review{publicReviews.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                      {distribution.map(d => (
                        <div key={d.stars} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 11, color: palette.secondary, width: 12, textAlign: "right" }}>{d.stars}</span>
                          <Star className="h-2.5 w-2.5" style={{ fill: "#f59e0b", color: "#f59e0b" }} />
                          <div style={{ flex: 1, height: 6, borderRadius: 3, background: `${palette.secondary}15` }}>
                            <div style={{ width: `${d.pct}%`, height: "100%", borderRadius: 3, background: "#f59e0b", transition: "width 0.3s" }} />
                          </div>
                          <span style={{ fontSize: 10, color: `${palette.secondary}80`, width: 20 }}>{d.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardSectionWrapper>

                {/* Individual reviews */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                  {publicReviews.slice(0, 6).map((review, i) => (
                    <CardSectionWrapper key={review.id} theme={theme} index={i + 7} metallicEffect={metallicEffect}>
                      <div style={{ display: "flex", gap: 2, marginBottom: 6 }}>
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star
                            key={s}
                            className="h-3 w-3"
                            style={{
                              fill: s <= review.rating ? "#f59e0b" : `${palette.secondary}30`,
                              color: s <= review.rating ? "#f59e0b" : `${palette.secondary}30`,
                            }}
                          />
                        ))}
                      </div>
                      {review.review_text && (
                        <p style={{ fontSize: 13, color: palette.secondary, margin: 0, lineHeight: 1.6, fontStyle: "italic" }}>
                          "{review.review_text}"
                        </p>
                      )}
                      <p style={{ fontSize: 12, color: `${palette.secondary}99`, margin: "6px 0 0", fontWeight: 500 }}>
                        — {review.reviewer_name}
                      </p>
                      {review.owner_response && (
                        <div style={{ marginTop: 10, paddingLeft: 10, borderLeft: `2px solid ${palette.primary}40` }}>
                          <p style={{ fontSize: 11, fontWeight: 600, color: palette.primary, margin: 0 }}>Response from business</p>
                          <p style={{ fontSize: 12, color: palette.secondary, margin: "3px 0 0", lineHeight: 1.5 }}>
                            {review.owner_response}
                          </p>
                        </div>
                      )}
                    </CardSectionWrapper>
                  ))}
                </div>

                {/* Leave a review button */}
                {!showReviewForm ? (
                  <button
                    onClick={() => setShowReviewForm(true)}
                    style={{
                      width: "100%",
                      marginTop: 10,
                      padding: "10px 20px",
                      borderRadius: theme.button.shape === "pill" ? "9999px" : radii.button,
                      border: `1.5px solid ${palette.primary}30`,
                      background: `${palette.primary}08`,
                      color: palette.primary,
                      fontSize: 13,
                      fontWeight: 500,
                      fontFamily: `'${fonts.secondary}', sans-serif`,
                      cursor: "pointer",
                      transition: "all 0.2s",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <Star className="h-4 w-4" />
                    Leave a Review
                  </button>
                ) : (
                  <CardSectionWrapper theme={theme} index={14} metallicEffect={metallicEffect}>
                    <ReviewForm userId={profile.id} onSuccess={() => setShowReviewForm(false)} />
                  </CardSectionWrapper>
                )}
              </div>
            );
          })()}

          {/* Review form when no reviews exist but ?review=1 */}
          {publicReviews.length === 0 && showReviewForm && (
            <div>
              <SectionTitle id="reviews" label="Leave a Review" />
              <CardSectionWrapper theme={theme} index={6} metallicEffect={metallicEffect}>
                <ReviewForm userId={profile.id} onSuccess={() => setShowReviewForm(false)} />
              </CardSectionWrapper>
            </div>
          )}

          <CardSlot id="gallery">
          {enabledSections.has("gallery") && (() => {
            const images = sectionContent("gallery")?.images as { url: string; caption?: string }[] | undefined;
            if (!images || images.length === 0) return null;

            return (
              <div>
                <SectionTitle id="gallery" label="Gallery" />
                <GalleryLightbox images={images} radii={radii.button} palette={palette} />
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Social Links ── */}
          <CardSlot id="social">
          {enabledSections.has("social") && (() => {
            const links = sectionContent("social")?.links as { platform: string; url: string }[] | undefined;
            const hasLinks = links && links.length > 0;
            // A template may switch Social on before any link is added: show nothing rather than dead buttons.
            if (!hasLinks && themeJson.template_id) return null;

            const platformIcon = (platform: string) => {
              const key = platform.toLowerCase().replace("/x", "");
              return SOCIAL_ICONS[key] || <Globe className="h-5 w-5" />;
            };

            const sc = socialBtnColor || palette.primary;
            const socialStyle = ((): React.CSSProperties => {
              const base: React.CSSProperties = {
                borderRadius: theme.button.shape === "pill" ? "9999px" : radii.button,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.2s",
                textDecoration: "none",
                fontSize: 10,
                fontWeight: 500,
                fontFamily: `'${fonts.secondary}', sans-serif`,
              };
              if (socialBtnStyle === "filled") {
                return { ...base, background: sc, color: palette.background, border: "none" };
              } else if (socialBtnStyle === "outline") {
                return { ...base, background: "transparent", color: sc, border: `2px solid ${sc}` };
              }
              return { ...base, border: `1px solid ${sc}20`, background: `${sc}08`, color: sc };
            })();

            const sizeStyle = (iconOnly: boolean): React.CSSProperties => ({
              width: iconOnly ? 44 : "auto",
              minWidth: iconOnly ? undefined : 64,
              height: iconOnly ? 44 : "auto",
              padding: iconOnly ? 0 : "10px 14px",
              flexDirection: iconOnly ? "row" as const : "column" as const,
              gap: iconOnly ? 0 : 4,
            });

            return (
              <div>
                <SectionTitle id="social" label="Connect" />
                <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
                  {hasLinks
                    ? links!.filter((l) => l.url).map((link, i) => (
                        <a
                          key={i}
                          href={link.url.startsWith("http") ? link.url : `https://${link.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ ...socialStyle, ...sizeStyle(socialIconsOnly) }}
                          title={link.platform}
                        >
                          {platformIcon(link.platform)}
                          {!socialIconsOnly && <span>{link.platform}</span>}
                        </a>
                      ))
                    : ["instagram", "facebook", "linkedin", "twitter"].map((platform) => (
                        <button
                          key={platform}
                          style={{ ...socialStyle, ...sizeStyle(socialIconsOnly) }}
                          onClick={() => toast.info(`${platform} link not configured yet`)}
                        >
                          {SOCIAL_ICONS[platform]}
                          {!socialIconsOnly && <span style={{ textTransform: "capitalize" }}>{platform}</span>}
                        </button>
                      ))
                  }
                </div>
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Contact / Lead Capture ── */}
          <CardSlot id="contact">
          {enabledSections.has("contact") && (
            <div>
              <SectionTitle id="contact" label={sectionContent("contact")?.heading || "Get in Touch"} />
              {sectionContent("contact")?.description && (
                <p style={{ fontSize: 13, color: palette.secondary, margin: "0 0 12px", lineHeight: 1.5 }}>
                  {sectionContent("contact")?.description}
                </p>
              )}
              {formSent ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  style={{
                    padding: 24,
                    borderRadius: radii.card,
                    background: `${palette.primary}10`,
                    textAlign: "center",
                  }}
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.15 }}
                    style={{ fontSize: 36, marginBottom: 8 }}
                  >
                    ✓
                  </motion.div>
                  <p style={{ fontSize: 15, fontWeight: 600, color: palette.primary, margin: 0 }}>
                    Message sent!
                  </p>
                  <p style={{ fontSize: 13, color: palette.secondary, margin: "4px 0 0" }}>
                    We'll be in touch shortly.
                  </p>
                </motion.div>
              ) : (
                <CardSectionWrapper theme={theme} index={4} metallicEffect={metallicEffect}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {/* Honeypot field — hidden from real users, catches bots */}
                    <input
                      type="text"
                      name="website_url"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      autoComplete="off"
                      tabIndex={-1}
                      aria-hidden="true"
                      style={{ position: "absolute", left: "-9999px", opacity: 0, height: 0, width: 0 }}
                    />
                    <input
                      placeholder="Your name *"
                      value={formData.name}
                      onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
                      style={{
                        padding: "10px 14px",
                        borderRadius: radii.button,
                        border: `1px solid ${palette.secondary}30`,
                        fontSize: 14,
                        fontFamily: `'${fonts.secondary}', sans-serif`,
                        outline: "none",
                        background: "transparent",
                        color: palette.primary,
                      }}
                    />
                    <input
                      placeholder="Phone number"
                      value={formData.phone}
                      onChange={(e) => setFormData((f) => ({ ...f, phone: e.target.value }))}
                      style={{
                        padding: "10px 14px",
                        borderRadius: radii.button,
                        border: `1px solid ${palette.secondary}30`,
                        fontSize: 14,
                        fontFamily: `'${fonts.secondary}', sans-serif`,
                        outline: "none",
                        background: "transparent",
                        color: palette.primary,
                      }}
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      value={formData.email}
                      onChange={(e) => setFormData((f) => ({ ...f, email: e.target.value }))}
                      style={{
                        padding: "10px 14px",
                        borderRadius: radii.button,
                        border: `1px solid ${palette.secondary}30`,
                        fontSize: 14,
                        fontFamily: `'${fonts.secondary}', sans-serif`,
                        outline: "none",
                        background: "transparent",
                        color: palette.primary,
                      }}
                    />
                    <textarea
                      placeholder="Message (optional)"
                      rows={3}
                      value={formData.message}
                      onChange={(e) => setFormData((f) => ({ ...f, message: e.target.value }))}
                      style={{
                        padding: "10px 14px",
                        borderRadius: radii.button,
                        border: `1px solid ${palette.secondary}30`,
                        fontSize: 14,
                        fontFamily: `'${fonts.secondary}', sans-serif`,
                        outline: "none",
                        resize: "vertical",
                        background: "transparent",
                        color: palette.primary,
                      }}
                    />
                    <CardButton
                      theme={theme}
                      fullWidth
                      metallicEffect={metallicEffect}
                      onClick={handleFormSubmit}
                    >
                      <Send className="h-4 w-4" />
                      <span>{submitting ? "Sending..." : "Send Message"}</span>
                    </CardButton>
                  </div>
                </CardSectionWrapper>
              )}
            </div>
          )}
          </CardSlot>

          {/* ── Scan to Save ── */}
          {themeJson.scan_to_save !== false && (
            <div id="scan-to-save-section">
              <SectionTitle id="scan_to_save" label="Scan Your Card" />
              <CardSectionWrapper theme={theme} index={5} metallicEffect={metallicEffect}>
                <ScanToSaveWidget
                  ownerId={profile.id}
                  handle={handle!}
                  palette={palette}
                  fonts={fonts}
                  radii={radii}
                />
              </CardSectionWrapper>
            </div>
          )}

          <CardSlot id="quote_request">
          {enabledSections.has("quote_request") && (
            <div id="quote-request-section">
              <SectionTitle id="quote_request" label={sectionContent("quote_request")?.heading || "Request a Quote"} />
              <QuoteRequestForm
                theme={theme}
                profileId={profile.id}
                handle={handle!}
                metallicEffect={metallicEffect}
                sectionContent={sectionContent("quote_request")}
                prefill={coveredCode ? { location: coveredCode, description: `Do you cover my area? My postal code or ZIP is ${coveredCode}.` } : undefined}
              />
            </div>
          )}
          </CardSlot>

          {/* ── Contact Info (protected against scrapers) ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {profile.phone && (
              <a
                href={contactRevealed ? `tel:${profile.phone}` : "#"}
                onClick={(e) => {
                  if (!contactRevealed) {
                    e.preventDefault();
                    setContactRevealed(true);
                    // Log reveal event
                    supabase.from("analytics_events").insert({
                      user_id: profile.id,
                      handle: handle!,
                      event_type: "button_click" as const,
                      meta_json: { action: "reveal_contact" },
                    }).then();
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 13,
                  color: palette.secondary,
                  textDecoration: "none",
                  cursor: "pointer",
                }}
              >
                <Phone className="h-3.5 w-3.5" style={{ color: palette.primary }} />
                {contactRevealed ? profile.phone : maskPhone(profile.phone)}
                {!contactRevealed && (
                  <span style={{ fontSize: 11, color: palette.primary, fontWeight: 500 }}>Tap to reveal</span>
                )}
              </a>
            )}
            {profile.email && (
              <a
                href={contactRevealed ? `mailto:${profile.email}` : "#"}
                onClick={(e) => {
                  if (!contactRevealed) {
                    e.preventDefault();
                    setContactRevealed(true);
                    supabase.from("analytics_events").insert({
                      user_id: profile.id,
                      handle: handle!,
                      event_type: "button_click" as const,
                      meta_json: { action: "reveal_contact" },
                    }).then();
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 13,
                  color: palette.secondary,
                  textDecoration: "none",
                  cursor: "pointer",
                }}
              >
                <Mail className="h-3.5 w-3.5" style={{ color: palette.primary }} />
                {contactRevealed ? profile.email : obfuscateEmail(profile.email)}
                {!contactRevealed && (
                  <span style={{ fontSize: 11, color: palette.primary, fontWeight: 500 }}>Tap to reveal</span>
                )}
              </a>
            )}
          </div>

          {/* ── Save Contact Button ── */}
          <button
            onClick={() => {
              supabase.from("analytics_events").insert({
                user_id: profile.id,
                handle: handle!,
                event_type: "contact_saved" as const,
                meta_json: getVisitorMeta(),
              }).then();
              downloadVCard({
                name: profile.name,
                email: profile.email,
                phone: profile.phone,
                company: profile.company,
                handle: profile.handle,
                profession: professionName,
              });
            }}
            style={{
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "10px 20px",
              borderRadius: theme.button.shape === "pill" ? "9999px" : radii.button,
              border: `1.5px solid ${palette.primary}30`,
              background: `${palette.primary}08`,
              color: palette.primary,
              fontSize: 14,
              fontWeight: 500,
              fontFamily: `'${fonts.secondary}', sans-serif`,
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = `${palette.primary}15`;
              e.currentTarget.style.borderColor = `${palette.primary}50`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = `${palette.primary}08`;
              e.currentTarget.style.borderColor = `${palette.primary}30`;
            }}
          >
            <Download className="h-4 w-4" />
            <span>Save Contact</span>
          </button>
          <p style={{ fontSize: 11, color: `${palette.secondary}90`, textAlign: "center", marginTop: -2 }}>
            Downloads .vcf to your phone
          </p>

          {showsBranding((profile as any)?.plan ?? "free") && (
            <div style={{ textAlign: "center", paddingTop: 12, borderTop: `1px solid ${palette.secondary}15`, marginTop: 8 }}>
              <a
                href={`/?ref=card&from=${handle}`}
                onClick={() => {
                  supabase.from("analytics_events").insert({
                    user_id: profile.id,
                    handle: handle!,
                    event_type: "button_click" as const,
                    meta_json: { cta: "powered_by_footer", referrer_handle: handle },
                  }).then();
                }}
                style={{ fontSize: 11, color: `${palette.secondary}90`, textDecoration: "none", display: "inline-block" }}
              >
                Powered by{" "}
                <span><span style={{ fontWeight: 700, color: palette.primary }}>guzzl</span><span style={{ fontWeight: 400 }}>.pro</span></span>
              </a>
              <p style={{ fontSize: 10, color: `${palette.secondary}60`, margin: "4px 0 0" }}>
                <a
                  href={`/auth?ref=card&from=${handle}`}
                  onClick={() => {
                    supabase.from("analytics_events").insert({
                      user_id: profile.id,
                      handle: handle!,
                      event_type: "button_click" as const,
                      meta_json: { cta: "create_your_own", referrer_handle: handle },
                    }).then();
                  }}
                  style={{ color: palette.primary, textDecoration: "none", fontWeight: 500 }}
                >
                  Create your own smart business card →
                </a>
              </p>
              {!isDemo && <p data-testid="need-another-pro" style={{ fontSize: 11, color: `${palette.secondary}90`, margin: "6px 0 0" }}>
                Need another pro?{" "}
                <a
                  href="/discover"
                  onClick={() => {
                    supabase.from("analytics_events").insert({
                      user_id: profile.id,
                      handle: handle!,
                      event_type: "button_click" as const,
                      meta_json: { cta: "find_more_pros", referrer_handle: handle },
                    }).then();
                  }}
                  style={{ color: palette.primary, textDecoration: "none", fontWeight: 500, display: "inline-block", padding: "12px 0" }}
                >
                  Find one on guzzl.pro
                </a>
              </p>}
            </div>
          )}
          </CardSlots>
        </div>
      </motion.div>

      {/* Floating WhatsApp button */}
      {!isOwner && profile.phone && enabledCtas.some(c => c.id === "whatsapp") && (() => {
        const cleanPhone = profile.phone!.replace(/[^0-9+]/g, "").replace(/^\+/, "");
        return (
          <motion.a
            href={`https://wa.me/${cleanPhone}`}
            target="_blank"
            rel="noopener noreferrer"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 2, type: "spring", stiffness: 300, damping: 20 }}
            onClick={() => {
              supabase.from("analytics_events").insert({
                user_id: profile.id,
                handle: handle!,
                event_type: "button_click" as const,
                meta_json: { cta: "whatsapp_floating" },
              }).then();
            }}
            style={{
              position: "fixed",
              bottom: 80,
              right: 20,
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "#2563EB",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 20px rgba(37,99,235,0.4)",
              zIndex: 40,
              cursor: "pointer",
            }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <MessageCircle className="h-6 w-6" />
          </motion.a>
        );
      })()}

      {/* Smart engagement popup after delay */}
      {!isOwner && (
        <SmartEngagementPopup
          handle={handle!}
          profileName={(card as any)?.company || (profile as any).company || profile.name || ""}
          palette={palette}
          fonts={fonts}
          delaySeconds={8}
          canBook={canBook}
          onAction={(action) => {
            if (action === "quote") {
              const el = document.getElementById("quote-request-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            } else if (action === "book") {
              const el = document.getElementById("booking-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            } else if (action === "ask") {
              const el = document.getElementById("contact-form-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
              else {
                const quote = document.getElementById("quote-request-section");
                if (quote) quote.scrollIntoView({ behavior: "smooth" });
              }
            }
          }}
        />
      )}

      {/* Sticky Action Bar for conversions */}
      <StickyActionBar
        profileId={profile.id}
        handle={handle!}
        phone={profile.phone}
        email={profile.email}
        professionName={professionName}
        palette={palette}
        enabledCtaIds={enabledCtas.map(c => c.id)}
        onCtaClick={handleCtaClick}
        isOwner={isOwner}
      />
    </div>
    </ExampleCardContext.Provider>
  );
}

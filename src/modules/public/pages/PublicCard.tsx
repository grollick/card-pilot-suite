import { cardInkOf, fillOn, inkOn, inkVars, over } from "@/lib/cardInk";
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
import { isCustomerReview, reviewSummary, TESTIMONIAL_LABEL } from "@/lib/reviewKinds";
import { cardShareMeta } from "@/lib/cardShareMeta";
import CardNotFound from "@/modules/public/components/CardNotFound";
import { useCardHomeScreenIdentity } from "@/hooks/useCardHomeScreenIdentity";
import SaveCardToHomeScreen from "@/components/pwa/SaveCardToHomeScreen";
import OfflineCardNote from "@/components/pwa/OfflineCardNote";
import { usePublicProjects } from "@/hooks/useProjects";
import ReviewForm from "@/modules/public/components/ReviewForm";
import { supabase } from "@/integrations/supabase/client";
import { captureLead } from "@/lib/captureLead";
import { obfuscateEmail, maskPhone, detectBot } from "@/lib/contactProtection";
import { toast } from "sonner";
import { useBookingConfirmLink } from "@/hooks/useBookingConfirmLink";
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
import ReferralBanner from "@/modules/repeat/components/ReferralBanner";
import ReminderConsent from "@/components/ReminderConsent";
import SmartEngagementPopup from "@/modules/card/components/SmartEngagementPopup";
import StickyActionBar from "@/modules/card/components/StickyActionBar";
import CardReceptionist from "@/modules/card/components/CardReceptionist";
import PhotoQuote, { usePhotoQuoteOn } from "@/modules/card/components/PhotoQuote";
import { photoQuoteSettingsOf } from "@/lib/photoQuote";
import GalleryLightbox from "@/modules/card/components/GalleryLightbox";
import ProjectShowcase from "@/modules/card/components/ProjectShowcase";
import { defaultCtaConfig } from "@/modules/card/components/CtaEditor";
import QuoteCalculator, { getSavedCalcPreset } from "@/modules/card/components/QuoteCalculator";
import ScanToSaveWidget from "@/modules/card/components/ScanToSaveWidget";
import { getHeroBackgroundForProfession, getHeroBackgroundById } from "@/lib/heroBackgrounds";
import PoweredByFooter from "@/modules/card/components/PoweredByFooter";
import ModernCardLayout from "@/modules/card/components/ModernCardLayout";
import { SECTION_ICONS } from "@/modules/card/components/sectionIcons";
import CardTemplateHero, { CardActions, CardSectionHeading, CardSocialLinks, templatePhotos, templateServiceNames } from "@/modules/card/components/CardTemplateHero";
import { CardSlot, CardSlots } from "@/modules/card/components/CardSlots";
import { useNextBookingSlots, useTemplateHours } from "@/hooks/useNextBookingSlots";
import { logoSettingsOf } from "@/lib/cardLogo";
import { cardPageLook } from "@/lib/cardFrame";
import CardTemplateV2, { v2PageBackground } from "@/modules/card/components/CardTemplateV2";
import { isVerifiedLevel } from "@/modules/card/components/CardBuilderPreview";
import { cardFontsOf } from "@/lib/cardText";
import { templateForLayout, templateTextOf, templateSettingsFor, themeForPlan, walletButtonsFor, walletPassesReady } from "@/lib/cardTemplates";
import { tierAtLeast } from "@/lib/planTiers";
import CardSkin from "@/modules/card/skins/CardSkin";
import { skinEmbedTheme, skinLook } from "@/lib/cardSkins";
import { ownDocumentUrl, useCardTrust, trustApi } from "@/hooks/useTrust";
import { TRUST_SETTINGS_PATH } from "@/lib/trust";
import { useBrandLogo } from "@/hooks/useBrandLogo";
import { BrandLogoProvider } from "@/modules/card/components/BrandLogoContext";
import { logoReadsOn, LOGO_PLACE_BG } from "@/lib/brandLogoPick";
import { TrustDocumentViewer } from "@/modules/trust/components/TrustSettings";
import { useBookingPicks } from "@/hooks/useBookingPicks";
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
  const band = fillOn([palette.primary, palette.accent || palette.primary], { angle: "90deg" });

  return (
    <div
      style={{
        background: band.background,
        color: band.color,
        padding: "10px 16px",
        fontFamily: `'${fonts.secondary}', sans-serif`,
        textAlign: "center",
        position: "relative",
        zIndex: 5,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
        {promo.badge_text && (
          <span style={{ border: "1px solid currentColor", borderRadius: 4, padding: "1px 7px", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {promo.badge_text}
          </span>
        )}
        <span style={{ fontSize: 13, fontWeight: 600 }}>{promo.discount_text || promo.title}</span>
      </div>
      {promo.description && (
        <p style={{ fontSize: 11, marginTop: 2 }}>{promo.description}</p>
      )}
    </div>
  );
}

export default function PublicCard() {
  return (
    <>
      <ReferralBanner />
      <PublicCardPage />
    </>
  );
}

function PublicCardPage() {
  const { handle, cardSlug } = useParams();
  const navigate = useNavigate();
  // The admin screenshot button moves to the top corner here, so it can never sit on the card's dock or assistant button.
  useEffect(() => {
    document.body.setAttribute("data-public-card", "");
    return () => document.body.removeAttribute("data-public-card");
  }, []);
  const { user } = useAuth();
  const { data, isLoading, isError } = usePublicCard(handle, cardSlug);
  useBookingConfirmLink();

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
  const [formData, setFormData] = useState<{ name: string; phone: string; email: string; message: string; remind?: boolean }>({ name: "", phone: "", email: "", message: "" });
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
  // "Add to Home Screen" from a public card saves this card, with the pro's name and photo.
  useCardHomeScreenIdentity({
    handle, slug: cardSlug, name: profile?.name, company: (data as any)?.card?.company || profile?.company,
    photo: profile?.avatar_url, enabled: !!profile && (data as any)?.card?.status === "published" && !isDemo,
  });
  const offlineCopy = !!(data as any)?.offlineCopy;
  // Photo quote: shown only when the pro switched it on and the server says the plan includes it.
  const photoQuoteOn = usePhotoQuoteOn((data as any)?.card?.id, (data as any)?.card?.theme_json, (data as any)?.card?.status === "published") && !offlineCopy;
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
    // One reading of the card's text settings, old keys included (cardFontsOf).
    const cardFonts = cardFontsOf(themeJson);
    if (cardFonts) {
      mergedTokens = { ...mergedTokens, fontPrimary: cardFonts.primary ?? mergedTokens.fontPrimary, fontSecondary: cardFonts.secondary ?? mergedTokens.fontSecondary };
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
    return resolveCardTheme(mergedTokens, palette, cardFonts);
  }, [data?.stylePack, cardThemeJson]);

  // Booking First template: the next open times, shown right under the name.
  const v2 = templateForLayout(theme.header.layout);
  const nextSlots = useNextBookingSlots(handle, (theme.header.layout === "compact" || !!v2?.needs?.slots) && !!data?.hasAvailability, (data as any)?.availability, v2?.needs?.slotsSameDay ? 6 : 3, !!v2 && !v2.needs?.slotsSameDay);
  // Live template: the postal code or ZIP a visitor typed under "Am I covered?", handed to the quote request.
  const [coveredCode, setCoveredCode] = useState<string | null>(null);
  // Premium templates: the skin that draws everything under the top of the card, and the real open times it shows.
// The pro's one brand logo. A card with a logo of its own draws that instead.
  const { data: brandLogo } = useBrandLogo(data?.profile?.id);
  const cardBrand = (cardThemeJson as any)?.logo_own === true ? null : brandLogo ?? null;
  const skin = useMemo(() => skinLook(theme), [theme]);
  const picks = useBookingPicks(handle, !!skin && !!data?.hasAvailability, (data as any)?.availability, 5);
  // Trust panel: only on a Premium design, and only what the server says is true today for a paid account.
  const cardTrust = useCardTrust((data as any)?.profile?.id, !!skin);
  const [trustDocument, setTrustDocument] = useState<{ url: string; path: string; title: string; publicCopy: boolean } | null>(null);
  const trustOpening = useRef(false);
  const openTrustDocument = async (kind: "licence" | "insurance") => {
    if (!data?.card?.id || trustOpening.current) return;
    trustOpening.current = true;
    try {
      // The pro can always read their own private document. Visitors still get only a stamped
      // copy the pro explicitly shared, and this branch can never run for somebody else's card.
      // Use the owner's own access even on an unpublished preview, where public signing is refused.
      if (user?.id && user.id === (data as any)?.profile?.id) {
        const { data: item, error } = await (supabase as any).from("trust_items")
          .select("document_path,approved_document_path").eq("user_id", user.id).eq("kind", kind).maybeSingle();
        const path = item?.approved_document_path || item?.document_path;
        if (error || !path) throw new Error("The document could not be opened.");
        setTrustDocument({ url: await ownDocumentUrl(path), path, title: `${kind === "licence" ? "Licence" : "Insurance"} document`, publicCopy: false });
        return;
      }
      const result = await trustApi({ action: "public_document", cardId: data.card.id, kind });
      setTrustDocument({ url: result.url, path: result.pdf ? "approved.pdf" : "approved.png", title: `Approved ${kind} document`, publicCopy: true });
    } catch (e: any) { toast.error(e?.message || "This document could not be opened."); }
    finally { trustOpening.current = false; }
  };
  const [qrOpen, setQrOpen] = useState(false);
  const hoursLine = useTemplateHours(handle, (!!v2?.needs?.hours || !!skin) && !!data?.hasAvailability, (data as any)?.availability);

  // ── Load Google Fonts ──
  const fontsUrl = useMemo(() => {
    const tokens = (data?.stylePack?.theme_tokens as Record<string, any>) ?? {};
    const themeJson = cardThemeJson;
    const mergedTokens = themeJson.fonts
      ? { ...tokens, fontPrimary: themeJson.fonts.primary ?? tokens.fontPrimary, fontSecondary: themeJson.fonts.secondary ?? tokens.fontSecondary }
      : tokens;
    const extra = templateForLayout(themeJson.tokens?.header?.layout)?.extraFont;
    return getGoogleFontsUrl(mergedTokens, { ...(themeJson.fonts ?? {}), extraFont: extra });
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
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: cardInkOf(theme).secondary }} />
      </div>
    );
  }

  if (isError || !profile) {
    return <CardNotFound handle={handle} extraCard={!!cardSlug} />;
  }

  const { card, services, recentViewCount } = data!;
  const isOwner = user?.id === profile.id;
  // The logo in the middle of the QR code: the brand logo copy that reads on white (none when no copy would), or this card's own logo.
  const qrLogo = cardBrand ? logoReadsOn(cardBrand, LOGO_PLACE_BG.qr) : ((cardThemeJson as any)?.logo_url as string) || null;
  const isUnpublished = !card || card.status !== "published";

  // Non-owners cannot see unpublished cards
  if (isUnpublished && !isOwner) {
    return (
      <>
        {isDemo && <ExampleCardBanner />}
        <CardNotFound handle={handle} extraCard={!!cardSlug} unavailable />
      </>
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
    : defaultCtaConfig(profile.primary_cta);
  const enabledCtas = ctaConfig.filter(c => c.enabled && (c.id !== "book" || canBook));
  const primaryCtaItem = enabledCtas.find(c => c.isPrimary) || enabledCtas[0];
  const secondaryCtaItems = enabledCtas.filter(c => c !== primaryCtaItem);
  const primaryCta = primaryCtaItem?.id ?? "call";
  const ctaIconsOnly = themeJson.cta_icons_only === true;
  const socialIconsOnly = themeJson.social_icons_only !== false; // default true
  const socialBtnColor = (themeJson.social_btn_color as string) || "";
  const socialBtnStyle = ((themeJson.social_btn_style as string) || "auto") as "auto" | "filled" | "outline";

  // The one place a tap on a card button is counted; the bottom bar passes its name instead of counting again.
  const handleCtaClick = (cta: string, source?: string) => {
    supabase.from("analytics_events").insert({
      user_id: profile.id,
      handle: handle!,
      event_type: "button_click" as const,
      meta_json: source ? { cta, source } : { cta },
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
    } else if (cta === "share") {
      const shareUrl = `${window.location.origin}/${handle}${cardSlug ? `/${cardSlug}` : ""}`;
      if (typeof navigator.share === "function") navigator.share({ title: profile.name || "guzzl.pro", url: shareUrl }).catch(() => {});
      else navigator.clipboard?.writeText(shareUrl).then(() => toast.success("Link copied"), () => toast.info(shareUrl));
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
        remindMe: formData.remind === true,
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
  const ink = cardInkOf(theme);
  /** The font the pro picked for buttons (Text settings), on every button the card draws itself. */
  const buttonFace = `'${fonts.buttonFont || fonts.secondary}', sans-serif`;
  /** Ink for a small tinted chip: the wanted colour, moved until it reads on the tint over every card surface. */
  const chipInk = (tint: string, want: string) => inkOn(ink.surfaces.map((s) => over(tint, s)), { prefer: want });
  const gradientBg = (themeJson as any)?.gradientBg as { enabled: boolean; color2: string; direction: string } | undefined;
  const bgPattern = (themeJson as any)?.bgPattern as { type: string; opacity: number } | undefined;

  const cardBackground = gradientBg?.enabled
    ? `linear-gradient(${gradientBg.direction}, ${palette.background}, ${gradientBg.color2})`
    : palette.background;

  // Edge to edge unless the pro picked Framed; the page around the card comes from the same rule the editor preview uses.
  const pageLook = cardPageLook(theme, themeJson, { coverUrl });
  const framed = pageLook.frame === "framed";

  const cardContainerStyle: React.CSSProperties = {
    borderRadius: radii.card,
    boxShadow: shadows.card,
    background: cardBackground,
    ...(v2PageBackground(theme) ?? {}),
    ...(inkVars(ink) as React.CSSProperties),
    fontFamily: `'${fonts.secondary}', sans-serif`,
    overflow: "hidden",
    maxWidth: 440,
    width: "100%",
    position: "relative",
    // Full screen: no corners or shadow, and the page draws a gradient or grid once across the whole width.
    ...pageLook.card,
    ...(framed ? {} : { maxWidth: undefined }),
    // A Premium skin paints the whole card itself; "clip" keeps its action dock stuck to the bottom of the screen.
    ...(skin ? { background: skin.bg, backgroundImage: "none", overflow: "clip", paddingBottom: 0 } : {}),
  };


  const sectionTitleStyle: React.CSSProperties = {
    fontFamily: `'${fonts.sectionHeadingFont || fonts.primary}', sans-serif`,
    fontWeight: fonts.sectionHeadingFontWeight ?? 600,
    fontSize: fonts.sectionHeadingFontSize ?? 12,
    letterSpacing: "0.08em",
    textTransform: (fonts.sectionHeadingTransform && fonts.sectionHeadingTransform !== "none" ? fonts.sectionHeadingTransform : "uppercase") as any,
    color: ink.secondary,
    marginBottom: 8,
  };

  // A card that chose a template, or whose sections the pro has moved, shows them in the order set in the editor.
  const slotOrder = themeJson.template_id || themeJson.sections_ordered === true ? sections.map((s) => s.id) : null;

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
  // The same preview rules the build uses for this card's link-preview page (src/lib/cardShareMeta.ts).
  const shareMeta = cardShareMeta({
    handle, slug: cardSlug, name: profile.name, company: (card as any)?.company || profile.company,
    job_title: displayJobTitle, city: profile.city,
    tagline: String(sectionContent("hero")?.tagline || themeJson.tagline || ""),
    photo_url: profile.avatar_url, cover_url: coverUrl,
  });
  const cardMetadata = shareMeta ? (
    <Helmet>
      <title>{shareMeta.title}</title>
      <meta name="description" content={shareMeta.description} />
      <link rel="canonical" href={shareMeta.url} />
      <meta property="og:type" content="profile" />
      <meta property="og:url" content={shareMeta.url} />
      <meta property="og:title" content={shareMeta.shareTitle} />
      <meta property="og:description" content={shareMeta.description} />
      <meta property="og:image" content={shareMeta.image} />
      <meta property="og:image:alt" content={shareMeta.imageAlt} />
      <meta name="twitter:title" content={shareMeta.shareTitle} />
      <meta name="twitter:description" content={shareMeta.description} />
      <meta name="twitter:image" content={shareMeta.image} />
      {isDemo && <meta name="robots" content="noindex" />}
    </Helmet>
  ) : null;

  // The names a customer can pick from in a photo quote: bookable services first, then the ones listed on the card.
  const photoQuoteServices = Array.from(new Set([
    ...(services ?? []).map((sv: any) => String(sv.name ?? "")),
    ...(((sectionContent("services")?.items as any[]) ?? []).map((it) => String(it?.name ?? ""))),
  ].map((n) => n.trim()).filter(Boolean)));
  const photoQuoteFor = (t: typeof theme, hideHeading: boolean) => photoQuoteOn && card ? (
    <PhotoQuote theme={t} cardId={(card as any).id} business={(card as any)?.company || profile.company || profile.name || "This business"}
      themeJson={card.theme_json} services={photoQuoteServices} handle={handle} isDemo={isDemo} hideHeading={hideHeading} />
  ) : null;

  // AI receptionist: shown only when the pro switched it on and the server says the plan includes it.
  const receptionistEl = (
    <CardReceptionist
      cardId={(card as any)?.id}
      ownerId={profile.id}
      handle={handle}
      name={profile.name}
      business={(card as any)?.company || profile.company}
      themeJson={card?.theme_json}
      accent={palette.primary}
      published={!isUnpublished}
      isDemo={isDemo}
      isOwner={isOwner}
      serviceNames={(services ?? []).map((sv: any) => sv.name)}
      onBook={(serviceId) => navigate(serviceId ? `/book/${handle}?service=${serviceId}` : `/book/${handle}`)}
      onCall={() => handleCtaClick("call", "ai_assistant")}
      onText={() => handleCtaClick("text", "ai_assistant")}
    />
  );

  if (isModernLayout) {
    return (
      <ExampleCardContext.Provider value={isDemo}><BrandLogoProvider brand={cardBrand}>
        {isDemo && <ExampleCardBanner />}
        {offlineCopy && <OfflineCardNote />}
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
          photoQuote={photoQuoteFor(theme, false)}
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
        {receptionistEl}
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
      </BrandLogoProvider></ExampleCardContext.Provider>
    );
  }

  return (
    <ExampleCardContext.Provider value={isDemo}><BrandLogoProvider brand={cardBrand}>
    {isDemo && <ExampleCardBanner />}
    {offlineCopy && <OfflineCardNote />}
    <div
      data-card-page
      data-frame-mode={pageLook.frame}
      className={`relative min-h-screen flex items-start justify-center ${framed ? "p-4 py-8 card-page-framed" : "card-page-full"}`}
      style={pageLook.page}
    >
      {pageLook.cover && (
        <div aria-hidden className="card-page-cover"><div style={{ backgroundImage: `url("${pageLook.cover}")` }} /></div>
      )}
      {cardMetadata}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        style={cardContainerStyle}
        className="card-inks card-shell"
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
              ...(({ background, color }) => ({ background, color }))(fillOn([palette.primary, palette.accent || palette.primary], { angle: "90deg" })),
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
                  picks={picks}
                  onBook={() => navigate(`/book/${handle}`)}
                  hours={hoursLine}
                  text={templateTextOf(themeJson, v2.id)}
                  settings={templateSettingsFor(themeJson, v2.id)}
                  logoUrl={(themeJson.logo_url as string) || null}
                  logo={logoSettingsOf(themeJson)}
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
                  logo={logoSettingsOf(themeJson)}
                  uppercaseName={theme.fonts.nameTransform === "uppercase"}
                  nameItalic={theme.fonts.nameItalic === true}
                  nameFontSize={theme.fonts.nameFontSize ?? null}
                  nameFontWeight={theme.fonts.nameFontWeight ?? 700}
                  nameLetterSpacing={theme.fonts.nameLetterSpacing ?? 0}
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
                        color: ctaItem.isPrimary ? ink.primary : "#FFFFFF",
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
                      color: ink.primary,
                      border: "none",
                      fontWeight: 600,
                      fontSize: 14,
                      fontFamily: buttonFace,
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
                            fontFamily: buttonFace,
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
                    uppercaseName={theme.fonts.nameTransform === "uppercase"}
                    nameLetterSpacing={theme.fonts.nameLetterSpacing ?? 0}
                    nameFontWeight={theme.fonts.nameFontWeight ?? 700}
                    firstNameFontWeight={typeof themeJson.first_name_font_weight === "number" ? themeJson.first_name_font_weight : null}
                    nameItalic={theme.fonts.nameItalic === true}
                    nameFontSize={theme.fonts.nameFontSize ?? null}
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
                  <div style={{ display: "flex", alignItems: "center", gap: 4, color: ink.muted, fontSize: 12, marginTop: 8, padding: "0 4px" }}>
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
                              color: ctaItem.isPrimary ? ink.onPrimary : ink.primary,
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
                              color: ctaItem.isPrimary ? ink.onPrimary : ink.primary,
                              border: "none", fontWeight: fonts.buttonFontWeight ?? 700, fontSize: 12,
                              fontFamily: buttonFace, cursor: "pointer",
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

        {skin ? (() => {
          const embedTheme = skinEmbedTheme(theme, skin);
          const track = (meta: Record<string, any>) => { supabase.from("analytics_events").insert({ user_id: profile.id, handle: handle!, event_type: "button_click" as const, meta_json: meta }).then(); };
          const reveal = (e: React.MouseEvent) => { if (!contactRevealed) { e.preventDefault(); setContactRevealed(true); track({ action: "reveal_contact" }); } };
          const projectItems = enabledSections.has("projects") ? (sectionContent("projects")?.items as { title: string; beforeImage: string; afterImage: string; description?: string }[] | undefined) : undefined;
          const videoUrl = enabledSections.has("video_intro") ? (sectionContent("video_intro")?.videoUrl as string | undefined) : undefined;
          const embedUrl = (url: string) => {
            const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?/]+)/);
            if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0`;
            const vimeo = url.match(/vimeo\.com\/(\d+)/);
            if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
            const loom = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
            return loom ? `https://www.loom.com/embed/${loom[1]}` : url;
          };
          const toolLink: React.CSSProperties = { background: "none", border: 0, padding: 0, color: "inherit", font: "inherit", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44 };
          return (
            <div style={{ position: "relative", zIndex: 2 }}>
              <CardSkin
                theme={theme}
                logoUrl={(themeJson.logo_url as string) || null}
                name={profile.name || "Your Name"}
                company={themeJson.show_company !== false ? ((card as any)?.company || profile.company) : null}
                city={profile.city}
                verified={isVerifiedLevel((profile as any).verification_level)}
                sections={sections.map((s) => (s.id === "booking" && !canBook ? { ...s, enabled: false } : s))}
                actions={enabledCtas}
                onAction={handleCtaClick}
                fallbackServices={services.map((s) => ({ name: s.name, description: formatServiceDuration(s.duration_min), price: s.price as any }))}
                reviews={publicReviews as any}
                photoQuote={photoQuoteFor(embedTheme, true)}
                photoQuoteHeading={photoQuoteSettingsOf(card?.theme_json).heading}
                trust={cardTrust.available ? cardTrust.tiles : null}
                trustDocumentOwner={isOwner}
                onTrustSettings={() => navigate(TRUST_SETTINGS_PATH)}
                onTrustDocument={openTrustDocument}
                hours={hoursLine}
                picks={picks}
                canBook={canBook}
                onBook={(pick) => navigate(pick ? `/book/${handle}?date=${pick.iso}&time=${encodeURIComponent(pick.time)}` : `/book/${handle}`)}
                contact={{
                  values: formData, onChange: (patch) => setFormData((f) => ({ ...f, ...patch })), onSubmit: handleFormSubmit,
                  sent: formSent, submitting, honeypot, onHoneypot: setHoneypot,
                }}
                projectLinks={dbProjects.map((proj) => ({ id: proj.id, title: proj.title, image: proj.after_image_url || proj.before_image_url, location: proj.location }))}
                slots={{
                  video_intro: videoUrl ? (
                    <div style={{ aspectRatio: "16/9", overflow: "hidden" }}>
                      <iframe src={embedUrl(videoUrl)} title="Video" style={{ width: "100%", height: "100%", border: "none" }} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
                    </div>
                  ) : undefined,
                  projects: projectItems?.length ? <ProjectShowcase projects={projectItems} theme={embedTheme} baseIndex={15} /> : undefined,
                  quote_calculator: enabledSections.has("quote_calculator") && getSavedCalcPreset(sectionContent("quote_calculator"))
                    ? <QuoteCalculator theme={embedTheme} profileId={profile.id} handle={handle!} profession={professionName} customPreset={getSavedCalcPreset(sectionContent("quote_calculator"))!} />
                    : undefined,
                  quote_request: enabledSections.has("quote_request")
                    ? <QuoteRequestForm theme={embedTheme} profileId={profile.id} handle={handle!} sectionContent={sectionContent("quote_request")}
                        prefill={coveredCode ? { location: coveredCode, description: `Do you cover my area? My postal code or ZIP is ${coveredCode}.` } : undefined} />
                    : undefined,
                  review_form: showReviewForm ? <div className="sk-plate"><ReviewForm userId={profile.id} onSuccess={() => setShowReviewForm(false)} /></div> : undefined,
                  scan: themeJson.scan_to_save !== false
                    ? <ScanToSaveWidget ink={cardInkOf(embedTheme)} ownerId={profile.id} handle={handle!} palette={embedTheme.palette} fonts={fonts} radii={radii} />
                    : undefined,
                }}
                tools={<>
                  {profile.phone && (
                    <a href={contactRevealed ? `tel:${profile.phone}` : "#"} onClick={reveal} style={toolLink}>
                      <Phone className="h-3.5 w-3.5" aria-hidden />{contactRevealed ? profile.phone : `${maskPhone(profile.phone)} · Tap to reveal`}
                    </a>
                  )}
                  {profile.email && (
                    <a href={contactRevealed ? `mailto:${profile.email}` : "#"} onClick={reveal} style={toolLink}>
                      <Mail className="h-3.5 w-3.5" aria-hidden />{contactRevealed ? profile.email : `${obfuscateEmail(profile.email)} · Tap to reveal`}
                    </a>
                  )}
                  {publicReviews.length > 0 && !showReviewForm && <button type="button" style={toolLink} onClick={() => { setShowReviewForm(true); document.querySelector('[data-skin-section="reviews"]')?.scrollIntoView?.({ behavior: "smooth" }); }}>Leave a review</button>}
                  <button type="button" style={toolLink} onClick={() => setQrOpen(true)}>QR code</button>
                  {!isDemo && !isUnpublished && <SaveCardToHomeScreen name={profile.name || "This pro"} style={toolLink} />}
                </>}
                poweredHref={`/?ref=card&from=${handle}`}
                onPowered={() => track({ cta: "powered_by_footer", referrer_handle: handle })}
                footerLinks={
                  <div className="sk-tools" style={{ marginTop: 0 }}>
                    <a href={`/auth?ref=card&from=${handle}`} onClick={() => track({ cta: "create_your_own", referrer_handle: handle })}>Create your own smart business card</a>
                    {!isDemo && (
                      <span data-testid="need-another-pro">
                        Need another pro?&nbsp;<a href="/discover" onClick={() => track({ cta: "find_more_pros", referrer_handle: handle })}>Find one on guzzl.pro</a>
                      </span>
                    )}
                  </div>
                }
              />
              <QRShareDialog url={cardUrl} name={profile.name || "Contact"} logoUrl={qrLogo} open={qrOpen} onOpenChange={setQrOpen} hideTrigger />
              <TrustDocumentViewer document={trustDocument} onClose={() => setTrustDocument(null)} publicCopy={trustDocument?.publicCopy ?? true} />
            </div>
          );
        })() : (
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
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${walletPassesReady() ? 3 : 2}, 1fr)`, gap: 10 }}>
            <QRShareDialog url={cardUrl} name={profile.name || "Contact"} logoUrl={qrLogo} />
            <NFCShareDialog url={cardUrl} name={profile.name || "Contact"} />
            <WalletPassDialog handle={handle!} name={profile.name || "Contact"} />
          </div>

          {/* ── Headline: the tagline and subtitle typed in the editor, drawn as the editor preview draws them ── */}
          {!v2 && enabledSections.has("hero") && sectionContent("hero")?.tagline && (
            <CardSectionWrapper theme={theme} index={0} metallicEffect={metallicEffect}>
              <div style={{ textAlign: "center" }} data-card-headline>
                <p style={{ fontSize: 14, fontWeight: 600, color: ink.primary, margin: 0, fontFamily: `'${fonts.primary}', sans-serif` }}>{sectionContent("hero").tagline}</p>
                {sectionContent("hero").subtitle && <p style={{ fontSize: 12, color: ink.muted, margin: "4px 0 0" }}>{sectionContent("hero").subtitle}</p>}
              </div>
            </CardSectionWrapper>
          )}

          {/* ── About ── */}
          <CardSlot id="about">
          {enabledSections.has("about") && (
            <CardSectionWrapper theme={theme} index={0} metallicEffect={metallicEffect}>
              <SectionTitle id="about" label="About" />
              <p style={{ fontSize: 14, lineHeight: 1.7, color: ink.secondary, margin: 0 }}>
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
                    <p style={{ fontSize: 12, color: ink.secondary, margin: "8px 0 0", lineHeight: 1.5, textAlign: "center" }}>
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
                            <span style={{ fontSize: 14, fontWeight: 500, color: ink.primary }}>{s.name}</span>
                            {s.description && (
                              <p style={{ fontSize: 12, color: ink.muted, margin: "4px 0 0" }}>{s.description}</p>
                            )}
                          </div>
                          {formatServicePrice(s.price) && (
                            <span style={{ fontSize: 13, color: ink.secondary, fontWeight: 500 }}>{formatServicePrice(s.price)}</span>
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
                          <span style={{ fontSize: 14, fontWeight: 500, color: ink.primary }}>{s.name}</span>
                          <span style={{ fontSize: 12, color: ink.muted }}>{formatServiceDuration(s.duration_min)}</span>
                          {formatServicePrice(s.price) && (
                            <span style={{ fontSize: 13, color: ink.secondary }}>{formatServicePrice(s.price)}</span>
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
                      <p style={{ fontSize: 12, fontWeight: 600, color: ink.primary, margin: 0, fontFamily: `'${fonts.primary}', sans-serif` }}>
                        {proj.title}
                      </p>
                      {proj.location && (
                        <p style={{ fontSize: 10, color: ink.secondary, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 3 }}>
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
                          <p style={{ fontSize: 14, fontStyle: "italic", color: ink.secondary, margin: 0, lineHeight: 1.6 }}>
                            "{t.text}"
                          </p>
                          <p style={{ fontSize: 12, color: ink.muted, margin: 0, marginTop: 8 }}>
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
            // Stars, the average and the count come only from reviews customers left; a pro's own entries are testimonials.
            const kinds = reviewSummary(publicReviews);
            const rated = kinds.customer;
            const avgRating = kinds.average;
            const distribution = [5, 4, 3, 2, 1].map(n => ({
              stars: n,
              count: rated.filter(r => r.rating === n).length,
              pct: Math.round((rated.filter(r => r.rating === n).length / rated.length) * 100),
            }));
            const isTopRated = avgRating >= 4.5 && rated.length >= 5;
            const isFavorite = rated.length > 0 && rated.filter(r => r.rating === 5).length >= rated.length * 0.7;

            return (
              <div>
                <SectionTitle id="reviews" label={kinds.heading} />

                {/* Trust badges */}
                {(isTopRated || isFavorite || rated.length >= 10) && (
                  <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
                    {isTopRated && (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: "#f59e0b20", color: chipInk("#f59e0b20", "#d97706") }}>
                        ⭐ Top Rated
                      </span>
                    )}
                    {rated.length >= 10 && (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: `${palette.primary}15`, color: chipInk(`${palette.primary}15`, palette.primary) }}>
                        ✓ Verified Reviews
                      </span>
                    )}
                    {isFavorite && (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, background: "#2563eb20", color: chipInk("#2563eb20", "#2563eb") }}>
                        ❤ Customer Favorite
                      </span>
                    )}
                  </div>
                )}

                {/* Aggregated rating summary */}
                {rated.length > 0 && <CardSectionWrapper theme={theme} index={6} metallicEffect={metallicEffect}>
                  <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                    <div style={{ textAlign: "center", minWidth: 80 }}>
                      <p style={{ fontSize: 36, fontWeight: 700, color: ink.primary, margin: 0, lineHeight: 1 }}>
                        {avgRating.toFixed(1)}
                      </p>
                      <div style={{ display: "flex", justifyContent: "center", gap: 2, margin: "6px 0 4px" }}>
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star
                            key={s}
                            className="h-3.5 w-3.5"
                            style={{
                              fill: s <= Math.round(avgRating) ? "#f59e0b" : `${palette.secondary}30`,
                              color: s <= Math.round(avgRating) ? "#f59e0b" : ink.muted,
                            }}
                          />
                        ))}
                      </div>
                      <p style={{ fontSize: 11, color: ink.muted, margin: 0 }}>
                        {rated.length} review{rated.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                      {distribution.map(d => (
                        <div key={d.stars} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 11, color: ink.secondary, width: 12, textAlign: "right" }}>{d.stars}</span>
                          <Star className="h-2.5 w-2.5" style={{ fill: "#f59e0b", color: "#f59e0b" }} />
                          <div style={{ flex: 1, height: 6, borderRadius: 3, background: `${palette.secondary}15` }}>
                            <div style={{ width: `${d.pct}%`, height: "100%", borderRadius: 3, background: "#f59e0b", transition: "width 0.3s" }} />
                          </div>
                          <span style={{ fontSize: 10, color: ink.muted, width: 20 }}>{d.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardSectionWrapper>}

                {/* Individual reviews */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                  {kinds.ordered.slice(0, 6).map((review, i) => (
                    <CardSectionWrapper key={review.id} theme={theme} index={i + 7} metallicEffect={metallicEffect}>
                      {!isCustomerReview(review) ? (
                        <p data-review-kind="testimonial" style={{ fontSize: 11, fontWeight: 600, color: ink.muted, margin: "0 0 6px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                          {TESTIMONIAL_LABEL}
                        </p>
                      ) : (
                      <div data-review-kind="customer" style={{ display: "flex", gap: 2, marginBottom: 6 }}>
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star
                            key={s}
                            className="h-3 w-3"
                            style={{
                              fill: s <= review.rating ? "#f59e0b" : `${palette.secondary}30`,
                              color: s <= review.rating ? "#f59e0b" : ink.muted,
                            }}
                          />
                        ))}
                      </div>
                      )}
                      {review.review_text && (
                        <p style={{ fontSize: 13, color: ink.secondary, margin: 0, lineHeight: 1.6, fontStyle: "italic" }}>
                          "{review.review_text}"
                        </p>
                      )}
                      <p style={{ fontSize: 12, color: ink.muted, margin: "6px 0 0", fontWeight: 500 }}>
                        — {review.reviewer_name}
                      </p>
                      {review.owner_response && (
                        <div style={{ marginTop: 10, paddingLeft: 10, borderLeft: `2px solid ${palette.primary}40` }}>
                          <p style={{ fontSize: 11, fontWeight: 600, color: ink.primary, margin: 0 }}>Response from business</p>
                          <p style={{ fontSize: 12, color: ink.secondary, margin: "3px 0 0", lineHeight: 1.5 }}>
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
                      color: ink.primary,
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
                <GalleryLightbox images={images} radii={radii.button} palette={palette} ink={ink} />
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Social Links ── */}
          <CardSlot id="social">
          {enabledSections.has("social") && (() => {
            const links = (sectionContent("social")?.links as { platform: string; url: string }[] | undefined) ?? [];
            // Empty Social is an editor hint only; never draw dead icons on a public card.
            if (!links.some((link) => link.url)) return null;
            return (
              <div>
                <SectionTitle id="social" label="Connect" />
                <CardSocialLinks
                  theme={theme}
                  links={links}
                  iconsOnly={socialIconsOnly}
                  buttonColor={socialBtnColor}
                  buttonStyle={socialBtnStyle}
                />
              </div>
            );
          })()}
          </CardSlot>

          {/* ── Contact / Lead Capture ── */}
          {/* Photo quote sits just before the ways to get in touch. */}
          {photoQuoteOn && <div id="photo-quote-section" data-card-section="photo_quote">{photoQuoteFor(theme, false)}</div>}

          <CardSlot id="contact">
          {enabledSections.has("contact") && (
            <div id="contact-form-section">
              <SectionTitle id="contact" label={sectionContent("contact")?.heading || "Get in Touch"} />
              {sectionContent("contact")?.description && (
                <p style={{ fontSize: 13, color: ink.secondary, margin: "0 0 12px", lineHeight: 1.5 }}>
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
                  <p style={{ fontSize: 15, fontWeight: 600, color: ink.primary, margin: 0 }}>
                    Message sent!
                  </p>
                  <p style={{ fontSize: 13, color: ink.secondary, margin: "4px 0 0" }}>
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
                        color: ink.primary,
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
                        color: ink.primary,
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
                        color: ink.primary,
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
                        color: ink.primary,
                      }}
                    />
                    <ReminderConsent business={(card as any)?.company || profile.company || profile.name || ""} checked={formData.remind === true}
                      onChange={(remind) => setFormData((f) => ({ ...f, remind }))} style={{ color: ink.secondary }} />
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
                  ink={ink}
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
                  color: ink.secondary,
                  textDecoration: "none",
                  cursor: "pointer",
                }}
              >
                <Phone className="h-3.5 w-3.5" style={{ color: ink.primary }} />
                {contactRevealed ? profile.phone : maskPhone(profile.phone)}
                {!contactRevealed && (
                  <span style={{ fontSize: 11, color: ink.primary, fontWeight: 500 }}>Tap to reveal</span>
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
                  color: ink.secondary,
                  textDecoration: "none",
                  cursor: "pointer",
                }}
              >
                <Mail className="h-3.5 w-3.5" style={{ color: ink.primary }} />
                {contactRevealed ? profile.email : obfuscateEmail(profile.email)}
                {!contactRevealed && (
                  <span style={{ fontSize: 11, color: ink.primary, fontWeight: 500 }}>Tap to reveal</span>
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
              color: ink.primary,
              fontSize: 14,
              fontWeight: 500,
              fontFamily: buttonFace,
              minHeight: 44,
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
          <p style={{ fontSize: 11, color: ink.muted, textAlign: "center", marginTop: -2 }}>
            Downloads .vcf to your phone
          </p>
          {!isDemo && !isUnpublished && (
            <SaveCardToHomeScreen
              name={profile.name || "This pro"}
              style={{
                width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
                padding: "10px 20px", borderRadius: theme.button.shape === "pill" ? "9999px" : radii.button,
                border: `1.5px solid ${palette.primary}30`, background: `${palette.primary}08`, color: ink.primary,
                fontSize: 14, fontWeight: 500, fontFamily: buttonFace, minHeight: 44, cursor: "pointer",
              }}
            />
          )}

          {/* Always shown: every plan, every template. */}
            <div style={{ textAlign: "center", paddingTop: 4, borderTop: `1px solid ${palette.secondary}15`, marginTop: 8 }}>
              <PoweredByFooter
                backgrounds={[palette.background, gradientBg?.enabled ? gradientBg.color2 : null]}
                href={`/?ref=card&from=${handle}`}
                onClick={() => {
                  supabase.from("analytics_events").insert({
                    user_id: profile.id,
                    handle: handle!,
                    event_type: "button_click" as const,
                    meta_json: { cta: "powered_by_footer", referrer_handle: handle },
                  }).then();
                }}
              />
              <p style={{ fontSize: 10, color: ink.muted, margin: "4px 0 0" }}>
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
                  style={{ color: ink.primary, textDecoration: "none", fontWeight: 500 }}
                >
                  Create your own smart business card →
                </a>
              </p>
              {!isDemo && <p data-testid="need-another-pro" style={{ fontSize: 11, color: ink.muted, margin: "6px 0 0" }}>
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
                  style={{ color: ink.primary, textDecoration: "none", fontWeight: 500, display: "inline-block", padding: "12px 0" }}
                >
                  Find one on guzzl.pro
                </a>
              </p>}
            </div>
          </CardSlots>
        </div>
        )}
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

      {receptionistEl}
      {/* Sticky Action Bar for conversions. A Premium skin has its own dock. */}
      {!skin && (<StickyActionBar
        profileId={profile.id}
        handle={handle!}
        phone={profile.phone}
        email={profile.email}
        professionName={professionName}
        palette={palette}
        enabledCtaIds={enabledCtas.map(c => c.id)}
        onCtaClick={handleCtaClick}
        isOwner={isOwner}
      />)}
    </div>
    </BrandLogoProvider></ExampleCardContext.Provider>
  );
}

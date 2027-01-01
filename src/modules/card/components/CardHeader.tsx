import { cardInkOf, inkOn } from "@/lib/cardInk";
import { LogoImg } from "./BrandLogoContext";
import { cardTextOf, scaleTextTree } from "@/lib/cardText";
import React, { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { ShieldCheck, BadgeCheck } from "lucide-react";
import { type ResolvedCardTheme, getAvatarRadius } from "@/lib/cardTokens";
import type { HeroBackground } from "@/lib/heroBackgrounds";
import type { MetallicEffect } from "@/modules/card/components/CardThemeEditor";
import { METALLIC_GRADIENTS } from "@/modules/card/components/CardThemeEditor";

interface CardHeaderProps {
  theme: ResolvedCardTheme;
  name: string;
  boldLastName?: boolean;
  uppercaseName?: boolean;
  nameLetterSpacing?: number;
  nameFontWeight?: number;
  firstNameFontWeight?: number | null;
  nameItalic?: boolean;
  nameFontSize?: number | null;
  nameLineHeight?: number | null;
  nameTextStroke?: boolean;
  nameTextStrokeWidth?: number;
  subtitleFontSize?: number | null;
  subtitleItalic?: boolean;
  subtitleSpacing?: number | null;
  showCompany?: boolean;
  companyColor?: string | null;
  profession?: string;
  company?: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  avatarBgColor?: string;
  avatarRotation?: number;
  avatarBorderWidth?: number;
  avatarSize?: number;
  avatarBannerText?: string;
  avatarBannerColor?: string;
  avatarBannerBg?: string;
  avatarBannerPosition?: "top" | "bottom";
  avatarBannerAnimation?: "none" | "pulse" | "bounce" | "shimmer";
  coverOffsetY?: number;
  coverFlipX?: boolean;
  coverHeight?: number;
  logoUrl?: string | null;
  logoFrostedBg?: boolean;
  logoGlow?: boolean;
  logoPosition?: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "beside-name" | "beside-name-right";
  logoSize?: "small" | "medium" | "large" | "xl" | "xxl";
  logoOpacity?: number;
  logoPadding?: number;
  logoNameGap?: number;
  logoVerticalAlign?: "top" | "center" | "bottom";
  logoCustomPosition?: { x: number; y: number } | null;
  metallicEffect?: MetallicEffect;
  /** Dynamic hero background (profession-based or user-selected) */
  heroBackground?: HeroBackground | null;
  /** Optional CTA buttons rendered inside the hero (for immersive "hero" layout) */
  ctaChildren?: React.ReactNode;
  /** Enable glass container behind identity content in hero layout */
  glassHero?: boolean;
  /** Verification level for badge overlay on cover */
  verificationLevel?: "basic" | "verified" | "pro_verified" | null;
  /** Whether user is available for work */
  isAvailable?: boolean;
  /** Where the pro nudged their photo, in pixels from its normal spot. */
  avatarOffset?: { x: number; y: number } | null;
  /** Editor only: makes the photo draggable and focusable while repositioning. */
  avatarHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  /** Editor only: makes the logo on the cover draggable and focusable while repositioning. */
  logoHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  /** Thumbnails: draw the header still, with no floating photo, entrance or scroll effect. */
  still?: boolean;
}

/** How far a photo may be nudged from its normal spot, so it can never leave the card. */
export const AVATAR_OFFSET_LIMIT = { x: 120, y: 60 };
export function clampAvatarOffset(pos: { x: number; y: number } | null | undefined) {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return null;
  const x = Math.round(Math.max(-AVATAR_OFFSET_LIMIT.x, Math.min(AVATAR_OFFSET_LIMIT.x, pos.x)));
  const y = Math.round(Math.max(-AVATAR_OFFSET_LIMIT.y, Math.min(AVATAR_OFFSET_LIMIT.y, pos.y)));
  return x === 0 && y === 0 ? null : { x, y };
}

/**
 * The cover photo with its scroll parallax. It follows the cover box it sits in, so it
 * only starts watching once that box is on the page: a card with no cover, logo or
 * backdrop has no box at all, and watching a box that was never drawn crashed the editor.
 */
function ParallaxCoverImage({ target, src, offsetY, flipX, extraStyle }: {
  target: React.RefObject<HTMLDivElement>; src: string; offsetY: number; flipX: boolean; extraStyle?: React.CSSProperties;
}) {
  const { scrollYProgress } = useScroll({ target, offset: ["start start", "end start"] });
  // Parallax: image moves slower than scroll (0 → 40px shift), with a subtle scale for depth
  const y = useTransform(scrollYProgress, [0, 1], [0, 40]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.08, 1]);
  return (
    <motion.img
      src={src}
      alt=""
      loading="lazy"
      style={{
        width: "100%",
        height: "120%",
        objectFit: "cover",
        objectPosition: `center ${offsetY}%`,
        y,
        scale,
        scaleX: flipX ? -1 : 1,
        position: "absolute",
        top: 0,
        left: 0,
        ...extraStyle,
      }}
    />
  );
}

function renderName(name: string, bold?: boolean, uppercase?: boolean, firstNameWeight?: number | null) {
  const display = uppercase ? name.toUpperCase() : name;
  if (!display) return display;
  const parts = display.trim().split(/\s+/);
  if (parts.length <= 1) {
    if (firstNameWeight != null) return <span style={{ fontWeight: firstNameWeight }}>{display}</span>;
    if (bold) return <span style={{ fontWeight: 800 }}>{display}</span>;
    return display;
  }
  const last = parts.pop()!;
  const firstName = parts.join(" ");
  const firstStyle: React.CSSProperties | undefined = firstNameWeight != null ? { fontWeight: firstNameWeight } : undefined;
  const lastStyle: React.CSSProperties | undefined = bold ? { fontWeight: 800 } : undefined;
  return <>{firstStyle ? <span style={firstStyle}>{firstName}</span> : firstName} {lastStyle ? <span style={lastStyle}>{last}</span> : last}</>;
}

/**
 * Renders one of 4 header layouts based on theme tokens:
 * cover | split | classic | hero
 * Cover images include a parallax scroll effect.
 */
function CardHeaderRaw({ theme, name, boldLastName, uppercaseName, nameLetterSpacing = 0, nameFontWeight = 700, firstNameFontWeight, nameItalic = false, nameFontSize, nameLineHeight, nameTextStroke, nameTextStrokeWidth = 1, subtitleFontSize, subtitleItalic = false, subtitleSpacing, showCompany = true, companyColor, profession, company, avatarUrl, coverUrl, avatarBgColor = "transparent", avatarRotation = 0, avatarBorderWidth = 3, avatarSize = 80, avatarBannerText, avatarBannerColor = "#FFFFFF", avatarBannerBg, avatarBannerPosition = "bottom", avatarBannerAnimation = "none", coverOffsetY = 0, coverFlipX = false, coverHeight = 144, logoUrl, logoFrostedBg = true, logoGlow = false, logoPosition = "top-right", logoSize = "medium", logoOpacity = 100, logoPadding = 4, logoNameGap = 8, logoVerticalAlign = "center", logoCustomPosition, metallicEffect, heroBackground, ctaChildren, glassHero = false, verificationLevel, isAvailable, avatarOffset, avatarHandleProps, logoHandleProps, still = false }: CardHeaderProps) {
  const { header, palette, radii, fonts } = theme;
  const ink = cardInkOf(theme);
  const reduceMotion = useReducedMotion();
  showCompany = showCompany && company?.trim().toLowerCase() !== name.trim().toLowerCase();
  const avatarBorderRadius = getAvatarRadius(header.avatarShape);
  const coverRef = useRef<HTMLDivElement>(null);


  const hasMetallicName = metallicEffect?.type && metallicEffect.type !== "none" && metallicEffect.applyToName;
  const metallicGrad = hasMetallicName ? METALLIC_GRADIENTS[metallicEffect!.type as Exclude<import("@/modules/card/components/CardThemeEditor").MetallicType, "none">] : undefined;

  const titleStyle: React.CSSProperties = {
    fontFamily: `'${fonts.nameFont || fonts.primary}', sans-serif`,
    fontWeight: nameFontWeight ?? fonts.nameFontWeight ?? header.titleWeight,
    color: hasMetallicName ? "transparent" : ink.primary,
    margin: 0,
    lineHeight: nameLineHeight ?? 1.2,
    letterSpacing: nameLetterSpacing ? `${nameLetterSpacing}px` : fonts.nameLetterSpacing ? `${fonts.nameLetterSpacing}px` : undefined,
    fontStyle: nameItalic ? "italic" : undefined,
    textTransform: (fonts.nameTransform && fonts.nameTransform !== "none" ? fonts.nameTransform : undefined) as any,
    ...(nameTextStroke ? { WebkitTextStroke: `${nameTextStrokeWidth}px white`, paintOrder: 'stroke fill' as const } : {}),
    ...(hasMetallicName ? {
      background: metallicGrad,
      WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent",
      backgroundClip: "text",
    } : {}),
  };

  const subtitleStyle: React.CSSProperties = {
    fontFamily: `'${fonts.taglineFont || fonts.secondary}', sans-serif`,
    color: ink.secondary,
    fontSize: subtitleFontSize ?? fonts.taglineFontSize ?? 14,
    fontWeight: fonts.taglineFontWeight ?? undefined,
    fontStyle: subtitleItalic ? "italic" : undefined,
    letterSpacing: fonts.taglineLetterSpacing ? `${fonts.taglineLetterSpacing}px` : undefined,
    margin: 0,
    marginTop: 1,
  };

  const hasBgColor = avatarBgColor && avatarBgColor !== "transparent";
  const avatarContainerStyle: React.CSSProperties = {
    width: avatarSize,
    height: avatarSize,
    borderRadius: avatarBorderRadius,
    border: `${avatarBorderWidth}px solid #FFFFFF`,
    overflow: "hidden",
    backgroundColor: hasBgColor ? avatarBgColor : undefined,
    boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
  };
  const avatarImgFit = hasBgColor ? "contain" as const : "cover" as const;

  const floatAnimation = still ? undefined : {
    y: [0, -6, 0],
    transition: { duration: 3, repeat: Infinity, ease: "easeInOut" as const },
  };

  // Staggered entrance for hero elements
  // No entrance with reduced motion: the name and lines are simply there, at full opacity.
  const heroEntrance = (delay: number) => still || reduceMotion ? {} : ({
    initial: { opacity: 0, y: 16 } as const,
    animate: { opacity: 1, y: 0 } as const,
    transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] as const },
  });

  const bannerAnimationStyle: React.CSSProperties = (() => {
    switch (avatarBannerAnimation) {
      case "pulse":
        return { animation: "pulse 2s cubic-bezier(0.4,0,0.6,1) infinite" };
      case "bounce":
        return { animation: "bounce 1.5s infinite" };
      case "shimmer":
        return {
          backgroundSize: "200% 100%",
          animation: "shimmer 2s linear infinite",
        };
      default:
        return {};
    }
  })();

  const bannerEl = avatarBannerText ? (
    <>
      {avatarBannerAnimation === "shimmer" && (
        <style>{`@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`}</style>
      )}
      <div
        style={{
          position: "absolute",
          ...(avatarBannerPosition === "top"
            ? { top: 0, transform: "translateX(-50%) translateY(-40%)" }
            : { bottom: 0, transform: "translateX(-50%) translateY(40%)" }),
          left: "50%",
          background: avatarBannerAnimation === "shimmer"
            ? `linear-gradient(90deg, ${avatarBannerBg || palette.primary}, ${palette.accent || avatarBannerBg || palette.primary}AA, ${avatarBannerBg || palette.primary})`
            : (avatarBannerBg || palette.primary),
          color: avatarBannerColor,
          fontSize: Math.max(9, avatarSize * 0.12),
          fontWeight: 700,
          fontFamily: `'${fonts.primary}', sans-serif`,
          padding: "2px 10px",
          borderRadius: 999,
          whiteSpace: "nowrap",
          lineHeight: 1.4,
          boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
          zIndex: 2,
          letterSpacing: "0.02em",
          textTransform: "uppercase" as const,
          ...bannerAnimationStyle,
        }}
      >
        {avatarBannerText}
      </div>
    </>
  ) : null;

  const avatarInner = avatarUrl ? (
    <motion.div style={{ position: "relative" as const, width: avatarSize, height: avatarSize }} animate={floatAnimation}>
      <div style={avatarContainerStyle}>
        <img
          src={avatarUrl}
          alt={name}
          style={{
            width: "100%",
            height: "100%",
            objectFit: avatarImgFit,
            transform: avatarRotation ? `rotate(${avatarRotation}deg)` : undefined,
          }}
        />
      </div>
      {bannerEl}
    </motion.div>
  ) : (
    <motion.div
      animate={floatAnimation}
      style={{ position: "relative" as const, width: avatarSize, height: avatarSize }}
    >
      <div
        style={{
          width: avatarSize,
          height: avatarSize,
          borderRadius: avatarBorderRadius,
          background: `${palette.primary}18`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 28,
          fontWeight: 700,
          color: ink.primary,
          fontFamily: `'${fonts.primary}', sans-serif`,
        }}
      >
        {name?.charAt(0)?.toUpperCase() || "?"}
      </div>
      {bannerEl}
    </motion.div>
  );

  // The photo sits where the layout puts it, plus any nudge the pro saved.
  const nudge = clampAvatarOffset(avatarOffset);
  const placeAvatar = (inner: React.ReactNode) => (nudge || avatarHandleProps ? (
    <div
      data-card-avatar
      {...avatarHandleProps}
      style={{
        width: "fit-content",
        position: "relative",
        transform: nudge ? `translate(${nudge.x}px, ${nudge.y}px)` : undefined,
        ...(avatarHandleProps?.style ?? {}),
      }}
    >
      {inner}
    </div>
  ) : inner);
  const avatarEl = placeAvatar(avatarInner);

  // Logo size mapping
  const logoPx = logoSize === "small" ? 36 : logoSize === "xl" ? 80 : logoSize === "xxl" ? 100 : logoSize === "large" ? 64 : 48;

  // Logo position mapping
  const logoPosStyle: Record<string, React.CSSProperties> = {
    "top-left": { top: 4, left: 4 },
    "top-right": { top: 4, right: 4 },
    "bottom-left": { bottom: 4, left: 4 },
    "bottom-right": { bottom: 4, right: 4 },
  };

  // Vertical alignment for inline logo
  const vAlignMap = { top: "flex-start", center: "center", bottom: "flex-end" } as const;
  const inlineAlignItems = vAlignMap[logoVerticalAlign] || "center";

  // Shared logo element (absolute positioned on cover)
  const isInlineLogo = logoPosition === "beside-name" || logoPosition === "beside-name-right";
  const logoEl = logoUrl && !isInlineLogo ? (
    <motion.div
      data-card-logo
      {...(logoHandleProps as any)}
      animate={logoGlow ? {
        boxShadow: [
          `0 0 12px ${palette.primary}40, 0 0 24px ${palette.primary}20`,
          `0 0 20px ${palette.primary}60, 0 0 40px ${palette.primary}30`,
          `0 0 12px ${palette.primary}40, 0 0 24px ${palette.primary}20`,
        ],
      } : undefined}
      transition={logoGlow ? { duration: 2.5, repeat: Infinity, ease: "easeInOut" as const } : undefined}
      style={{
        position: "absolute",
        ...(logoCustomPosition
          ? { left: `${logoCustomPosition.x}%`, top: `${logoCustomPosition.y}%` }
          : logoPosStyle[logoPosition]),
        height: logoPx + (logoFrostedBg ? logoPadding * 2 : 0),
        width: logoPx + (logoFrostedBg ? logoPadding * 2 : 0),
        borderRadius: 8,
        background: logoFrostedBg ? "rgba(255,255,255,0.85)" : "transparent",
        backdropFilter: logoFrostedBg ? "blur(4px)" : undefined,
        overflow: "hidden",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: logoFrostedBg && logoPadding > 0 ? logoPadding : 0,
        zIndex: 2,
        opacity: logoOpacity / 100,
        ...(logoHandleProps?.style ?? {}),
      }}
    >
      <LogoImg saved={logoUrl} background={logoFrostedBg ? "#ffffff" : /^#[0-9a-f]{6}$/i.test(palette.background ?? "") ? palette.background : "#ffffff"} alt="logo" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
    </motion.div>
  ) : null;

  // A logo the pro placed by hand is measured against the whole cover, so its box fills the cover.
  const logoBoxStyle: React.CSSProperties | null = logoCustomPosition || logoHandleProps
    ? { position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none" }
    : null;

  // Inline logo element (beside the name)
  const inlineLogoEl = logoUrl && isInlineLogo ? (
    <motion.div
      animate={logoGlow ? {
        boxShadow: [
          `0 0 12px ${palette.primary}40, 0 0 24px ${palette.primary}20`,
          `0 0 20px ${palette.primary}60, 0 0 40px ${palette.primary}30`,
          `0 0 12px ${palette.primary}40, 0 0 24px ${palette.primary}20`,
        ],
      } : undefined}
      transition={logoGlow ? { duration: 2.5, repeat: Infinity, ease: "easeInOut" as const } : undefined}
      style={{
        height: logoPx + (logoFrostedBg ? logoPadding * 2 : 0),
        width: logoPx + (logoFrostedBg ? logoPadding * 2 : 0),
        borderRadius: 8,
        background: logoFrostedBg ? "rgba(255,255,255,0.85)" : "transparent",
        backdropFilter: logoFrostedBg ? "blur(4px)" : undefined,
        overflow: "hidden",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        padding: logoFrostedBg && logoPadding > 0 ? logoPadding : 0,
        opacity: logoOpacity / 100,
        flexShrink: 0,
      }}
    >
      <LogoImg saved={logoUrl} background={logoFrostedBg ? "#ffffff" : /^#[0-9a-f]{6}$/i.test(palette.background ?? "") ? palette.background : "#ffffff"} alt="logo" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
    </motion.div>
  ) : null;

  // Dynamic fallback background: hero background gradient → palette gradient
  const fallbackBg = heroBackground
    ? heroBackground.gradient
    : `linear-gradient(135deg, ${palette.primary}30, ${palette.accent}20)`;

  const showVerified = verificationLevel && verificationLevel !== "basic";

  // Parallax cover image element — reused in cover layout and banner
  const parallaxCover = (height: number, borderRadiusTop: boolean) => (
    <div
      ref={coverRef}
      data-card-cover
      style={{
        height,
        borderRadius: borderRadiusTop ? `${radii.card} ${radii.card} 0 0` : undefined,
        overflow: "hidden",
        position: "relative",
        marginLeft: -8,
        marginRight: -8,
        marginTop: borderRadiusTop ? -8 : undefined,
        background: coverUrl ? undefined : fallbackBg,
      }}
    >
      {coverUrl && (still
        ? <img src={coverUrl} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `center ${coverOffsetY}%`, position: "absolute", top: 0, left: 0 }} />
        : <ParallaxCoverImage target={coverRef} src={coverUrl} offsetY={coverOffsetY} flipX={coverFlipX} />
      )}
      {/* Gradient overlay for text readability */}
      {(coverUrl || heroBackground) && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: coverUrl
              ? "linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.35) 100%)"
              : heroBackground?.overlay ?? "none",
            pointerEvents: "none",
            zIndex: 1,
          }}
        />
      )}
      {logoEl && <div style={logoBoxStyle ?? { position: "relative", zIndex: 2 }}>{logoEl}</div>}
      {/* Verification & duty badges — bottom right of cover */}
      {(showVerified || isAvailable) && (
        <div style={{
          position: "absolute",
          bottom: 8,
          right: 10,
          zIndex: 3,
          display: "flex",
          gap: 4,
          alignItems: "center",
        }}>
          {showVerified && (
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 10px",
              borderRadius: 999,
              background: "hsl(var(--background) / 0.86)",
              border: "1px solid hsl(var(--border) / 0.65)",
              backdropFilter: "blur(12px)",
              boxShadow: "0 10px 24px hsl(var(--foreground) / 0.12)",
            }}>
              <span style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 20,
                height: 20,
                borderRadius: 999,
                background: "hsl(var(--primary) / 0.12)",
                color: "hsl(var(--primary))",
                boxShadow: "inset 0 0 0 1px hsl(var(--primary) / 0.14)",
              }}>
                {verificationLevel === "pro_verified"
                  ? <ShieldCheck style={{ width: 12, height: 12 }} />
                  : <BadgeCheck style={{ width: 12, height: 12 }} />
                }
                <span style={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  background: "hsl(var(--background))",
                  border: "1px solid hsl(var(--border))",
                  color: "hsl(var(--primary))",
                  fontSize: 6,
                  fontWeight: 800,
                  lineHeight: 1,
                }}>✓</span>
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1 }}>
                <span style={{ fontSize: 7, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "hsl(var(--muted-foreground))" }}>
                  {verificationLevel === "pro_verified" ? "Top tier" : "Trusted"}
                </span>
                <span style={{ fontSize: 10, fontWeight: 700, color: "hsl(var(--foreground))" }}>
                  {verificationLevel === "pro_verified" ? "Pro Verified" : "Verified"}
                </span>
              </span>
            </span>
          )}
          {isAvailable && (
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 10px",
              borderRadius: 999,
              background: "hsl(var(--background) / 0.86)",
              border: "1px solid hsl(var(--border) / 0.65)",
              backdropFilter: "blur(12px)",
              boxShadow: "0 10px 24px hsl(var(--foreground) / 0.12)",
            }}>
              <span style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 20,
                height: 20,
                borderRadius: 999,
                background: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                boxShadow: "0 4px 12px hsl(var(--primary) / 0.25)",
              }}>
                <span style={{ position: "relative", display: "flex", width: 8, height: 8 }}>
                  <span className="animate-ping" style={{ position: "absolute", inset: 0, borderRadius: 999, background: "hsl(var(--primary-foreground) / 0.55)" }} />
                  <span style={{ position: "relative", width: 8, height: 8, borderRadius: 999, background: "hsl(var(--primary-foreground))" }} />
                </span>
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1 }}>
                <span style={{ fontSize: 7, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "hsl(var(--foreground))" }}>
                  Live now
                </span>
                <span style={{ fontSize: 10, fontWeight: 700, color: "hsl(var(--foreground))" }}>
                  On Duty
                </span>
              </span>
            </span>
          )}
        </div>
      )}
    </div>
  );


  // Shared cover/backdrop banner element for non-cover layouts
  const coverBanner = (coverUrl || logoUrl || heroBackground) ? parallaxCover(coverHeight * 0.83, true) : null;

  switch (header.layout) {
    // ─── Cover: full-width cover image, avatar overlapping ─────
    case "cover":
      return (
        <div style={{ position: "relative" }}>
          {parallaxCover(coverHeight, true)}
          <div style={{ padding: "0 24px", marginTop: -40, display: "flex", flexDirection: "column", position: "relative", zIndex: 2 }}>
            {avatarEl}
            <motion.div style={{ display: "flex", alignItems: inlineAlignItems, gap: logoNameGap, marginTop: 12 }} {...heroEntrance(0.15)}>
              {logoPosition === "beside-name" && inlineLogoEl}
              <h1 style={{ ...titleStyle, fontSize: nameFontSize ?? 24 }}>{renderName(name, boldLastName, uppercaseName, firstNameFontWeight)}</h1>
              {logoPosition === "beside-name-right" && inlineLogoEl}
            </motion.div>
            {profession && <motion.p style={subtitleStyle} {...heroEntrance(0.25)}>{profession}</motion.p>}
            {showCompany && company && <motion.p style={{ ...subtitleStyle, fontSize: 13, color: companyColor ? inkOn(ink.surfaces, { prefer: companyColor }) : ink.muted, marginTop: subtitleSpacing ?? 1 }} {...heroEntrance(0.3)}>{company}</motion.p>}
          </div>
        </div>
      );

    // ─── Split: avatar left, text right ───────────────────────
    case "split":
      return (
        <div style={{ position: "relative" }}>
          {coverBanner}
          <div style={{
            display: "flex", gap: 20, alignItems: "center", padding: 24,
            ...(coverBanner ? { marginTop: -40, position: "relative", zIndex: 2 } : {}),
          }}>
            {avatarEl}
            <div>
              <motion.div style={{ display: "flex", alignItems: inlineAlignItems, gap: logoNameGap }} {...heroEntrance(0.15)}>
                {logoPosition === "beside-name" && inlineLogoEl}
                <h1 style={{ ...titleStyle, fontSize: nameFontSize ?? 22 }}>{renderName(name, boldLastName, uppercaseName, firstNameFontWeight)}</h1>
                {logoPosition === "beside-name-right" && inlineLogoEl}
              </motion.div>
              {profession && <motion.p style={subtitleStyle} {...heroEntrance(0.25)}>{profession}</motion.p>}
              {showCompany && company && <motion.p style={{ ...subtitleStyle, fontSize: 13, color: companyColor ? inkOn(ink.surfaces, { prefer: companyColor }) : ink.muted, marginTop: subtitleSpacing ?? 1 }} {...heroEntrance(0.3)}>{company}</motion.p>}
            </div>
          </div>
        </div>
      );

    // ─── Hero: immersive full-bleed layout ──────────────────────
    // Background image → Gradient overlay → Profile + Name → CTA buttons
    case "hero":
      return (
        <div
          ref={coverRef}
          data-card-cover
          style={{
            position: "relative",
            minHeight: 340,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            padding: "48px 24px 28px",
            overflow: "hidden",
            borderRadius: `${radii.card} ${radii.card} 0 0`,
            marginLeft: -8,
            marginRight: -8,
            marginTop: -8,
            background: coverUrl ? undefined : fallbackBg,
          }}
        >
          {/* Layer 1: Background image */}
          {coverUrl && (
            <ParallaxCoverImage target={coverRef} src={coverUrl} offsetY={coverOffsetY} flipX={coverFlipX} extraStyle={{ inset: 0, zIndex: 0 }} />
          )}
          {/* Layer 2: Gradient overlay */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: coverUrl
                ? "linear-gradient(180deg, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0.55) 60%, rgba(0,0,0,0.75) 100%)"
                : heroBackground?.overlay ?? "linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.3) 100%)",
              pointerEvents: "none",
              zIndex: 1,
            }}
          />
          {/* Logo */}
          {logoEl && <div style={logoBoxStyle ? { ...logoBoxStyle, zIndex: 3 } : { position: "absolute", top: 0, left: 0, right: 0, zIndex: 3 }}>{logoEl}</div>}
          {/* Layer 3: Profile image + name (optionally in glass container) */}
          {(() => {
            const identityContent = (
              <>
                <motion.div {...heroEntrance(0.05)}>
                  {placeAvatar(React.cloneElement(avatarInner as React.ReactElement, {
                    style: {
                      ...(avatarInner as React.ReactElement).props.style,
                      width: avatarSize > 80 ? avatarSize : 96,
                      height: avatarSize > 80 ? avatarSize : 96,
                    },
                  }))}
                </motion.div>
                <motion.div style={{ display: "flex", alignItems: inlineAlignItems, justifyContent: "center", gap: logoNameGap }} {...heroEntrance(0.15)}>
                  {logoPosition === "beside-name" && inlineLogoEl}
                  <h1 style={{ ...titleStyle, fontSize: nameFontSize ?? 28, color: hasMetallicName ? "transparent" : "#FFFFFF", textShadow: hasMetallicName ? undefined : "0 1px 8px rgba(0,0,0,0.3)" }}>{renderName(name, boldLastName, uppercaseName, firstNameFontWeight)}</h1>
                  {logoPosition === "beside-name-right" && inlineLogoEl}
                </motion.div>
                {profession && (
                  <motion.p style={{ ...subtitleStyle, fontSize: 15, color: "rgba(255,255,255,0.85)", textShadow: "0 1px 4px rgba(0,0,0,0.2)" }} {...heroEntrance(0.25)}>
                    {profession}
                  </motion.p>
                )}
                {showCompany && company && (
                  <motion.p style={{ ...subtitleStyle, fontSize: 13, color: companyColor || "rgba(255,255,255,0.85)", marginTop: subtitleSpacing ?? 1 }} {...heroEntrance(0.3)}>
                    {company}
                  </motion.p>
                )}
                {/* Layer 4: CTA buttons inside the hero */}
                {ctaChildren && (
                  <motion.div
                    style={{ width: "100%", marginTop: 8 }}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {ctaChildren}
                  </motion.div>
                )}
              </>
            );

            if (glassHero) {
              return (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    position: "relative",
                    zIndex: 2,
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                    background: "rgba(255,255,255,0.10)",
                    backdropFilter: "blur(24px) saturate(1.5)",
                    WebkitBackdropFilter: "blur(24px) saturate(1.5)",
                    border: "1px solid rgba(255,255,255,0.18)",
                    borderRadius: radii.card,
                    padding: "28px 20px 24px",
                    boxShadow: "0 8px 32px -8px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.25)",
                  }}
                >
                  {identityContent}
                </motion.div>
              );
            }

            return (
              <div style={{ position: "relative", zIndex: 2, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, width: "100%" }}>
                {identityContent}
              </div>
            );
          })()}
        </div>
      );

    // ─── Classic: centered, compact ───────────────────────────
    case "classic":
    default:
      return (
        <div style={{ position: "relative" }}>
          {coverBanner}
          <div style={{
            textAlign: "center",
            padding: "24px 24px 16px",
            ...(coverBanner ? { marginTop: -40, position: "relative", zIndex: 2 } : {}),
          }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
              {avatarEl}
            </div>
            <motion.div style={{ display: "flex", alignItems: inlineAlignItems, justifyContent: "center", gap: logoNameGap }} {...heroEntrance(0.15)}>
              {logoPosition === "beside-name" && inlineLogoEl}
              <h1 style={{ ...titleStyle, fontSize: nameFontSize ?? 22 }}>{renderName(name, boldLastName, uppercaseName, firstNameFontWeight)}</h1>
              {logoPosition === "beside-name-right" && inlineLogoEl}
            </motion.div>
            {profession && <motion.p style={subtitleStyle} {...heroEntrance(0.25)}>{profession}</motion.p>}
            {showCompany && company && <motion.p style={{ ...subtitleStyle, fontSize: 13, color: companyColor ? inkOn(ink.surfaces, { prefer: companyColor }) : ink.muted, marginTop: subtitleSpacing ?? 1 }} {...heroEntrance(0.3)}>{company}</motion.p>}
          </div>
        </div>
      );
  }
}

/** Draws the header with the pro's text sizes applied (a scale replaces an old pixel size, so nothing is scaled twice). */
export default function CardHeader(props: Parameters<typeof CardHeaderRaw>[0]) {
  return scaleTextTree(CardHeaderRaw(props), cardTextOf(props.theme.fonts)) as React.ReactElement;
}
CardHeader.textOwn = true;

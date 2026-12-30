import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  type ResolvedCardTheme,
  getSectionStyles,
  isV2HeaderLayout,
} from "@/lib/cardTokens";
import { cardTextOf, scaleTextTree } from "@/lib/cardText";
import type { MetallicEffect } from "@/modules/card/components/CardThemeEditor";
import { METALLIC_GRADIENTS } from "@/modules/card/components/CardThemeEditor";

interface CardSectionWrapperProps {
  theme: ResolvedCardTheme;
  children: React.ReactNode;
  className?: string;
  /** Zero-based index used for stagger delay */
  index?: number;
  metallicEffect?: MetallicEffect;
}

/**
 * Wraps each card section with the correct cardStyle
 * (solid / frosted / elevated / soft / glow) derived from tokens.
 * Animates in with a lifted tile + glow effect on scroll.
 */
export default function CardSectionWrapper({ theme, children, className = "", index = 0, metallicEffect }: CardSectionWrapperProps) {
  const hasMetallic = metallicEffect?.type && metallicEffect.type !== "none" && metallicEffect.applyToSections;
  // The pro's text sizes apply to everything a section shows.
  children = scaleTextTree(children, cardTextOf(theme.fonts, isV2HeaderLayout(theme.header.layout)));

  const sectionStyle: React.CSSProperties = {
    borderRadius: theme.radii.card,
    padding: theme.spacing.inner,
    ...cardStyleMap(theme),
    position: "relative" as const,
    overflow: "hidden" as const,
  };

  // With reduced motion a section is simply there, at full opacity: nothing fades or slides in.
  const still = useReducedMotion();
  // The wait before a section fades in is capped, so text far down the card is never left faint for long.
  const staggerDelay = Math.min(index * 0.1, 0.3);
  // Flat styles (thin border, or no card at all) stay flat: no lifted glow behind them.
  const flat = theme.section.cardStyle === "outlined" || theme.section.cardStyle === "plain";
  // Second template set: section cards may sit on a page of another colour.
  if (theme.section.surface && isV2HeaderLayout(theme.header.layout) && theme.section.cardStyle !== "plain" && theme.section.cardStyle !== "glass") {
    sectionStyle.background = theme.section.surface;
  }
  if (theme.section.cardStyle === "plain") {
    sectionStyle.borderRadius = 0;
    sectionStyle.padding = `${theme.spacing.inner}px 0 0`;
    sectionStyle.overflow = "visible";
  }

  return (
    <motion.div
      style={sectionStyle}
      className={className}
      data-card-frame={theme.section.cardStyle}
      initial={still ? false : flat ? { opacity: 0, y: 24 } : { opacity: 0, y: 24, boxShadow: "0 0 0 transparent" }}
      whileInView={flat ? { opacity: 1, y: 0, boxShadow: "0 0 0px rgba(0,0,0,0)" } : {
        opacity: 1,
        y: 0,
        boxShadow: `0 8px 32px -8px ${theme.palette.primary}25, 0 0 20px ${theme.palette.primary}10`,
      }}
      // Any part of the section coming into view starts the fade, so a short section at the very bottom still finishes.
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.5, delay: staggerDelay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={flat ? undefined : {
        y: -2,
        boxShadow: `0 12px 40px -8px ${theme.palette.primary}35, 0 0 28px ${theme.palette.primary}15`,
        transition: { duration: 0.2 },
      }}
    >
      {hasMetallic && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: METALLIC_GRADIENTS[metallicEffect!.type as Exclude<import("@/modules/card/components/CardThemeEditor").MetallicType, "none">],
            opacity: (metallicEffect!.intensity / 100) * 0.12,
            pointerEvents: "none",
            borderRadius: theme.radii.card,
          }}
        />
      )}
      <div style={{ position: "relative", zIndex: 1 }}>
        {children}
      </div>
      {theme.section.divider === "hairline" && (
        <div
          style={{
            height: 1,
            width: `${theme.section.dividerWidth ?? 100}%`,
            margin: `${theme.spacing.inner}px auto 0`,
            background: theme.section.dividerColor || `${theme.palette.secondary}20`,
            position: "relative",
            zIndex: 1,
          }}
        />
      )}
    </motion.div>
  );
}

function cardStyleMap(theme: ResolvedCardTheme): React.CSSProperties {
  const { palette, shadows } = theme;

  switch (theme.section.cardStyle) {
    case "solid":
      return { background: palette.background, boxShadow: shadows.card };
    case "frosted":
      return {
        background: `${palette.background}CC`,
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        border: `1px solid ${palette.secondary}22`,
        boxShadow: shadows.card,
      };
    case "elevated":
      return {
        background: palette.background,
        boxShadow: `0 8px 32px -8px ${palette.primary}20`,
      };
    case "soft":
      return {
        background: `${palette.primary}08`,
        border: `1px solid ${palette.primary}12`,
      };
    case "glow":
      return {
        background: `${palette.background}E6`,
        boxShadow: `0 0 24px ${palette.primary}30, ${shadows.card}`,
        border: `1px solid ${palette.primary}20`,
      };
    case "glass":
      return {
        background: `${palette.background}1A`,
        backdropFilter: "blur(20px) saturate(1.4)",
        WebkitBackdropFilter: "blur(20px) saturate(1.4)",
        border: `1px solid ${palette.primary}18`,
        boxShadow: `0 8px 32px -8px rgba(0,0,0,0.12), inset 0 1px 0 ${palette.background}30`,
      };
    case "outlined":
      return { background: palette.background, border: `1px solid ${palette.secondary}33` };
    case "plain":
      return { background: "transparent", borderTop: `1px solid ${palette.secondary}26` };
    default:
      return { background: palette.background };
  }
}
// Nested sections apply the text settings themselves, once.
(CardSectionWrapper as any).textOwn = true;

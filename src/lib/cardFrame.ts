// How a public card sits on its page: edge to edge ("full", the default) or as a floating
// card ("framed"). The public card, the full-width layout and the editor preview all read the
// frame and the page behind it from here, so they cannot disagree.
import type React from "react";
import { mixHex, type ResolvedCardTheme } from "@/lib/cardTokens";
import { over } from "@/lib/cardInk";
import { templateForLayout } from "@/lib/cardTemplates";
import { stageFor, v2PageBackground } from "@/modules/card/components/CardTemplateV2";

export type CardFrame = "full" | "framed";
export type FrameBackdrop = "tint" | "cover";
type Theme = Record<string, any> | null | undefined;

/** A card with nothing saved is full screen: no card needs changing for the default to apply. */
export function cardFrameOf(themeJson: Theme): CardFrame {
  return themeJson?.card_frame === "framed" ? "framed" : "full";
}

/** What shows around a framed card: a soft tint of the pro's colours, or their cover photo blurred and darkened. */
export function frameBackdropOf(themeJson: Theme): FrameBackdrop {
  return themeJson?.card_frame_backdrop === "cover" ? "cover" : "tint";
}

export interface CardPageLook {
  frame: CardFrame;
  /** The page around the card. */
  page: React.CSSProperties;
  /** What the frame changes on the card itself (corners, shadow, and a background the page already draws). */
  card: React.CSSProperties;
  /** Framed only: the cover photo to blur behind the card, when the pro chose that and has one. */
  cover: string | null;
}

/**
 * The page and the card's outer edge for a theme.
 * Full screen: the page is the card's own background (its gradient, or a template's dark top
 * colour), so nothing reads as a border; the card has no corners or shadow.
 * Framed: the card keeps its corners and shadow on a soft tint of the palette, or on the cover photo.
 */
export function cardPageLook(theme: ResolvedCardTheme, themeJson: Theme, opts: { coverUrl?: string | null } = {}): CardPageLook {
  const { palette } = theme;
  const frame = cardFrameOf(themeJson);
  const base = over(palette.background || "#FFFFFF");

  if (frame === "framed") {
    const cover = frameBackdropOf(themeJson) === "cover" && opts.coverUrl ? opts.coverUrl : null;
    const tint = `linear-gradient(135deg, ${mixHex(base, over(palette.primary || base, base), 0.12)}, ${mixHex(base, over(palette.accent || palette.primary || base, base), 0.08)}, ${mixHex(base, over(palette.primary || base, base), 0.04)})`;
    return { frame, page: { background: cover ? "#0B1220" : tint }, card: {}, cover };
  }

  const flat: React.CSSProperties = { borderRadius: 0, boxShadow: "none" };
  const tpl = templateForLayout(theme.header.layout);
  // A template drawn for a dark top keeps the page dark too, whatever background the pro picked.
  const stage = tpl?.dark ? stageFor(tpl.palette?.background, base) : base;
  if (stage.toLowerCase() !== base.toLowerCase()) return { frame, page: { background: stage }, card: flat, cover: null };

  const gradient = themeJson?.gradientBg?.enabled ? themeJson.gradientBg : null;
  const grid = v2PageBackground(theme);
  if (gradient || grid) {
    // The page draws the gradient or grid once, across the whole width; the card lets it show through.
    const page: React.CSSProperties = gradient
      ? { background: `linear-gradient(${gradient.direction}, ${base}, ${gradient.color2})` }
      : { ...grid };
    return { frame, page, card: { ...flat, background: "transparent", backgroundImage: "none" }, cover: null };
  }
  return { frame, page: { background: base }, card: flat, cover: null };
}

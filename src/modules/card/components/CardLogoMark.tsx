import React from "react";
import { ImagePlus } from "lucide-react";
import { LogoImg } from "./BrandLogoContext";
import { DEFAULT_LOGO, LOGO_SCALE, type CardLogoSettings, type LogoSpot } from "@/lib/cardLogo";

/**
 * The company logo as the older templates and the full-width layout draw it: the layout gives the
 * base size and the spot, the pro's settings give the size step, opacity, white backing and glow.
 * In the editor it opens the logo settings; with no logo the editor shows "Add your logo" instead
 * and the public card shows nothing.
 */
export interface CardLogoMarkProps {
  url?: string | null;
  settings?: Partial<CardLogoSettings>;
  /** The logo's height at Medium. */
  base: number;
  spot: LogoSpot;
  alt?: string;
  /** Colour of the glow ring (the card's brand colour). */
  glowColor?: string;
  /** Widest it may be, as a multiple of its height. */
  wide?: number;
  /** Editor only: opens the logo settings. Without it nothing is clickable and no prompt shows. */
  onEdit?: () => void;
  /** Colour of the editor prompt. */
  ink?: string;
  style?: React.CSSProperties;
  hintStyle?: React.CSSProperties;
}

export default function CardLogoMark({ url, settings, base, spot, alt = "Logo", glowColor = "#2563EB", wide = 2.4, onEdit, ink = "#0B1220", style, hintStyle }: CardLogoMarkProps) {
  const cfg = { ...DEFAULT_LOGO, ...(settings ?? {}) };
  const open = onEdit ? {
    role: "button" as const, tabIndex: 0,
    onClick: (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); onEdit(); },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onEdit(); } },
  } : {};
  if (!url) {
    return onEdit ? (
      <span data-logo-hint {...open} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 32, padding: "0 10px", boxSizing: "border-box", border: `1.5px dashed ${ink}`, borderRadius: 8, color: ink, fontFamily: "Inter, system-ui, sans-serif", fontSize: 12, fontWeight: 600, lineHeight: 1.2, whiteSpace: "nowrap", cursor: "pointer", ...style, ...hintStyle }}>
        <ImagePlus size={14} aria-hidden style={{ flexShrink: 0 }} /> Add your logo
      </span>
    ) : null;
  }
  const px = Math.round(base * (LOGO_SCALE[cfg.size] ?? 1));
  const pad = cfg.frosted ? Math.max(2, Math.round(px * 0.12)) : 0;
  return (
    <span data-card-logo data-logo-spot={spot} {...open} {...(onEdit ? { "aria-label": "Edit logo" } : {})}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none", boxSizing: "border-box", verticalAlign: "top",
        height: px, minWidth: px, maxWidth: `min(${Math.round(px * wide)}px, 46%)`, padding: pad, lineHeight: 0, overflow: "hidden",
        borderRadius: Math.max(5, Math.round(px * 0.2)),
        background: cfg.frosted ? "rgba(255,255,255,0.94)" : "transparent",
        boxShadow: [cfg.frosted ? "0 2px 10px rgba(5,11,26,0.18)" : "", cfg.glow ? `0 0 0 2px ${glowColor}73, 0 0 18px ${glowColor}8C` : ""].filter(Boolean).join(", ") || undefined,
        opacity: cfg.opacity / 100, cursor: onEdit ? "pointer" : undefined, ...style,
      }}>
      {/* On its white backing the logo is judged against white; without it, against what the text colour here says is behind it. */}
      <LogoImg saved={url} background={cfg.frosted ? "#ffffff" : /^#f/i.test(ink) ? "#0b1220" : "#ffffff"} alt={alt} style={{ display: "block", height: "100%", width: "auto", maxWidth: "100%", objectFit: "contain" }} />
    </span>
  );
}

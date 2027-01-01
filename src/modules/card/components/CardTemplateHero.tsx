import { cardTextOf, scaleTextTree } from "@/lib/cardText";
import React from "react";
import CardLogoMark from "./CardLogoMark";
import { logoSpotFor, type CardLogoSettings } from "@/lib/cardLogo";
import { LogoImg } from "./BrandLogoContext";
import { Phone, MessageSquare, Mail, Calendar, FileText, Download, Globe, MapPin, ImagePlus, Clock, Instagram, Facebook, Linkedin, Twitter, Youtube } from "lucide-react";
import {
  type ResolvedCardTheme,
  type ButtonLayout,
  getAvatarRadius,
  readableOn,
  readableText,
} from "@/lib/cardTokens";

/**
 * The top of a card for the whole-card templates, and the pieces they share with the
 * four original layouts (action buttons and section headings).
 *
 * The public card and the editor preview both draw these same components from the same
 * values, so a template looks the same in both places. They are plain elements with no
 * motion, which also keeps the template thumbnails cheap.
 */

export interface CardAction { id: string; label: string; isPrimary?: boolean }

const ACTION_ICONS: Record<string, React.ReactNode> = {
  call: <Phone size={16} aria-hidden />,
  text: <MessageSquare size={16} aria-hidden />,
  email: <Mail size={16} aria-hidden />,
  book: <Calendar size={16} aria-hidden />,
  quote: <FileText size={16} aria-hidden />,
  vcard: <Download size={16} aria-hidden />,
  website: <Globe size={16} aria-hidden />,
};

const font = (name: string | undefined) => `'${name || "Inter"}', sans-serif`;

// ─── Action buttons ───────────────────────────────────────

interface CardActionsProps {
  theme: ResolvedCardTheme;
  actions: CardAction[];
  /** The pro's "icons only" switch. */
  iconsOnly?: boolean;
  onAction?: (id: string) => void;
  /** Set when the buttons sit on a coloured block: the colour of that block. */
  onColor?: string;
  layout?: ButtonLayout;
}

function CardActionsRaw({ theme, actions, iconsOnly, onAction, onColor, layout: forced }: CardActionsProps) {
  if (!actions.length) return null;
  const { palette, fonts, radii } = theme;
  const wanted = forced ?? theme.button.layout ?? "row";
  const layout: ButtonLayout = iconsOnly && wanted !== "call" ? "icons" : wanted;
  const primary = actions.find((a) => a.isPrimary) ?? actions[0];
  // On a coloured block the buttons take the colour that reads on it; otherwise the card's own.
  const ink = onColor ? readableOn(onColor) : readableText(palette.primary, palette.background);
  const paper = onColor ?? palette.background;
  const radius = theme.button.shape === "pill" ? 9999 : radii.button;
  const base: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
    minHeight: 44, cursor: "pointer", fontFamily: font(fonts.buttonFont || fonts.secondary),
    fontSize: 14, fontWeight: 600, lineHeight: 1.2, borderRadius: radius, border: "none",
    background: "transparent", color: ink, padding: "0 14px", margin: 0,
  };
  const filled: React.CSSProperties = { ...base, background: ink, color: paper };
  const outlined: React.CSSProperties = { ...base, border: `1.5px solid ${ink}` };
  const click = (id: string) => () => onAction?.(id);
  const btn = (a: CardAction, style: React.CSSProperties, children: React.ReactNode, label?: string) => (
    <button key={a.id} type="button" data-card-action={a.id} title={label} aria-label={label} onClick={click(a.id)} style={style}>
      {children}
    </button>
  );
  const iconRow = (list: CardAction[]) => (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
      {list.map((a) => btn(a, { ...(a === primary ? filled : outlined), width: 44, height: 44, padding: 0, borderRadius: 9999 }, ACTION_ICONS[a.id] ?? a.label.charAt(0), a.label))}
    </div>
  );
  const grid = (list: CardAction[]) => (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(list.length, 3)}, minmax(0, 1fr))`, gap: 8 }}>
      {list.map((a) => btn(a, { ...outlined, flexDirection: "column", gap: 4, padding: "8px 4px", fontSize: 12, minHeight: 52 }, <>{ACTION_ICONS[a.id]}<span>{a.label}</span></>))}
    </div>
  );

  let body: React.ReactNode;
  switch (layout) {
    case "icons":
      body = iconRow(actions);
      break;
    case "stack":
      body = (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {actions.map((a) => btn(a, { ...(a === primary ? filled : outlined), width: "100%", minHeight: 46 }, <>{ACTION_ICONS[a.id]}<span>{a.label}</span></>))}
        </div>
      );
      break;
    case "pills":
      body = (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {actions.map((a) => btn(a, { ...(a === primary ? filled : outlined), borderRadius: 9999, padding: "0 18px" }, <>{ACTION_ICONS[a.id]}<span>{a.label}</span></>))}
        </div>
      );
      break;
    case "links":
      body = (
        <div style={{ display: "flex", flexWrap: "wrap", columnGap: 22, rowGap: 0 }}>
          {actions.map((a) => btn(a, { ...base, padding: 0, minWidth: 44, justifyContent: "flex-start", borderRadius: 4, textDecoration: "underline", textUnderlineOffset: 4, fontWeight: a === primary ? 700 : 500 }, <span>{a.label}</span>))}
        </div>
      );
      break;
    case "call": {
      const call = actions.find((a) => a.id === "call") ?? primary;
      const rest = actions.filter((a) => a !== call);
      const label = call.id === "call" && call.label.trim().toLowerCase() === "call" ? "Call now" : call.label;
      body = (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {btn(call, { ...filled, width: "100%", minHeight: 58, fontSize: 18, fontWeight: 800, boxShadow: theme.shadows.button }, <><Phone size={20} aria-hidden /><span>{label}</span></>)}
          {rest.length > 0 && (iconsOnly ? iconRow(rest) : grid(rest))}
        </div>
      );
      break;
    }
    case "row":
    default: {
      const rest = actions.filter((a) => a !== primary);
      body = (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {btn(primary, { ...filled, width: "100%", minHeight: 48, boxShadow: theme.shadows.button }, <>{ACTION_ICONS[primary.id]}<span>{primary.label}</span></>)}
          {rest.length > 0 && grid(rest)}
        </div>
      );
    }
  }
  return <div data-card-actions={layout}>{body}</div>;
}

// ─── Social links ─────────────────────────────────────────

export interface CardSocialLink { platform?: string; url?: string }

/** The standard Social section's links. Backdrop draws its own social row in CardTemplateV2. */
export function CardSocialLinks({ theme, links, iconsOnly = true, buttonColor = "", buttonStyle = "auto" }: {
  theme: ResolvedCardTheme;
  links: CardSocialLink[];
  iconsOnly?: boolean;
  buttonColor?: string;
  buttonStyle?: "auto" | "filled" | "outline";
}) {
  const usable = links.filter((link) => !!link?.url);
  if (!usable.length) return null;
  const { palette, fonts, radii } = theme;
  const color = buttonColor || palette.primary;
  const base: React.CSSProperties = {
    borderRadius: theme.button.shape === "pill" ? "9999px" : radii.button,
    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
    transition: "all 0.2s", textDecoration: "none", fontSize: 10, fontWeight: 500,
    fontFamily: `'${fonts.secondary}', sans-serif`, minHeight: 44,
  };
  const style: React.CSSProperties = buttonStyle === "filled"
    ? { ...base, background: color, color: palette.background, border: "none" }
    : buttonStyle === "outline"
      ? { ...base, background: "transparent", color, border: `2px solid ${color}` }
      : { ...base, border: `1px solid ${color}20`, background: `${color}08`, color };
  const size: React.CSSProperties = iconsOnly
    ? { width: 44, height: 44, padding: 0 }
    : { minWidth: 64, padding: "10px 14px", flexDirection: "column", gap: 4 };
  return (
    <div data-social-links style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
      {usable.map((link, i) => {
        const platform = link.platform || "website";
        const key = platform.toLowerCase().replace("/x", "");
        const Icon = SOCIAL_LINK_ICONS[key] ?? Globe;
        const url = link.url!;
        return (
          <a
            key={i} data-social-link={key}
            href={url.startsWith("http") ? url : `https://${url}`}
            target="_blank" rel="noopener noreferrer"
            style={{ ...style, ...size }} title={platform} aria-label={platform}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {!iconsOnly && <span style={{ textTransform: "capitalize" }}>{platform}</span>}
          </a>
        );
      })}
    </div>
  );
}

const SOCIAL_LINK_ICONS: Record<string, typeof Globe> = {
  instagram: Instagram, facebook: Facebook, linkedin: Linkedin, twitter: Twitter, youtube: Youtube, website: Globe,
};

// ─── Section heading ──────────────────────────────────────

function CardSectionHeadingRaw({ theme, label, icon }: { theme: ResolvedCardTheme; label: string; icon?: React.ReactNode }) {
  const { palette, fonts } = theme;
  const variant = theme.section.headingStyle ?? "caps";
  const ink = readableText(palette.secondary, palette.background);
  const strong = readableText(palette.primary, palette.background);
  const shared: React.CSSProperties = {
    fontFamily: font(fonts.sectionHeadingFont || fonts.primary),
    margin: "0 0 10px", display: "flex", alignItems: "center", gap: 8, lineHeight: 1.25,
    textTransform: (fonts.sectionHeadingTransform && fonts.sectionHeadingTransform !== "none" ? fonts.sectionHeadingTransform : undefined) as any,
  };
  const size = fonts.sectionHeadingFontSize;
  const weight = fonts.sectionHeadingFontWeight;
  const byVariant: Record<string, React.CSSProperties> = {
    caps: { fontSize: size ?? 11, fontWeight: weight ?? 700, letterSpacing: "0.1em", textTransform: (shared.textTransform ?? "uppercase") as any, color: ink },
    bold: { fontSize: size ?? 18, fontWeight: weight ?? 700, color: strong },
    bar: { fontSize: size ?? 15, fontWeight: weight ?? 700, color: ink },
    // No card and no rule of its own: the thin line above the section does the dividing.
    plain: { fontSize: size ?? 14, fontWeight: weight ?? 600, color: ink },
  };
  return (
    <p data-card-heading={variant} style={{ ...shared, ...(byVariant[variant] ?? byVariant.caps) }}>
      {variant === "bar" && <span aria-hidden style={{ width: 4, height: 16, borderRadius: 2, background: palette.accent, flexShrink: 0 }} />}
      {icon}
      {label}
    </p>
  );
}

// ─── Hero ─────────────────────────────────────────────────

export interface CardTemplateHeroProps {
  theme: ResolvedCardTheme;
  name: string;
  profession?: string;
  company?: string | null;
  showCompany?: boolean;
  city?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  coverOffsetY?: number;
  coverFlipX?: boolean;
  logoUrl?: string | null;
  /** The saved logo settings (size, corner, opacity, white backing, glow). */
  logo?: Partial<CardLogoSettings>;
  /** Editor only: opens the logo settings from the logo, or from "Add your logo". */
  onEditLogo?: () => void;
  uppercaseName?: boolean;
  nameItalic?: boolean;
  nameFontSize?: number | null;
  nameFontWeight?: number;
  nameLetterSpacing?: number;
  /** The pro is on duty right now. */
  isAvailable?: boolean;
  actions: CardAction[];
  iconsOnly?: boolean;
  onAction?: (id: string) => void;
  /** Showcase: photos from the card's gallery and projects. */
  photos?: string[];
  /** On Call: the first few service names. */
  services?: string[];
  /** Booking First: whether the booking section is switched on. */
  bookingOn?: boolean;
  /** Booking First: the next open times, or null when the pro has not set hours. */
  slots?: string[] | null;
  onBook?: () => void;
  /** Editor only: show friendly hints where the pro still has something to add. */
  editor?: boolean;
}

function CardTemplateHeroRaw(p: CardTemplateHeroProps) {
  const { theme, name, profession, city, avatarUrl, coverUrl, logoUrl } = p;
  const { palette, fonts, radii, header } = theme;
  const layout = header.layout;
  const company = p.showCompany !== false && p.company && p.company.trim().toLowerCase() !== name.trim().toLowerCase() ? p.company : null;
  const displayName = p.uppercaseName ? name.toUpperCase() : name;
  const text = readableText(palette.secondary, palette.background);
  const strong = readableText(palette.primary, palette.background);
  const cardRadius = radii.card;

  const nameStyle = (size: number, color: string, minWeight = 0): React.CSSProperties => ({
    fontFamily: font(fonts.nameFont || fonts.primary),
    fontSize: p.nameFontSize ?? size,
    fontWeight: Math.max(minWeight, p.nameFontWeight ?? 700),
    fontStyle: p.nameItalic ? "italic" : undefined,
    letterSpacing: p.nameLetterSpacing ? `${p.nameLetterSpacing}px` : undefined,
    textTransform: (fonts.nameTransform || undefined) as any,
    // Longhand margins only: mixing "margin" with "marginTop" loses values when a layout changes.
    lineHeight: 1.12, marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0, color, overflowWrap: "anywhere",
  });
  const subStyle = (color: string, size = 14): React.CSSProperties => ({
    fontFamily: font(fonts.taglineFont || fonts.secondary), fontSize: size, lineHeight: 1.35, marginTop: 3, marginRight: 0, marginBottom: 0, marginLeft: 0, color, overflowWrap: "anywhere",
  });

  const avatar = (size: number, opts: { ring?: string; shape?: "circle" | "rounded" | "square" } = {}) => {
    const r = getAvatarRadius(opts.shape ?? header.avatarShape);
    const box: React.CSSProperties = {
      width: size, height: size, borderRadius: r, flexShrink: 0, overflow: "hidden",
      border: opts.ring ? `2px solid ${opts.ring}` : undefined, boxSizing: "border-box",
    };
    return avatarUrl ? (
      <img data-card-avatar src={avatarUrl} alt={name} loading="lazy" style={{ ...box, objectFit: "cover", display: "block" }} />
    ) : (
      <div data-card-avatar aria-hidden style={{ ...box, display: "flex", alignItems: "center", justifyContent: "center", background: `${palette.primary}18`, color: strong, fontFamily: font(fonts.primary), fontWeight: 700, fontSize: Math.round(size * 0.42) }}>
        {name?.charAt(0)?.toUpperCase() || "?"}
      </div>
    );
  };
  const cover = (style: React.CSSProperties) => coverUrl ? (
    <img src={coverUrl} alt="" loading="lazy" style={{ ...style, objectFit: "cover", objectPosition: `center ${p.coverOffsetY ?? 0}%`, transform: p.coverFlipX ? "scaleX(-1)" : undefined, display: "block" }} />
  ) : (
    <div aria-hidden style={{ ...style, background: `linear-gradient(135deg, ${palette.primary}, ${palette.primary}B3 60%, ${palette.accent}99)` }} />
  );
  const where = (color: string) => city ? (
    <p style={{ ...subStyle(color, 12), display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
      <MapPin size={12} aria-hidden /> {city}
    </p>
  ) : null;
  const dutyBadge = (bg: string, big = false) => p.isAvailable ? (
    <span data-card-duty style={{
      display: "inline-flex", alignItems: "center", gap: 6, alignSelf: "flex-start",
      padding: big ? "7px 14px" : "4px 10px", borderRadius: 9999, background: bg, color: readableOn(bg),
      fontFamily: font(fonts.secondary), fontSize: big ? 14 : 11, fontWeight: 700, lineHeight: 1,
    }}>
      <span aria-hidden style={{ width: big ? 9 : 7, height: big ? 9 : 7, borderRadius: 9999, background: readableOn(bg) }} />
      On duty now
    </span>
  ) : null;
  const actions = (extra: Partial<React.ComponentProps<typeof CardActions>> = {}) => (
    <CardActions theme={theme} actions={p.actions} iconsOnly={p.iconsOnly} onAction={p.onAction} {...extra} />
  );
  const tile: React.CSSProperties = { borderRadius: cardRadius, overflow: "hidden", background: palette.background };
  const hint = (icon: React.ReactNode, label: string, style: React.CSSProperties = {}, ink: string = strong) => (
    <div data-editor-hint style={{
      display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 56,
      border: `1.5px dashed ${ink}`, borderRadius: radii.button, color: ink,
      fontFamily: font(fonts.secondary), fontSize: 13, fontWeight: 600, padding: "8px 12px", textAlign: "center", ...style,
    }}>
      {icon} {label}
    </div>
  );

  // ── The company logo ──
  // Each layout has one spot for it (cardLogo.ts); the size, corner, opacity and white backing are the pro's.
  const logoSpot = logoSpotFor(layout, p.logo?.position);
  const logoMark = (base: number, ink: string, o: { style?: React.CSSProperties; hintStyle?: React.CSSProperties; wide?: number } = {}) => (logoUrl || (p.editor && p.onEditLogo)) ? (
    <CardLogoMark url={logoUrl} settings={p.logo} base={base} spot={logoSpot} alt={company ? `${company} logo` : "Logo"} glowColor={palette.primary}
      onEdit={p.editor ? p.onEditLogo : undefined} ink={ink} {...o} />
  ) : null;
  /** The logo on a line of its own, so nothing can sit under it. */
  const logoRow = (base: number, ink: string, style: React.CSSProperties = {}, hintStyle?: React.CSSProperties) => {
    const mark = logoMark(base, ink, { hintStyle });
    return mark ? <div data-logo-row style={{ display: "flex", lineHeight: 0, ...style }}>{mark}</div> : null;
  };
  const onPhoto: React.CSSProperties = { background: "rgba(5,11,26,0.55)" };

  switch (layout) {
    // ─── Split Pro: slim cover strip, square photo left, text right, full-width buttons ───
    case "split_pro":
      return (
        <div data-template-hero="split_pro" style={{ ...tile, border: `1px solid ${palette.secondary}33` }}>
          {cover({ width: "100%", height: 56 })}
          <div style={{ padding: 16 }}>
            {logoRow(30, strong, { marginBottom: 12 })}
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              {avatar(76, { shape: "square" })}
              <div style={{ minWidth: 0 }}>
                <h1 style={nameStyle(21, strong)}>{displayName}</h1>
                {profession && <p style={subStyle(text)}>{profession}</p>}
                {company && <p style={subStyle(text, 13)}>{company}</p>}
              </div>
            </div>
            {where(text)}
            {p.isAvailable && <div style={{ marginTop: 10, display: "flex" }}>{dutyBadge(palette.primary)}</div>}
            <div style={{ marginTop: 14 }}>{actions()}</div>
          </div>
        </div>
      );

    // ─── Full Photo: the photo fills the top, name in white over a dark fade ───
    case "photo": {
      return (
        <div data-template-hero="photo" style={{ ...tile, boxShadow: theme.shadows.card }}>
          <div style={{ position: "relative", minHeight: 360, display: "flex", flexDirection: "column", justifyContent: logoMark(40, "#FFFFFF") ? "space-between" : "flex-end" }}>
            {cover({ position: "absolute", inset: 0, width: "100%", height: "100%" })}
            {/* From 42% down the fade is at least 62% black, so white text passes AA even on a white photo. The text never starts higher than that. */}
            <div aria-hidden data-photo-fade style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.30) 25%, rgba(0,0,0,0.62) 42%, rgba(0,0,0,0.85) 70%, rgba(0,0,0,0.92) 100%)" }} />
            {/* The logo has the top of the photo to itself, in the flow, so a tall name pushes the card taller rather than up under it. */}
            {logoRow(40, "#FFFFFF", { position: "relative", padding: "14px 14px 0", justifyContent: logoSpot === "left" ? "flex-start" : "flex-end" }, onPhoto)}
            <div data-on-photo style={{ position: "relative", padding: "20px 18px 18px" }}>
              {p.isAvailable && <div data-on-photo style={{ display: "flex", marginBottom: 10 }}>{dutyBadge("#FFFFFF")}</div>}
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {avatar(48, { ring: "#FFFFFF" })}
                <div style={{ minWidth: 0 }}>
                  <h1 style={nameStyle(26, "#FFFFFF")}>{displayName}</h1>
                  {profession && <p style={subStyle("#FFFFFF")}>{profession}</p>}
                </div>
              </div>
              {company && <p style={subStyle("#FFFFFF", 13)}>{company}</p>}
              {where("#FFFFFF")}
            </div>
          </div>
          <div style={{ padding: 16 }}>{actions()}</div>
        </div>
      );
    }

    // ─── Bold Banner: a solid block of the brand colour, big logo, oversized name ───
    case "banner": {
      const bg = palette.primary;
      const on = readableOn(bg);
      return (
        <div data-template-hero="banner" style={{ ...tile, background: bg, padding: "28px 20px 22px" }}>
          {logoUrl ? (
            <div style={{ width: 84, height: 84, borderRadius: 16, background: "#FFFFFF", padding: 8, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
              <LogoImg saved={logoUrl} background="#ffffff" alt="Logo" loading="lazy" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
            </div>
          ) : p.editor ? (
            hint(<ImagePlus size={16} aria-hidden />, "Add your logo", { marginBottom: 18, width: 160 }, on)
          ) : null}
          <h1 style={nameStyle(36, on, 800)}>{displayName}</h1>
          {profession && <p style={{ ...subStyle(on, 16), fontWeight: 600, marginTop: 8 }}>{profession}</p>}
          {company && <p style={subStyle(on, 14)}>{company}</p>}
          {where(on)}
          {p.isAvailable && <div style={{ marginTop: 12, display: "flex" }}>{dutyBadge(on)}</div>}
          <div style={{ marginTop: 18 }}>{actions({ onColor: bg })}</div>
        </div>
      );
    }

    // ─── Minimal: no cover, small photo, left-aligned, text links ───
    case "minimal":
      return (
        <div data-template-hero="minimal" style={{ padding: "12px 0 8px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            {avatar(48)}
            {logoMark(30, strong)}
          </div>
          <h1 style={{ ...nameStyle(26, strong), marginTop: 18 }}>{displayName}</h1>
          {profession && <p style={subStyle(text, 15)}>{profession}</p>}
          {company && <p style={subStyle(text, 14)}>{company}</p>}
          {where(text)}
          {p.isAvailable && <div style={{ marginTop: 12, display: "flex" }}>{dutyBadge(palette.primary)}</div>}
          <div style={{ marginTop: 14 }}>{actions()}</div>
        </div>
      );

    // ─── Booking First: compact hero, then the next open times ───
    case "compact":
      return (
        <div data-template-hero="compact" style={{ ...tile, boxShadow: theme.shadows.card, padding: 16 }}>
          {logoRow(30, strong, { marginBottom: 12 })}
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            {avatar(56)}
            <div style={{ minWidth: 0, flex: 1 }}>
              <h1 style={nameStyle(19, strong)}>{displayName}</h1>
              {profession && <p style={subStyle(text, 13)}>{profession}</p>}
              {company && <p style={subStyle(text, 12)}>{company}</p>}
            </div>
          </div>
          {where(text)}
          {p.bookingOn && (p.slots?.length || p.editor) ? (
            <div data-book-block style={{ marginTop: 14, borderRadius: radii.button, background: `${palette.primary}12`, border: `1px solid ${palette.primary}33`, padding: 14 }}>
              <p style={{ marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0, fontFamily: font(fonts.primary), fontSize: 18, fontWeight: 700, color: strong, display: "flex", alignItems: "center", gap: 8 }}>
                <Calendar size={18} aria-hidden /> Book a time
              </p>
              {p.slots?.length ? (
                <>
                  <p style={{ ...subStyle(text, 12), marginTop: 4 }}>Next open times</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 6, marginTop: 8 }}>
                    {p.slots.slice(0, 3).map((slot) => (
                      <button key={slot} type="button" data-book-slot onClick={p.onBook} style={{
                        minHeight: 44, borderRadius: radii.button, border: `1.5px solid ${strong}`, background: palette.background, color: strong,
                        fontFamily: font(fonts.secondary), fontSize: 14, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                      }}>
                        <Clock size={14} aria-hidden /> {slot}
                      </button>
                    ))}
                  </div>
                  <button type="button" data-book-all onClick={p.onBook} style={{
                    marginTop: 8, width: "100%", minHeight: 46, borderRadius: radii.button, border: "none", background: strong, color: palette.background,
                    fontFamily: font(fonts.buttonFont || fonts.secondary), fontSize: 15, fontWeight: 700, cursor: "pointer",
                  }}>
                    See all times
                  </button>
                </>
              ) : (
                hint(<Clock size={16} aria-hidden />, "Set your hours and your open times show here", { marginTop: 10 })
              )}
            </div>
          ) : null}
          <div style={{ marginTop: 14 }}>{actions()}</div>
        </div>
      );

    // ─── Showcase: three photos of their work up top ───
    case "mosaic": {
      const photos = (p.photos ?? []).filter(Boolean).slice(0, 3);
      const cell: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", display: "block" };
      return (
        <div data-template-hero="mosaic" style={{ ...tile, boxShadow: theme.shadows.card, position: "relative" }}>
          {/* Top corner of the photos; the round photo sits at their bottom edge, well below. */}
          {logoMark(40, "#FFFFFF", { wide: 2, style: { position: "absolute", top: 12, [logoSpot === "left" ? "left" : "right"]: 12, zIndex: 2 }, hintStyle: onPhoto })}
          {photos.length === 3 ? (
            <div data-mosaic style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gridTemplateRows: "1fr 1fr", gap: 3, height: 190 }}>
              <img src={photos[0]} alt="" loading="lazy" style={{ ...cell, gridRow: "1 / span 2" }} />
              <img src={photos[1]} alt="" loading="lazy" style={cell} />
              <img src={photos[2]} alt="" loading="lazy" style={cell} />
            </div>
          ) : (
            <div style={{ position: "relative", height: 190 }}>
              {cover({ width: "100%", height: "100%" })}
              {p.editor && (
                <div style={{ position: "absolute", inset: 12, display: "flex", alignItems: "flex-end" }}>
                  {hint(<ImagePlus size={16} aria-hidden />, "Add 3 photos to your gallery to fill this space", { background: "#FFFFFF", width: "100%" }, "#0B1220")}
                </div>
              )}
            </div>
          )}
          <div style={{ padding: "0 16px 16px" }}>
            <div style={{ marginTop: -30, display: "flex" }}>{avatar(64, { ring: palette.background })}</div>
            <h1 style={{ ...nameStyle(22, strong), marginTop: 10 }}>{displayName}</h1>
            {profession && <p style={subStyle(text)}>{profession}</p>}
            {company && <p style={subStyle(text, 13)}>{company}</p>}
            {where(text)}
            {p.isAvailable && <div style={{ marginTop: 10, display: "flex" }}>{dutyBadge(palette.primary)}</div>}
            <div style={{ marginTop: 14 }}>{actions()}</div>
          </div>
        </div>
      );
    }

    // ─── On Call: on-duty badge up front and one big Call button ───
    case "oncall":
    default: {
      const services = (p.services ?? []).filter(Boolean).slice(0, 4);
      return (
        <div data-template-hero="oncall" style={{ ...tile, border: `1px solid ${palette.secondary}33`, padding: 16 }}>
          {(p.isAvailable || logoMark(30, strong)) && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
              {p.isAvailable ? dutyBadge(palette.primary, true) : <span />}
              {logoMark(30, strong)}
            </div>
          )}
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            {avatar(56)}
            <div style={{ minWidth: 0 }}>
              <h1 style={nameStyle(22, strong, 800)}>{displayName}</h1>
              {profession && <p style={subStyle(text)}>{profession}</p>}
              {company && <p style={subStyle(text, 13)}>{company}</p>}
            </div>
          </div>
          {where(text)}
          <div style={{ marginTop: 14 }}>{actions()}</div>
          {services.length > 0 ? (
            <ul data-short-services style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 6 }}>
              {services.map((sv) => (
                <li key={sv} style={{ fontFamily: font(fonts.secondary), fontSize: 12, fontWeight: 600, color: text, border: `1px solid ${palette.secondary}40`, borderRadius: 9999, padding: "5px 10px" }}>{sv}</li>
              ))}
            </ul>
          ) : p.editor ? (
            hint(<FileText size={16} aria-hidden />, "Add your services and the first few show here", { marginTop: 14 })
          ) : null}
        </div>
      );
    }
  }
}

/** Photos for the Showcase hero, taken from the card's own gallery and projects sections. */
export function templatePhotos(sections: Array<{ id: string; enabled?: boolean; content?: any }>): string[] {
  const out: string[] = [];
  const gallery = sections.find((s) => s.id === "gallery")?.content?.images as { url?: string }[] | undefined;
  for (const img of gallery ?? []) if (img?.url) out.push(img.url);
  const projects = sections.find((s) => s.id === "projects")?.content?.items as { afterImage?: string; beforeImage?: string }[] | undefined;
  for (const pr of projects ?? []) { const u = pr?.afterImage || pr?.beforeImage; if (u) out.push(u); }
  return out;
}

/** The first few service names for the On Call hero, from the card's own services section. */
export function templateServiceNames(sections: Array<{ id: string; content?: any }>): string[] {
  const items = sections.find((s) => s.id === "services")?.content?.items as { name?: string }[] | undefined;
  return (items ?? []).map((i) => (i?.name ?? "").trim()).filter(Boolean);
}

/** Draws the header with the pro's text sizes applied (a scale replaces an old pixel size, so nothing is scaled twice). */
export default function CardTemplateHero(props: Parameters<typeof CardTemplateHeroRaw>[0]) {
  return scaleTextTree(CardTemplateHeroRaw(props), cardTextOf(props.theme.fonts)) as React.ReactElement;
}
CardTemplateHero.textOwn = true;

export function CardActions(props: Parameters<typeof CardActionsRaw>[0]) {
  return scaleTextTree(CardActionsRaw(props), cardTextOf(props.theme.fonts)) as React.ReactElement | null;
}
CardActions.textOwn = true;

export function CardSectionHeading(props: Parameters<typeof CardSectionHeadingRaw>[0]) {
  return scaleTextTree(CardSectionHeadingRaw(props), cardTextOf(props.theme.fonts)) as React.ReactElement | null;
}
CardSectionHeading.textOwn = true;

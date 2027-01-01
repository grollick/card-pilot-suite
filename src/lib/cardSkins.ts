import { fillOn, inkOn } from "@/lib/cardInk";
import { isDarkHex, mixHex, type ResolvedCardTheme } from "@/lib/cardTokens";
import { FORMER_TEMPLATE_PALETTES, templateForLayout } from "@/lib/cardTemplates";
import { textScalesOf } from "@/lib/cardText";
import { stageFor } from "@/modules/card/components/CardTemplateV2";

/**
 * Premium section skins. A Pro or Motion template keeps its own top of the card; its skin draws
 * everything under it (facts, about, services, gallery, reviews, booking, forms, social, footer and
 * the action dock) in one design. Free templates have no skin and keep the standard sections.
 *
 * The two reference skins (Luxe gold, Glass glow) write their reference colours straight into
 * cardSkins.css. Nothing is set from here while a card wears the template's own colours; once the
 * pro picks colours of their own, the values below are worked out from them and checked for AA.
 */

export type SkinId = "luxe" | "glass" | "editorial" | "tiles" | "technical" | "neon";

export const SKINS: Record<SkinId, { name: string; services: "menu" | "tiles"; gallery: "grid" | "swipe"; reviews: "framed" | "card"; days: number }> = {
  luxe: { name: "Luxe gold", services: "menu", gallery: "grid", reviews: "framed", days: 5 },
  glass: { name: "Glass glow", services: "tiles", gallery: "swipe", reviews: "card", days: 4 },
  editorial: { name: "Editorial", services: "menu", gallery: "grid", reviews: "framed", days: 5 },
  tiles: { name: "Tiles", services: "tiles", gallery: "grid", reviews: "card", days: 4 },
  technical: { name: "Technical", services: "menu", gallery: "grid", reviews: "card", days: 5 },
  neon: { name: "Neon", services: "tiles", gallery: "swipe", reviews: "card", days: 4 },
};

/** Which skin each Pro and Motion template wears. A template that is not listed has none. */
export const SKIN_OF_TEMPLATE: Record<string, SkinId> = {
  luxe: "luxe",
  aurora: "glass", holo: "glass", blob: "glass", lava: "glass", water: "glass", snow: "glass",
  magazine: "editorial", story: "editorial", cinematic: "editorial", kinetic: "editorial", tape: "editorial",
  bento: "tiles", live: "tiles", wallet_pass: "tiles", stack: "tiles", before_after: "tiles",
  blueprint: "technical", terminal: "technical", pipeline: "technical", radar: "technical",
  neon: "neon", spark: "neon", brand_studio: "neon",
  // Video heroes: the dark ones wear a dark skin, the light ones a light one (a skin follows the card's background).
  reel: "glass", "video-showcase": "glass", letterbox: "editorial", "video-bubble": "editorial", "video-split": "tiles",
};

export const skinForTemplate = (templateId: string | null | undefined): SkinId | null => (templateId && SKIN_OF_TEMPLATE[templateId]) || null;
export const skinForLayout = (layout: string | null | undefined): SkinId | null => skinForTemplate(templateForLayout(layout)?.id);

/** The two templates whose top of the card is part of the reference design and is drawn in the skin's own classes. */
export const SKIN_HERO_TEMPLATES = ["luxe", "aurora"];

/** Every part a skin draws. Each carries data-skin-section="<id>" on the card. */
export const SKIN_SECTION_IDS = [
  "quick", "facts", "trust", "about", "video_intro", "services", "gallery", "projects", "quote_calculator", "reviews",
  "photo_quote", "booking", "contact", "quote_request", "social", "scan", "footer", "dock",
] as const;

/** Layout words for each section. Never a claim about the pro. */
type Words = Record<string, [kicker: string, heading: string]>;
const WORDS: Record<SkinId, Words> = {
  luxe: {
    trust: ["Credentials", ""],
    about: ["The studio", "About"], services: ["The menu", "Services"], gallery: ["Recent work", "The portfolio"],
    reviews: ["Kind words", ""], booking: ["Reserve a time", "Next openings"], contact: ["Correspondence", "Tell me about the job"],
    photo_quote: ["By photo", "Send a photo, get a quote"], quote_request: ["By request", "Request a quote"], social: ["Elsewhere", "Follow along"], projects: ["Before and after", "The work"],
    quote_calculator: ["Estimate", "Instant quote"], video_intro: ["On film", "Watch"], scan: ["In person", "Scan your card"],
  },
  glass: {
    trust: ["Checked", ""],
    about: ["About", "About me"], services: ["What I do", "Services"], gallery: ["Recent work", "On the job"],
    reviews: ["Reviews", ""], booking: ["Book", "Pick a time"], contact: ["Message", "Get in touch"],
    photo_quote: ["Photo quote", "Send a photo, get a quote"], quote_request: ["Quote", "Get a quote"], social: ["Social", "Find me online"], projects: ["Before and after", "The difference"],
    quote_calculator: ["Estimate", "Instant quote"], video_intro: ["Video", "Watch"], scan: ["In person", "Scan your card"],
  },
  editorial: {
    trust: ["On the record", ""],
    about: ["The profile", "About"], services: ["The list", "Services"], gallery: ["The spread", "Recent work"],
    reviews: ["In their words", ""], booking: ["The calendar", "Pick a time"], contact: ["Write in", "Get in touch"],
    photo_quote: ["In pictures", "Send a photo, get a quote"], quote_request: ["The brief", "Request a quote"], social: ["Follow", "Find me online"], projects: ["Before and after", "The work"],
    quote_calculator: ["The numbers", "Instant quote"], video_intro: ["The reel", "Watch"], scan: ["In person", "Scan your card"],
  },
  tiles: {
    trust: ["Trust", ""],
    about: ["About", "About me"], services: ["Services", "What I do"], gallery: ["Photos", "Recent work"],
    reviews: ["Reviews", ""], booking: ["Booking", "Pick a time"], contact: ["Message", "Get in touch"],
    photo_quote: ["Photo quote", "Send a photo, get a quote"], quote_request: ["Quote", "Get a quote"], social: ["Social", "Find me online"], projects: ["Before and after", "The difference"],
    quote_calculator: ["Estimate", "Instant quote"], video_intro: ["Video", "Watch"], scan: ["In person", "Scan your card"],
  },
  technical: {
    trust: ["Sheet 0 / Verified", ""],
    about: ["Sheet A / Profile", "About"], services: ["Sheet B / Schedule", "Services"], gallery: ["Sheet C / Plates", "Recent work"],
    reviews: ["Notes", ""], booking: ["Sheet D / Calendar", "Pick a time"], contact: ["Sheet E / Enquiry", "Get in touch"],
    photo_quote: ["Site photos", "Send a photo, get a quote"], quote_request: ["Sheet F / Quote", "Request a quote"], social: ["Links", "Find me online"], projects: ["Revisions", "Before and after"],
    quote_calculator: ["Estimate", "Instant quote"], video_intro: ["Reel", "Watch"], scan: ["In person", "Scan your card"],
  },
  neon: {
    trust: ["Verified", ""],
    about: ["About", "About me"], services: ["On the menu", "Services"], gallery: ["Lately", "Recent work"],
    reviews: ["Word on the street", ""], booking: ["Open slots", "Pick a time"], contact: ["Message", "Get in touch"],
    photo_quote: ["Photo quote", "Send a photo, get a quote"], quote_request: ["Quote", "Get a quote"], social: ["Social", "Find me online"], projects: ["Before and after", "The difference"],
    quote_calculator: ["Estimate", "Instant quote"], video_intro: ["Video", "Watch"], scan: ["In person", "Scan your card"],
  },
};
export const skinWords = (skin: SkinId, section: string): [string, string] => WORDS[skin][section] ?? ["", ""];

const ROMAN: Array<[number, string]> = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
/** 1 → I, 4 → IV. Used for the numbered service menu. */
export function roman(n: number): string {
  let out = "";
  for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; }
  return out;
}

export interface SkinFact { id: "area" | "hours" | "opening" | "services"; value: string; unit?: string; label: string }

/** One open day on the booking picker, with its first few open times. */
export interface BookingPick { iso: string; dow: string; day: number; today: boolean; times: string[] }

/**
 * The facts strip. Every entry comes from the pro's real data and is left out when that data is missing:
 * the town they work in, their opening hours, their next real opening, and how many services they list.
 */
export function skinFacts(input: {
  city?: string | null; hours?: string | null; picks?: BookingPick[] | null; serviceCount: number; prefer?: "hours" | "opening";
}): SkinFact[] {
  const out: SkinFact[] = [];
  const city = (input.city ?? "").trim();
  if (city) out.push({ id: "area", value: city, label: "Service area" });
  const first = input.picks?.find((p) => p.times.length);
  const opening: SkinFact | null = first ? (() => {
    const m = /^(\d{1,2}:\d{2})\s*(AM|PM)?$/i.exec(first.times[0].trim());
    return first.today
      ? { id: "opening" as const, value: m ? m[1] : first.times[0], unit: m?.[2]?.toLowerCase(), label: "Next opening" }
      : { id: "opening" as const, value: first.dow.charAt(0) + first.dow.slice(1).toLowerCase(), unit: m ? m[1] : first.times[0], label: "Next opening" };
  })() : null;
  const hoursText = (input.hours ?? "").trim();
  const hours: SkinFact | null = hoursText ? (() => {
    const i = hoursText.indexOf(", ");
    const days = (i === -1 ? hoursText : hoursText.slice(0, i)).replace(/ to /g, "–");
    return { id: "hours" as const, value: days, label: i === -1 ? "Open" : hoursText.slice(i + 2) };
  })() : null;
  const middle = input.prefer === "opening" ? opening ?? hours : hours ?? opening;
  if (middle) out.push(middle);
  if (input.serviceCount > 0) out.push({ id: "services", value: String(input.serviceCount), label: input.serviceCount === 1 ? "Service" : "Services" });
  return out;
}

/** The dock's buttons: the pro's own enabled buttons, main one first, then Book, Call, Quote, Text, Email. Three at most. */
export function dockActions<A extends { id: string; isPrimary?: boolean }>(actions: A[]): A[] {
  const rank = ["book", "call", "quote", "text", "email"];
  const usable = actions.filter((a) => rank.includes(a.id));
  const main = usable.find((a) => a.isPrimary) ?? usable.slice().sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id))[0];
  if (!main) return [];
  return [main, ...usable.filter((a) => a !== main).sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id))].slice(0, 3);
}
export const DOCK_LABEL: Record<string, string> = { book: "Book", call: "Call", quote: "Quote", text: "Text", email: "Email" };

// ── Colours ──

type Palette = ResolvedCardTheme["palette"];
const nudged = (p: Palette): Palette => ({ ...p, primary: fillOn(p.primary).stops[0], accent: fillOn(p.accent || p.primary).stops[0] });
const samePalette = (a: Palette, b: Palette) => (["primary", "secondary", "accent", "background"] as const).every((k) => String(a[k] ?? "").toLowerCase() === String(b[k] ?? "").toLowerCase());

/** The fonts a reference skin is drawn in, loaded with it. */
export const SKIN_FONT_URL: Partial<Record<SkinId, string>> = {
  luxe: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Pinyon+Script&family=Inter:wght@400;500;600;700&display=swap",
  glass: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap",
};

/** True while a card wears its template's own colours, so a template drawn from a reference design shows the reference colours untouched. */
export function wearsTemplateColours(theme: ResolvedCardTheme): boolean {
  const tpl = templateForLayout(theme.header.layout);
  return !!tpl && [tpl.palette, ...(FORMER_TEMPLATE_PALETTES[tpl.id] ?? [])].some((p) => samePalette(theme.palette, nudged(p)));
}

export interface SkinLook {
  skin: SkinId;
  templateId: string;
  /** The card wears the template's own colours, so a reference skin shows its reference colours untouched. */
  exact: boolean;
  tone: "dark" | "light";
  /** The colour behind the whole card. */
  bg: string;
  /** Set on the skin's root: colours (only when worked out), fonts and the pro's text sizes. */
  vars: Record<string, string>;
  /** Every text colour the skin writes with, and the backgrounds it is written on, for the readability check. */
  inks: { on: string[]; text: Record<string, string>; fills: Array<{ background: string[]; color: string }> };
}

const REFERENCE_BG: Partial<Record<SkinId, string>> = { luxe: "#0c0c0e", glass: "#05081a" };

/** The reference colours, as they are written in cardSkins.css, for the readability check. */
const REFERENCE_INKS: Record<"luxe" | "glass", SkinLook["inks"]> = {
  luxe: {
    on: ["#0c0c0e"],
    text: { ink: "#f3ede2", body: "#bfb6a6", muted: "#8f8676", faint: "#857d6f", accent: "#c9b183", accentHi: "#e7d6b4", desc: "#958c7c", label: "#9a917f" },
    fills: [{ background: ["#b8975f", "#f6e7c4", "#c9a96e", "#fff1cf"], color: "#16130e" }],
  },
  glass: {
    on: ["#05081a", "#1a1d2e"],
    text: { ink: "#eef2ff", body: "#cbd5e1", muted: "#94a3b8", faint: "#7f8da3", accent: "#93c5fd", accent2: "#fdba74" },
    fills: [{ background: ["#1d4ed8", "#1e3a8a"], color: "#ffffff" }, { background: ["#f8fafc"], color: "#0b1228" }, { background: ["#2563eb", "#7c3aed", "#c2410c"], color: "#ffffff" }, { background: ["#2563eb", "#1d4ed8"], color: "#ffffff" }],
  },
};

const font = (name: string | undefined, fallback: string) => `'${name || "Inter"}', ${fallback}`;

/** Everything a skin needs to draw a card: which skin, its tone, and its colours worked out from the card's theme. */
export function skinLook(theme: ResolvedCardTheme): SkinLook | null {
  const tpl = templateForLayout(theme.header.layout);
  const skin = skinForTemplate(tpl?.id);
  if (!tpl || !skin) return null;
  const { palette, fonts } = theme;
  const reference = SKIN_HERO_TEMPLATES.includes(tpl.id);
  const exact = reference && [tpl.palette, ...(FORMER_TEMPLATE_PALETTES[tpl.id] ?? [])].some((p) => samePalette(palette, nudged(p)));

  // Fonts: the template's own unless the pro picked theirs. Aurora cards saved before its skin carry its old font.
  const legacyFont = tpl.id === "aurora" && fonts.primary === "Plus Jakarta Sans";
  const display = legacyFont ? "Space Grotesk" : fonts.nameFont || fonts.primary;
  const body = legacyFont ? "Inter" : fonts.secondary;
  const scale = textScalesOf(fonts as any, true);
  const vars: Record<string, string> = {
    "--sk-display": font(display, skin === "luxe" ? "Georgia, serif" : "system-ui, sans-serif"),
    "--sk-heading": font(legacyFont ? "Space Grotesk" : fonts.sectionHeadingFont || display, skin === "luxe" ? "Georgia, serif" : "system-ui, sans-serif"),
    "--sk-text": font(body, "system-ui, sans-serif"),
    "--sk-btn-font": font(fonts.buttonFont || body, "system-ui, sans-serif"),
    "--sk-t": String(scale.text),
    "--sk-b": String(scale.button),
  };

  if (exact) {
    const ref = REFERENCE_INKS[skin as "luxe" | "glass"];
    return { skin, templateId: tpl.id, exact, tone: "dark", bg: REFERENCE_BG[skin]!, vars, inks: ref };
  }

  // Worked out from the card's own colours. The stage is the colour the template's top is drawn on.
  const bg = reference && !isDarkHex(palette.background) ? stageFor(REFERENCE_BG[skin], palette.background) : stageFor(tpl.palette?.background, palette.background);
  const dark = isDarkHex(bg);
  const plain = dark ? "#FFFFFF" : "#0B1220";
  const card = skin === "luxe" || skin === "editorial" || skin === "technical" ? bg : dark ? mixHex(bg, "#FFFFFF", skin === "neon" ? 0.05 : 0.09) : mixHex("#FFFFFF", bg, skin === "tiles" ? 0 : 0.25);
  const on = [bg, card];
  const ink = inkOn(on, { prefer: mixHex(plain, bg, 0.06) });
  const text = inkOn(on, { prefer: mixHex(plain, bg, 0.24) });
  const muted = inkOn(on, { prefer: mixHex(plain, bg, 0.42) });
  const faint = inkOn(on, { prefer: mixHex(plain, bg, 0.5) });
  const accent = inkOn(on, { prefer: palette.primary });
  const accent2 = inkOn(on, { prefer: palette.accent || palette.primary });
  const fill = fillOn(palette.primary);
  const fill2 = fillOn(palette.accent || palette.primary);
  // A filled button must also stand out from the stage it sits on.
  const solid = (f: ReturnType<typeof fillOn>) => (Math.abs(lum(f.stops[0]) - lum(bg)) < 0.08 ? fillOn(accent) : f);
  const main = solid(fill), second = solid(fill2);
  Object.assign(vars, {
    "--sk-bg": bg, "--sk-card": card, "--sk-ink": ink, "--sk-body": text, "--sk-muted": muted, "--sk-faint": faint,
    "--sk-line": mixHex(plain, bg, dark ? 0.86 : 0.88), "--sk-line2": mixHex(plain, bg, dark ? 0.74 : 0.78),
    "--sk-accent": accent, "--sk-accent2": accent2,
    "--sk-fill": main.stops[0], "--sk-on-fill": main.color, "--sk-fill2": second.stops[0], "--sk-on-fill2": second.color,
    "--sk-glow": palette.primary, "--sk-glow2": palette.accent || palette.primary,
    "--sk-bg-rgb": rgb(bg), "--sk-card-rgb": rgb(card), "--sk-ink-rgb": rgb(ink), "--sk-accent-rgb": rgb(accent),
    "--sk-glow-rgb": rgb(accent), "--sk-glow2-rgb": rgb(accent2),
  });
  if (tpl.extraFont) vars["--sk-sign"] = font(tpl.extraFont, "cursive");
  if (skin === "glass") {
    // The reference's blues and oranges give way to the card's own two colours.
    Object.assign(vars, {
      "--au-r1": accent, "--au-r2": mixHex(accent, accent2, 0.5), "--au-r3": accent2, "--au-edge": bg, "--au-fill-lo": mixHex(main.stops[0], "#000000", 0.28),
      "--au-day": main.stops[0], "--au-pick": accent2, "--au-pick-ink": ink, "--au-pick-glow": accent2,
      "--au-book": main.stops[0], "--au-book-ink": main.color, "--au-send": ink, "--au-send-ink": bg,
    });
  }
  if (skin === "luxe") {
    // Foil made from the pro's accent: a light and a deep turn of the same colour.
    const hi = mixHex(accent, "#FFFFFF", 0.62), lo = inkOn(on, { prefer: mixHex(accent, "#000000", 0.18), min: 3 });
    const foilFill = fillOn([lo, hi, accent, hi, lo], { ink: "#16130e" });
    vars["--lx-foil"] = `linear-gradient(100deg, ${lo} 0%, ${hi} 28%, ${accent} 46%, ${hi} 62%, ${lo} 82%, ${hi} 100%)`;
    vars["--lx-foilbg"] = `linear-gradient(100deg, ${foilFill.stops.join(", ")})`;
    vars["--sk-on-fill"] = foilFill.color;
    return { skin, templateId: tpl.id, exact, tone: dark ? "dark" : "light", bg, vars, inks: { on, text: { ink, body: text, muted, faint, accent, lo }, fills: [{ background: foilFill.stops, color: foilFill.color }] } };
  }
  return {
    skin, templateId: tpl.id, exact, tone: dark ? "dark" : "light", bg, vars,
    inks: { on, text: { ink, body: text, muted, faint, accent, accent2 }, fills: [{ background: main.stops, color: main.color }, { background: second.stops, color: second.color }] },
  };
}

function rgb(hex: string): string {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0;
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function lum(hex: string): number {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

/** The theme handed to the standard widgets a skin embeds (quote request, calculator, scan), so their text reads on the skin. */
export function skinEmbedTheme(theme: ResolvedCardTheme, look: SkinLook): ResolvedCardTheme {
  const t = look.inks.text;
  return {
    ...theme,
    palette: { primary: t.accent ?? theme.palette.primary, secondary: t.body ?? theme.palette.secondary, accent: t.accent2 ?? t.accentHi ?? theme.palette.accent, background: look.bg },
    section: { ...theme.section, cardStyle: "plain", surface: undefined } as ResolvedCardTheme["section"],
  };
}

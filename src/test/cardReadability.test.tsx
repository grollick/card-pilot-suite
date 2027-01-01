import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { WHOLE_CARD_TEMPLATES, CARD_TEMPLATES_V2, buildTemplateLook, applyTemplateSections, type WholeCardTemplate } from "@/lib/cardTemplates";
import { resolveThemeFromJson, contrastRatio } from "@/lib/cardTokens";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import { logoSettingsOf } from "@/lib/cardLogo";
import { AA, AA_LARGE, PHOTO_SCRIM, PHOTO_SCRIM_LARGE, backgroundStops, cardInk, fillOn, inkOn, mutedOn, over, photoStops, worstContrast } from "@/lib/cardInk";
import { hasBrokenWord } from "@/lib/wholeWords";
import { SKIN_HERO_TEMPLATES, SKIN_OF_TEMPLATE, skinLook } from "@/lib/cardSkins";

/**
 * The readability audit, as a test. Every template is drawn as the public card and as the editor
 * preview, in the template's own colours and in three palettes a pro could pick (the owner's,
 * a pale one and a near-black one). Every piece of text whose colour and background are set by the
 * card must reach WCAG AA against what is behind it: the worst stop of a gradient, and a see-through
 * surface laid over what is under it. The real-browser version, which also measures text over photos
 * pixel by pixel, is scripts/card-readability-audit/audit.py.
 */

class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
vi.stubGlobal("ResizeObserver", QuietObserver);
vi.stubGlobal("requestIdleCallback", () => 0);

// This test environment throws away gradient backgrounds it cannot parse, and a gradient is exactly what must be
// checked (its worst stop). So the value the card asked for is kept beside the style it was set on.
const askedBackground = new WeakMap<object, Record<string, string>>();
for (const prop of ["background", "backgroundImage", "backgroundColor"]) {
  const proto = CSSStyleDeclaration.prototype as any;
  const d = Object.getOwnPropertyDescriptor(proto, prop);
  if (d?.set) Object.defineProperty(proto, prop, {
    ...d,
    set(v: string) { askedBackground.set(this, { ...(askedBackground.get(this) ?? {}), [prop]: v == null ? "" : String(v) }); d.set!.call(this, v); },
  });
}

const PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };
const PALETTES: Record<string, Record<string, string> | null> = {
  "the template's own colours": null,
  "the owner's palette": { primary: "#85a8f4", accent: "#0ea5e9", secondary: "#C7D2FE", background: "#0C0A1D" },
  "a pale palette": { primary: "#FDE68A", accent: "#FBCFE8", secondary: "#E5E7EB", background: "#FFFBEB" },
  "a near-black palette": { primary: "#1E3A8A", accent: "#3B0764", secondary: "#1F2937", background: "#0A0A0F" },
};
const PROFILE = {
  id: "u1", name: "Example Pro", handle: "example-pro", company: "Example Co", city: "Thunder Bay",
  avatar_url: "https://example.com/me.jpg", phone: "555-0100", email: "pro@example.com", primary_cta: "call",
  style_pack: null, plan: "free", is_on_duty: true, professions: { name: "Plumber", category: "home_trade" },
};
const CTAS = [
  { id: "call", label: "Call", enabled: true, isPrimary: true },
  { id: "text", label: "Text", enabled: true, isPrimary: false },
  { id: "quote", label: "Get a quote", enabled: true, isPrimary: false },
  { id: "book", label: "Book Now", enabled: true, isPrimary: false },
];
const CONTENT: Record<string, any> = {
  hero: { tagline: "Example tagline" },
  about: { text: "Example about text." },
  services: { items: [{ name: "Drain cleaning", description: "Example service", price: "100" }, { name: "Leak repair" }, { name: "Water heaters" }] },
  testimonials: { testimonials: [{ name: "Example Customer", text: "Example review text.", role: "Homeowner" }] },
  gallery: { images: [{ url: "https://example.com/1.jpg", caption: "Example caption" }, { url: "https://example.com/2.jpg" }, { url: "https://example.com/3.jpg" }] },
  projects: { items: [{ title: "Example job", beforeImage: "https://example.com/b.jpg", afterImage: "https://example.com/a.jpg", description: "Example" }] },
  social: { links: [{ platform: "facebook", url: "https://example.com/fb" }] },
  contact: { heading: "Get in touch", description: "Example contact line." },
  quote_calculator: { calcCustomPreset: { id: "x", name: "Example", professions: [], basePrice: 100, basePriceMax: 150, disclaimer: "Example prices.", fields: [
    { id: "size", label: "Job size", type: "select", options: [{ label: "Small", value: "s", priceMin: 50, priceMax: 80 }, { label: "Large", value: "l", priceMin: 200, priceMax: 300 }] },
    { id: "hours", label: "Hours", type: "slider", min: 1, max: 8, step: 1, unit: "h", pricePerUnit: 60, pricePerUnitMax: 80 },
  ] } },
};
const FILLED_SECTIONS = DEFAULT_SECTIONS.map((s) => ({ ...s, enabled: true, content: CONTENT[s.id] ?? (s as any).content }));
const BASE_THEME_JSON = { cover_url: "https://example.com/cover.jpg", logo_url: "https://example.com/logo.png", job_title: "CEO/Founder", cta_config: CTAS };
const HOURS = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: "09:00", end_time: "17:00" }));
const REVIEWS = [
  { id: "r1", reviewer_name: "Sam Example", rating: 5, review_text: "Example review.", created_at: "2026-01-01" },
  { id: "r2", reviewer_name: "Lee Example", rating: 4, review_text: "Example review.", created_at: "2026-01-02" },
];

let publicData: any = null;
vi.mock("@/hooks/useCard", async (orig) => ({ ...(await orig<any>()), usePublicCard: () => ({ data: publicData, isLoading: false, isError: false }) }));
vi.mock("@/hooks/useReviews", async (orig) => ({ ...(await orig<any>()), usePublicReviews: () => ({ data: REVIEWS }) }));
vi.mock("@/hooks/useProjects", async (orig) => ({ ...(await orig<any>()), usePublicProjects: () => ({ data: [] }) }));
vi.mock("@/hooks/useBookings", async (orig) => ({
  ...(await orig<any>()),
  usePublicBookingData: (handle?: string) => ({ data: handle ? { availability: HOURS, existingBookings: [], services: [] } : undefined }),
}));
vi.mock("@/lib/pointerLocks", () => ({ clearPointerLocksSoon: () => {}, clearPointerLocks: () => {} }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = { data: [], error: null, count: 0 };
  const chain: any = new Proxy(function () {}, {
    get: (_t, prop) => (prop === "then" ? (resolve: any) => resolve(answer) : chain),
    apply: () => chain,
  });
  return { supabase: chain };
});

import PublicCard from "@/modules/public/pages/PublicCard";
import CardBuilderPreview from "@/modules/card/components/CardBuilderPreview";

type Look = { id: string; name: string; tpl: WholeCardTemplate | null };
const LOOKS: Look[] = [
  ...[...WHOLE_CARD_TEMPLATES, ...CARD_TEMPLATES_V2].map((tpl) => ({ id: tpl.id, name: tpl.name, tpl })),
  { id: "modern", name: "Modern layout", tpl: null },
];

function cardFor(look: Look, extra: Record<string, any>) {
  const lookJson = look.tpl ? buildTemplateLook(look.tpl, BASE_THEME_JSON, { keepColours: false }) : { cardLayout: "modern" };
  const theme_json: Record<string, any> = { ...BASE_THEME_JSON, ...lookJson, ...extra };
  if (extra.fonts) theme_json.fonts = { ...((lookJson as any).fonts ?? {}), ...extra.fonts };
  const sections = look.tpl ? applyTemplateSections(look.tpl, FILLED_SECTIONS) : FILLED_SECTIONS;
  return { theme_json, sections };
}

function renderPublic(look: Look, extra: Record<string, any>, profile: Record<string, any> = PROFILE) {
  const { theme_json, sections } = cardFor(look, extra);
  publicData = {
    profile, card: { theme_json, sections_json: sections, status: "published" },
    stylePack: null, services: [], hasAvailability: true, availability: HOURS, recentViewCount: 0, isDemo: false,
  };
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/example-pro"]}>
          <Routes><Route path="/:handle" element={<PublicCard />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

function renderPreview(look: Look, extra: Record<string, any>) {
  const { theme_json, sections } = cardFor(look, extra);
  const lg = logoSettingsOf(theme_json);
  const qc = new QueryClient();
  qc.setQueryData(["estimate-duty-status"], { is_on_duty: true });
  return render(
    <QueryClientProvider client={qc}>
      <CardBuilderPreview
        profile={PROFILE}
        previewTheme={resolveThemeFromJson(null, PALETTE, theme_json)}
        currentThemeOverrides={{}}
        sections={sections as any}
        coverUrl={theme_json.cover_url} coverOffsetY={0} coverFlipX={false} coverHeight={144}
        avatarUrl={PROFILE.avatar_url} avatarBgColor="transparent" avatarRotation={0}
        logoUrl={theme_json.logo_url ?? null} logoFrostedBg={lg.frosted} logoPosition={lg.position} logoSize={lg.size} logoOpacity={lg.opacity} logoGlow={lg.glow} logoPadding={4}
        ctaConfig={CTAS as any} ctaIconsOnly={false}
        editName={null} editCompany={null} displayJobTitle="CEO/Founder"
        onAvatarChange={vi.fn()} setEditingSection={vi.fn()}
        cardFrame={theme_json.card_frame === "framed" ? "framed" : "full"}
      />
    </QueryClientProvider>,
  );
}

// ── The audit: every text node against what the card puts behind it ──
const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;
const alphaOf = (c: string): number => {
  const m = /^rgba\(([^)]*)\)$/i.exec(c.trim());
  if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; }
  const h = c.trim();
  if (h[0] === "#" && h.length === 9) return parseInt(h.slice(7), 16) / 255;
  if (h[0] === "#" && h.length === 5) return parseInt(h[4] + h[4], 16) / 255;
  return 1;
};
/** The colours an element paints as its own background, with whether they hide what is under them. null: nothing the test can read. */
function layerOf(el: HTMLElement): { colours: string[]; solid: boolean; photo: boolean } | null {
  const asked = askedBackground.get(el.style) ?? {};
  const raw = [asked.background ?? el.style.background, asked.backgroundColor ?? el.style.backgroundColor, asked.backgroundImage ?? el.style.backgroundImage].filter(Boolean).join(" ");
  if (!raw || /^(none|transparent)$/.test(raw.trim())) return null;
  const colours = (raw.match(COLOUR) ?? []).filter((c) => alphaOf(c) > 0);
  const photo = /url\(/.test(raw);
  if (!colours.length && !photo) return null;
  // An opaque background colour under a see-through pattern (Blueprint's grid) hides everything below it.
  const baseColour = asked.backgroundColor ?? el.style.backgroundColor;
  if (baseColour && !photo && alphaOf(baseColour) >= 0.999 && !/transparent|var\(/.test(baseColour)) {
    const image = ((asked.backgroundImage ?? el.style.backgroundImage ?? "").match(COLOUR) ?? []).filter((c) => alphaOf(c) > 0);
    return { colours: [...new Set([over(baseColour, "#FFFFFF"), ...image.map((c) => over(c, over(baseColour, "#FFFFFF")))])], solid: true, photo };
  }
  return { colours, solid: colours.length > 0 && colours.every((c) => alphaOf(c) >= 0.999) && !/transparent/.test(raw), photo };
}
const usesClassColour = (el: Element) => /(^|\s)(text|bg|from|via|to)-(?!xs|sm|base|lg|xl|\dxl|2xs|center|left|right|justify|\[\d)/.test(el.getAttribute("class") ?? "");
const px = (v: string) => (/^[\d.]+px$/.test(v) ? parseFloat(v) : NaN);

interface Finding { text: string; ratio: number; need: number; ink: string; on: string }
function audit(root: HTMLElement, page: string): { checked: number; failures: Finding[] } {
  const failures: Finding[] = [];
  let checked = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.nodeValue ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = n.parentElement!;
    // Text over a photo (data-on-photo) sits on a scrim sized by PHOTO_SCRIM; the browser audit measures it on real pictures.
    if (el.closest("script,style,noscript,[disabled],[aria-hidden='true'],select,svg,[data-on-photo]")) continue;
    // Text for screen readers only is not drawn.
    if (el.style.clip || el.style.width === "1px" || el.closest(".sr-only")) continue;
    // Ink, size and weight: the nearest ones set on the way up. Text coloured by the app's own classes is the browser audit's job.
    let ink = "", size = NaN, weight = NaN, opacity = 1, unknown = false;
    const layers: Array<{ colours: string[] }> = [];
    let closed = false;
    for (let a: HTMLElement | null = el; a && a !== root.parentElement; a = a.parentElement) {
      if (!ink) { if (a.style.color && a.style.color !== "inherit") ink = a.style.color; else if (usesClassColour(a)) unknown = true; }
      if (Number.isNaN(size) && a.style.fontSize) size = px(a.style.fontSize) || px(a.getAttribute("data-v2-size") ?? "") || 0;
      if (Number.isNaN(weight) && a.style.fontWeight) weight = parseInt(a.style.fontWeight) || (a.style.fontWeight === "bold" ? 700 : 400);
      // Opacity 0 is a fade-in that has not started here (there is no scrolling in this test); the browser audit checks fades finish.
      if (a.style.opacity && parseFloat(a.style.opacity) > 0) opacity *= parseFloat(a.style.opacity);
      if (a.style.webkitTextFillColor === "transparent" || a.style.backgroundClip === "text") unknown = true;
      if (closed) continue;
      const layer = layerOf(a);
      if (!layer) { if (/(^|\s)bg-/.test(a.getAttribute("class") ?? "")) unknown = true; continue; }
      if (layer.photo && !layer.colours.length) { unknown = true; continue; }
      layers.push(layer);
      if (layer.solid) closed = true;
    }
    // Nothing solid set by the card behind this text: it sits on the app's own surfaces, which the browser audit measures.
    if (!closed) continue;
    if (unknown || !ink || /^(transparent|currentcolor)$/i.test(ink) || /var\(/.test(ink) || opacity < 0.05) continue;
    // Lay the see-through layers over the page, lowest first; a gradient contributes each of its stops.
    let bases = [page];
    for (const layer of layers.reverse()) bases = [...new Set(layer.colours.flatMap((c) => bases.map((b) => over(c, b))))].slice(0, 24);
    const a = alphaOf(ink) * opacity;
    const ratio = Math.min(...bases.map((b) => {
      const solidInk = over(ink.replace(/rgba\(([^)]*)\)/i, (_m, p) => `rgb(${p.split(/[\s,/]+/).filter(Boolean).slice(0, 3).join(",")})`), b);
      const shown = a >= 0.999 ? solidInk : over(`rgba(${parseInt(solidInk.slice(1, 3), 16)},${parseInt(solidInk.slice(3, 5), 16)},${parseInt(solidInk.slice(5, 7), 16)},${a})`, b);
      return contrastRatio(shown, b);
    }));
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? AA_LARGE : AA;
    checked++;
    if (ratio < need - 0.005) failures.push({ text: text.slice(0, 40), ratio: Math.round(ratio * 100) / 100, need, ink, on: bases.join(" / ") });
  }
  if (process.env.AUDIT_DUMP && failures.length) require("node:fs").appendFileSync(process.env.AUDIT_DUMP, failures.map((f) => JSON.stringify({ ...f, test: expect.getState().currentTestName })).join("\n") + "\n");
  return { checked, failures };
}
const pageOf = (palette: Record<string, string> | null, look: Look) =>
  palette?.background ?? ((look.tpl ? (buildTemplateLook(look.tpl, BASE_THEME_JSON, { keepColours: false }) as any).palette?.background : null) ?? "#FFFFFF");

describe("the shared ink helper", () => {
  it("picks ink that reads on a solid colour, and on the worst stop of a gradient", () => {
    expect(inkOn("#0C0A1D")).toBe("#FFFFFF");
    expect(inkOn("#FDE68A")).toBe("#0B1220");
    // The owner's button: white on periwinkle-to-blue was about 2.5:1.
    const ownerGradient = ["#85a8f4", "#0ea5e9"];
    expect(worstContrast("#FFFFFF", ownerGradient)).toBeLessThan(3);
    expect(worstContrast(inkOn(ownerGradient), ownerGradient)).toBeGreaterThanOrEqual(AA);
    expect(inkOn("linear-gradient(135deg, #85a8f4, #0ea5e9)")).toBe(inkOn(ownerGradient));
  });

  it("keeps a wanted colour when it reads, and moves it only as far as needed when it does not", () => {
    expect(inkOn("#FFFFFF", { prefer: "#1D4ED8" })).toBe("#1D4ED8");
    const moved = inkOn("#FFFBEB", { prefer: "#FDE68A" });
    expect(moved).not.toBe("#FDE68A");
    expect(contrastRatio(moved, "#FFFBEB")).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(inkOn("#0A0A0F", { prefer: "#1E3A8A" }), "#0A0A0F")).toBeGreaterThanOrEqual(AA);
  });

  it("lays see-through colours over what is under them before judging", () => {
    expect(backgroundStops("#FFFFFF1A", "#0A0A0F")[0]).toBe(over("rgba(255,255,255,0.1)", "#0A0A0F"));
    expect(inkOn("rgba(255,255,255,0.08)", { under: "#0C0A1D" })).toBe("#FFFFFF");
  });

  it("a filled button keeps the pro's colours and gets ink that passes; only an impossible gradient is adjusted", () => {
    const owner = fillOn(["#85a8f4", "#0ea5e9"]);
    expect(owner.stops).toEqual(["#85a8f4", "#0ea5e9"]);
    expect(worstContrast(owner.color, owner.stops)).toBeGreaterThanOrEqual(AA);
    const impossible = fillOn(["#FFFFFF", "#000000"]);
    expect(worstContrast(impossible.color, impossible.stops)).toBeGreaterThanOrEqual(AA);
    expect(impossible.stops.map((x) => x.toLowerCase())).not.toEqual(["#ffffff", "#000000"]);
  });

  it("muted text is quieter than the text it comes from and still passes", () => {
    for (const [ink, bg] of [["#334155", "#FFFFFF"], ["#C7D2FE", "#0C0A1D"], ["#E5E7EB", "#FFFBEB"], ["#1F2937", "#0A0A0F"]] as const) {
      const m = mutedOn(inkOn(bg, { prefer: ink }), bg);
      expect(contrastRatio(m, bg), `${ink} on ${bg}`).toBeGreaterThanOrEqual(AA);
    }
  });

  it("a photo scrim is dark enough for white text on the brightest photo", () => {
    expect(Math.min(...photoStops(PHOTO_SCRIM).map((s) => contrastRatio("#FFFFFF", s)))).toBeGreaterThanOrEqual(AA);
    expect(Math.min(...photoStops(PHOTO_SCRIM_LARGE).map((s) => contrastRatio("#FFFFFF", s)))).toBeGreaterThanOrEqual(AA_LARGE);
  });

  it.each(Object.entries(PALETTES).filter(([, p]) => p))("every card ink passes on %s", (_name, palette) => {
    const ink = cardInk(palette as any);
    const bg = palette!.background;
    for (const key of ["primary", "secondary", "muted", "accent"] as const) expect(contrastRatio(ink[key], bg), key).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(ink.onPrimary, palette!.primary)).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(ink.onAccent, palette!.accent)).toBeGreaterThanOrEqual(AA);
    expect(worstContrast(ink.gradient.color, ink.gradient.stops)).toBeGreaterThanOrEqual(AA);
  });

  it("a word is only called broken when it is drawn on two lines", () => {
    const el = document.createElement("p");
    el.textContent = "CEO/Founder";
    expect(hasBrokenWord(el)).toBe(false);
  });
});

describe.each(Object.entries(PALETTES))("card readability in %s", (_paletteName, palette) => {
  beforeEach(() => cleanup());
  const extra = palette ? { palette } : {};

  it.each(LOOKS.map((l) => [l.name, l] as const))("%s: public card and editor preview", (_n, look) => {
    const pub = audit(renderPublic(look, extra).container, pageOf(palette, look));
    expect(pub.checked, "texts checked on the public card").toBeGreaterThan(10);
    expect(pub.failures, "public card").toEqual([]);
    cleanup();
    if (!look.tpl) return; // the editor preview does not draw the Modern layout
    const pre = audit(renderPreview(look, extra).container, pageOf(palette, look));
    // Luxe and Aurora are drawn whole in their skin's own colours, which are checked in "Premium skins" below.
    expect(pre.checked, "texts checked in the editor preview").toBeGreaterThan(SKIN_HERO_TEMPLATES.includes(look.id) ? -1 : 5);
    expect(pre.failures, "editor preview").toEqual([]);
  });
});

// A Premium skin colours its text in its stylesheet from the values skinLook works out (or, for the two
// reference skins in their own colours, the reference's). Those values are the ones checked here.
describe.each(Object.entries(PALETTES))("Premium skins in %s", (_paletteName, palette) => {
  it.each(CARD_TEMPLATES_V2.filter((t) => SKIN_OF_TEMPLATE[t.id]).map((t) => [t.name, t] as const))("%s: every skin ink reads at AA", (_n, tpl) => {
    const theme = resolveThemeFromJson(null, PALETTE, cardFor({ id: tpl.id, name: tpl.name, tpl }, palette ? { palette } : {}).theme_json);
    const look = skinLook(theme)!;
    expect(look.skin).toBe(SKIN_OF_TEMPLATE[tpl.id]);
    for (const [name, ink] of Object.entries(look.inks.text)) {
      // The deep turn of the foil only ever colours large display type.
      const need = name === "lo" ? AA_LARGE : AA;
      for (const bg of look.inks.on) expect(contrastRatio(ink, bg), `${name} ${ink} on ${bg}`).toBeGreaterThanOrEqual(need);
    }
    for (const fill of look.inks.fills) expect(worstContrast(fill.color, fill.background), `${fill.color} on ${fill.background.join(" / ")}`).toBeGreaterThanOrEqual(AA);
    // The template's own colours on a reference skin are the reference's, untouched.
    if (!palette && SKIN_HERO_TEMPLATES.includes(tpl.id)) expect(look.exact).toBe(true);
    if (palette) expect(look.exact).toBe(false);
  });
});

describe.each([
  ["the largest text size", { fonts: { nameScale: 1.4, textScale: 1.4, buttonScale: 1.4 } }],
  ["the smallest text size", { fonts: { nameScale: 0.8, textScale: 0.8, buttonScale: 0.8 } }],
  ["a thin heading font", { fonts: { primary: "Raleway", nameFontWeight: 300 } }],
] as const)("card readability at %s", (_name, extra) => {
  beforeEach(() => cleanup());
  it.each(LOOKS.map((l) => [l.name, l] as const))("%s", (_n, look) => {
    expect(audit(renderPublic(look, extra as any).container, pageOf(null, look)).failures).toEqual([]);
  });
});

// ── Card frame: full screen by default, Framed only when the pro picked it ──
const WHITE = { primary: "#2563EB", secondary: "#475569", accent: "#C2410C", background: "#FFFFFF" };
const pageEl = (c: HTMLElement) => c.querySelector("[data-card-page]") as HTMLElement;
const shellEl = (c: HTMLElement) => c.querySelector(".card-shell") as HTMLElement;

describe("card frame on the public card", () => {
  beforeEach(() => cleanup());

  it.each(LOOKS.map((l) => [l.name, l] as const))("%s is full screen with nothing saved: no gap, corners or shadow around the card", (_n, look) => {
    const { container } = renderPublic(look, {});
    const page = pageEl(container);
    expect(page.getAttribute("data-frame-mode")).toBe("full");
    expect(page.className).toContain("card-page-full");
    expect(page.className).not.toMatch(/(^|\s)p[xy]?-\d/);
    if (!look.tpl) return; // the full-width layout has no card edge to remove
    const shell = shellEl(container);
    expect(parseFloat(shell.style.borderRadius) || 0).toBe(0);
    expect(shell.style.boxShadow).toBe("none");
    expect(shell.style.maxWidth).toBe("");
  });

  it.each(LOOKS.filter((l) => l.tpl?.dark).map((l) => [l.name, l] as const))("%s: the page is never white in full screen, even with a white background picked", (_n, look) => {
    // On a plan that includes the template, so the card really wears it.
    const page = pageEl(renderPublic(look, { palette: WHITE }, { ...PROFILE, plan: "pro" }).container);
    const stops = backgroundStops(page.style.background || page.style.backgroundColor);
    for (const s of stops) expect(contrastRatio("#FFFFFF", s), `page colour ${s}`).toBeGreaterThanOrEqual(7);
  });

  it.each(LOOKS.map((l) => [l.name, l] as const))("%s keeps today's floating card when Framed is picked, and stays readable", (_n, look) => {
    const { container } = renderPublic(look, { card_frame: "framed" });
    const page = pageEl(container);
    expect(page.getAttribute("data-frame-mode")).toBe("framed");
    expect(page.className).not.toContain("card-page-full");
    expect(page.className).toMatch(/(^|\s)p[xy]?-\d/);
    if (look.tpl) expect(shellEl(container).style.maxWidth).toBe("440px");
    expect(audit(container, pageOf(null, look)).failures).toEqual([]);
  });

  it("the editor preview draws the same frame as the public card", () => {
    const look = LOOKS.find((l) => l.id === "holo")!;
    const full = renderPreview(look, {}).container;
    expect(pageEl(full).getAttribute("data-frame-mode")).toBe("full");
    expect(shellEl(full).style.boxShadow).toBe("none");
    expect(shellEl(full).style.maxWidth).toBe("");
    cleanup();
    const framed = renderPreview(look, { card_frame: "framed" }).container;
    expect(pageEl(framed).getAttribute("data-frame-mode")).toBe("framed");
    expect(shellEl(framed).style.maxWidth).toBe("440px");
  });
});

// ── Found in the editor sweep ──
describe("public card details the editor sweep found", () => {
  beforeEach(() => cleanup());
  const classic = LOOKS.find((l) => l.id === "classic")!;

  it("the contact form can be reached by the pop-up's Ask a Question button", () => {
    for (const look of [classic, LOOKS.find((l) => l.id === "modern")!, LOOKS.find((l) => l.id === "horizon")!]) {
      const { container } = renderPublic(look, {});
      expect(container.querySelector("#contact-form-section"), look.name).not.toBeNull();
      cleanup();
    }
  });

  it("a button font picked in Text settings is used by the buttons the public card draws itself", () => {
    const extra = { fonts: { buttonFont: "Oswald", buttonFontWeight: 500 }, cta_icons_only: false };
    renderPublic(classic, extra);
    const save = Array.from(document.querySelectorAll("button")).find((b) => (b.textContent ?? "").trim() === "Save Contact")!;
    expect(save.style.fontFamily).toContain("Oswald");
  });

  it("no Wallet button on any layout until passes work", () => {
    for (const look of [classic, LOOKS.find((l) => l.id === "modern")!]) {
      const { container } = renderPublic(look, {});
      expect(Array.from(container.querySelectorAll("button")).some((b) => (b.textContent ?? "").trim() === "Wallet"), look.name).toBe(false);
      cleanup();
    }
  });

  it("a framed card leaves room for the bottom action bar on phones", () => {
    expect(pageEl(renderPublic(classic, { card_frame: "framed" }).container).className).toContain("card-page-framed");
  });
});

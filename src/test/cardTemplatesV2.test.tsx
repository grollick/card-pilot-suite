import { describe, it, expect, vi, beforeEach } from "vitest";
import { skinLook } from "@/lib/cardSkins";
import { render, cleanup, fireEvent, screen, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import {
  CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook, applyTemplateSections, pickTemplateLookFields,
  activeWholeTemplateId, getWholeTemplate, hasCustomColours, isProTemplate, suggestedTemplateIdsV2, themeForPlan,
  templateTextOf, withTemplateText, templateSettingsOf, templateSettingsFor, withTemplateSettings, storySlidesOf, walletButtonsFor,
  BRAND_FONT_PAIRS, BRAND_SHAPES, COVER_VIDEO_LIMITS, STORY_MAX_SLIDES, WALLET_PASS_SUPPORT, MOTION_TEMPLATE_IDS, type WholeCardTemplate,
} from "@/lib/cardTemplates";
import { MOTION_LIMITS, particleCount } from "@/modules/card/components/CardMotionCanvas";
import { KINETIC_MAX_SECONDS, typingStep, wholeItems } from "@/modules/card/components/CardTemplateV2Motion";
import { FitName, fittedNameSize, nameWords, NAME_MIN_PX } from "@/modules/card/components/CardTemplateV2Parts";
import fs from "node:fs";
import CardTemplateV2 from "@/modules/card/components/CardTemplateV2";
import { poweredByColor } from "@/modules/card/components/PoweredByFooter";
import TemplateSettingsPanel, { coverVideoProblem, cardAssetPath } from "@/modules/card/components/TemplateSettingsPanel";
import { resolveThemeFromJson, contrastRatio, legibleOn, mixHex } from "@/lib/cardTokens";
import { summariseHours } from "@/hooks/useNextBookingSlots";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import { LOGO_SCALE, TEMPLATE_LOGO, logoPositionsFor, logoSettingsOf, logoSpotFor } from "@/lib/cardLogo";

class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
vi.stubGlobal("ResizeObserver", QuietObserver);
// The card records a view when the browser is idle; in tests that timer would outlive the page.
vi.stubGlobal("requestIdleCallback", () => 0);
// jsdom has no canvas: the Motion templates' particle canvas draws nothing here, as it would in a browser without one.
HTMLCanvasElement.prototype.getContext = (() => null) as any;

// ── One made-up pro's card, used for the public card, the editor preview and the picker ──
const PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };
const PROFILE = {
  id: "u1", name: "Test Pro", handle: "test-pro", company: "Test Plumbing Co", city: "Thunder Bay",
  avatar_url: "https://example.com/me.jpg", phone: "555-0100", email: "pro@example.com", primary_cta: "call",
  style_pack: null, plan: "growth", is_on_duty: true, professions: { name: "Plumber", category: "home_trade" },
};
const CTAS = [
  { id: "call", label: "Call", enabled: true, isPrimary: true },
  { id: "text", label: "Text", enabled: true, isPrimary: false },
  { id: "email", label: "Email", enabled: true, isPrimary: false },
  { id: "quote", label: "Get a quote", enabled: true, isPrimary: false },
  { id: "book", label: "Book a time", enabled: true, isPrimary: false },
];
const CONTENT: Record<string, any> = {
  about: { text: "Leaks and drains, done properly." },
  services: { items: [{ name: "Drain cleaning", price: "$100" }, { name: "Leak repair" }, { name: "Water heaters" }] },
  testimonials: { testimonials: [{ name: "Made-up Customer", text: "Made-up review text." }] },
  gallery: { images: [{ url: "https://example.com/1.jpg" }, { url: "https://example.com/2.jpg" }, { url: "https://example.com/3.jpg" }] },
  projects: { items: [{ title: "Made-up job", beforeImage: "https://example.com/b.jpg", afterImage: "https://example.com/a.jpg" }] },
  social: { links: [{ platform: "facebook", url: "https://example.com/fb" }] },
};
const FILLED = DEFAULT_SECTIONS.map((s) => ({ ...s, content: CONTENT[s.id] }));
const EMPTY = DEFAULT_SECTIONS.map((s) => ({ ...s, content: undefined }));
const BASE_THEME_JSON = { cover_url: "https://example.com/cover.jpg", cta_config: CTAS, scan_to_save: false };
const HOURS = [1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: "07:00", end_time: "18:00" }));

let publicData: any = null;

vi.mock("@/hooks/useCard", async (orig) => ({ ...(await orig<any>()), usePublicCard: () => ({ data: publicData, isLoading: false, isError: false }) }));
vi.mock("@/hooks/useReviews", async (orig) => ({ ...(await orig<any>()), usePublicReviews: () => ({ data: [] }) }));
vi.mock("@/hooks/useProjects", async (orig) => ({ ...(await orig<any>()), usePublicProjects: () => ({ data: [] }) }));
vi.mock("@/hooks/useBookings", async (orig) => ({
  ...(await orig<any>()),
  usePublicBookingData: (handle?: string) => ({ data: handle ? { availability: HOURS, existingBookings: [], services: [] } : undefined }),
  useAvailability: () => ({ data: HOURS }),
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
import { TemplateCarousel, TemplateSlide, type TemplateCardData } from "@/modules/card/components/TemplatePicker";

type Opts = { /** Editor preview only: what a tap on the logo, or on "Add your logo", calls. */ onEditLogo?: () => void; sections?: any[]; themeJson?: Record<string, any>; plan?: string; profile?: Record<string, any>; hasHours?: boolean; /** Text settings chosen after the template was applied. */ fonts?: Record<string, any> };

function cardFor(tpl: WholeCardTemplate, o: Opts = {}) {
  const base = { ...BASE_THEME_JSON, ...(o.themeJson ?? {}) };
  const look = buildTemplateLook(tpl, base, { keepColours: false });
  return { theme_json: { ...base, ...look, ...(o.fonts ? { fonts: { ...look.fonts, ...o.fonts } } : {}) }, sections: applyTemplateSections(tpl, o.sections ?? FILLED) };
}

function renderPublic(tpl: WholeCardTemplate, o: Opts = {}) {
  const { theme_json, sections } = cardFor(tpl, o);
  publicData = {
    profile: { ...PROFILE, ...(o.profile ?? {}), ...(o.plan ? { plan: o.plan } : {}) }, card: { theme_json, sections_json: sections, status: "published" },
    stylePack: null, services: [], hasAvailability: o.hasHours !== false, availability: o.hasHours !== false ? HOURS : [], recentViewCount: 0, isDemo: false,
  };
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/test-pro"]}>
          <Routes><Route path="/:handle" element={<PublicCard />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  ).container;
}

function renderPreview(tpl: WholeCardTemplate, o: Opts = {}) {
  const { theme_json, sections } = cardFor(tpl, o);
  const profile = { ...PROFILE, ...(o.profile ?? {}) };
  const qc = new QueryClient();
  qc.setQueryData(["estimate-duty-status"], { is_on_duty: true });
  return render(
    <QueryClientProvider client={qc}>
      <CardBuilderPreview
        profile={profile}
        previewTheme={resolveThemeFromJson(null, PALETTE, theme_json)}
        currentThemeOverrides={{}}
        sections={sections as any}
        coverUrl={theme_json.cover_url ?? null} coverOffsetY={0} coverFlipX={false} coverHeight={144}
        avatarUrl={profile.avatar_url} avatarBgColor="transparent" avatarRotation={0}
        logoUrl={(theme_json as any).logo_url ?? null} logoFrostedBg={logoSettingsOf(theme_json).frosted} logoPosition={logoSettingsOf(theme_json).position}
        logoSize={logoSettingsOf(theme_json).size} logoOpacity={logoSettingsOf(theme_json).opacity} logoGlow={logoSettingsOf(theme_json).glow} logoPadding={4}
        onEditLogo={o.onEditLogo}
        ctaConfig={CTAS} ctaIconsOnly={false}
        editName={null} editCompany={null} displayJobTitle="Plumber"
        onAvatarChange={vi.fn()} setEditingSection={vi.fn()}
        templateText={templateTextOf(theme_json, tpl.id)}
        templateSettings={templateSettingsFor(theme_json, tpl.id)}
        socialIconsOnly={(theme_json as any).social_icons_only !== false}
        socialBtnColor={(theme_json as any).social_btn_color ?? ""}
        socialBtnStyle={(theme_json as any).social_btn_style ?? "auto"}
      />
    </QueryClientProvider>,
  ).container;
}

/** The top of the card as markup, without what only the editor adds (click-to-edit) and without the photo tiles' wrappers. */
function topMarkup(root: HTMLElement): string | null {
  const top = root.querySelector("[data-v2-top]")?.cloneNode(true) as HTMLElement | undefined;
  if (!top) return null;
  top.querySelectorAll("[data-card-section]").forEach((n) => { for (const a of ["role", "tabindex", "aria-label", "class"]) n.removeAttribute(a); });
  top.querySelectorAll("[data-v2-photos]").forEach((n) => { n.innerHTML = ""; });
  // Notes the editor always shows about things the public card never does (Google reviews, wallet buttons), and the story's auto-advance.
  top.querySelectorAll("[data-editor-note]").forEach((n) => n.remove());
  top.querySelectorAll("[data-v2-auto]").forEach((n) => n.removeAttribute("data-v2-auto"));
  return top.outerHTML;
}
const list = (root: HTMLElement, sel: string, attr: string) => [...root.querySelectorAll(sel)].map((n) => n.getAttribute(attr)!);
const named = (ts: WholeCardTemplate[]) => ts.map((t) => [t.name, t] as const);
const tplOf = (id: string) => getWholeTemplate(id)!;
const ALL_TEMPLATES = [...CARD_TEMPLATES_V2, ...WHOLE_CARD_TEMPLATES];

describe("template set two", () => {
  it("has the eight free, seventeen Pro and twelve Motion templates, each with its own layout", () => {
    const names = (pro: boolean) => CARD_TEMPLATES_V2.filter((t) => isProTemplate(t) === pro && t.kind !== "motion").map((t) => t.name);
    const motion = CARD_TEMPLATES_V2.filter((t) => t.kind === "motion");
    expect(motion.map((t) => t.name)).toEqual(["Water", "Kinetic", "Tape", "Blob", "Stack", "Snow", "Spark", "Pipeline", "Terminal", "Holo", "Lava Lamp", "Radar"]);
    expect(motion.map((t) => t.id)).toEqual([...MOTION_TEMPLATE_IDS]);
    // Every Motion template is Pro.
    expect(motion.every(isProTemplate)).toBe(true);
    expect(names(false)).toEqual(["Horizon", "Panel", "Float", "Backdrop", "Ledger", "Storefront", "Work Truck", "Portfolio"]);
    expect(names(true)).toEqual(["Luxe", "Aurora", "Magazine", "Bento", "Blueprint", "Neon", "Cinematic", "Reel", "Split Screen", "Video Bubble", "Letterbox", "Showcase Wall", "Before and After", "Brand Studio", "Live", "Story", "Wallet Pass"]);
    expect(new Set(CARD_TEMPLATES_V2.map((t) => t.tokens.header.layout)).size).toBe(37);
    for (const t of CARD_TEMPLATES_V2) {
      expect(t.tokens.header.layout).toBe(`v2_${t.id}`);
      // Every Pro template names the free template a card falls back to.
      if (isProTemplate(t)) expect(isProTemplate(tplOf(t.fallbackId!))).toBe(false);
      // Wording a template starts with is layout words only; anything else comes from the pro's own card or stays empty.
      for (const f of t.textFields ?? []) expect(Boolean(f.fallback) && Boolean(f.from)).toBe(false);
    }
    // The first set is still there for cards already wearing one.
    expect(WHOLE_CARD_TEMPLATES).toHaveLength(8);
    expect(getWholeTemplate("classic")?.name).toBe("Classic");
  });

  it("no template uses green, and body text reads at AA on its background", () => {
    const green = (hex: string) => { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return g > r + 30 && g > b + 30; };
    for (const t of CARD_TEMPLATES_V2) {
      for (const c of Object.values(t.palette)) expect(green(c)).toBe(false);
      expect(contrastRatio(t.palette.secondary, t.palette.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(legibleOn(t.palette.primary, t.palette.background), t.palette.background)).toBeGreaterThanOrEqual(4.5);
    }
    // Backdrop and Magazine: where white text starts, the fade over the photo is at least 88% dark, so it reads even on a white photo.
    for (const id of ["backdrop", "magazine"]) {
      expect(contrastRatio("#FFFFFF", mixHex("#FFFFFF", tplOf(id).palette.background, 0.88))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("the public card matches the editor preview", () => {
  beforeEach(() => cleanup());

  // The pro has filled in the two fields that are prompts in the editor only (covered by their own tests below).
  const WORDING = { themeJson: { template_text: { work_truck: { tagline: "Thunder Bay and area" }, blueprint: { license: "TEST-0001" } }, template_settings: { cinematic: { video_url: "https://example.com/clip.mp4" } }, video: { cover: { url: "https://example.com/clip.mp4", label: "Sink swap", seconds: 18 }, clips: [] } } };

  it.each(named(CARD_TEMPLATES_V2))("%s", (_n, tpl) => {
    const pub = renderPublic(tpl, WORDING);
    const pubTop = topMarkup(pub);
    const pubPhotos = list(pub, "[data-v2-photos]", "data-v2-photos");
    const pubSlots = list(pub, "[data-card-slot]", "data-card-slot");
    const pubText = pub.querySelector("[data-v2-top]")!.textContent!;
    cleanup();

    const pre = renderPreview(tpl, WORDING);
    expect(pubTop).toContain(`data-v2-top="${tpl.id}"`);
    expect(topMarkup(pre)).toBe(pubTop);
    expect(list(pre, "[data-v2-photos]", "data-v2-photos")).toEqual(pubPhotos);
    expect(pre.querySelector("[data-editor-hint]")).toBeNull();

    // The mockups' labels and made-up details never reach a real card.
    expect(pubText).not.toMatch(/Example|\bPRO\b|Dan Ortiz|555|since 20|Est\. |No guzzl\.pro badge|across town|Google/);
    expect(pubText).not.toMatch(/No\. 001|Seasonal|Winter ready|Fast response|Licensed|insured|Groovy|40 km|half a day|free quotes/i);
    // Video Bubble greets by first name, as its reference does; every other template prints the whole name.
    expect(pubText).toContain(tpl.id === "video-bubble" ? "Hi, I'm Test." : "Test Pro");

    // Buttons are at least 44px tall.
    for (const b of pub.querySelectorAll<HTMLElement>("[data-v2-top] button")) {
      const h = parseInt(b.style.height || b.style.minHeight || "0", 10);
      expect(h).toBeGreaterThanOrEqual(44);
    }

    // Sections the template draws itself are in the top, once; the rest follow in the template's order in both places.
    const owned = tpl.owns ?? [];
    for (const id of owned) expect(pubSlots).not.toContain(id);
    // Enabled sections the template does not own follow in the pro's saved order.
    const ordered = applyTemplateSections(tpl, FILLED);
    const below = ordered.filter((s) => s.enabled && s.id !== "hero" && !owned.includes(s.id)).map((s) => s.id);
    const preBelow = list(pre, "[data-card-section]", "data-card-section").filter((id) => !pre.querySelector(`[data-v2-top] [data-card-section="${id}"]`));
    expect(preBelow).toEqual(below);
    const shared = below.filter((id) => pubSlots.includes(id));
    expect(pubSlots.filter((id) => shared.includes(id))).toEqual(shared);
  });
});

describe("a card with nothing filled in yet", () => {
  beforeEach(() => cleanup());

  it.each(named(CARD_TEMPLATES_V2))("%s: hints in the editor only, nothing empty on the public card", (_n, tpl) => {
    const o: Opts = { sections: EMPTY, themeJson: { cover_url: undefined }, profile: { avatar_url: null, company: null, city: null }, hasHours: false };
    const pub = renderPublic(tpl, o);
    const top = pub.querySelector("[data-v2-top]")!;
    expect(top).not.toBeNull();
    expect(pub.querySelector("[data-editor-hint]")).toBeNull();
    // Video Bubble greets by first name; every other template prints the whole name.
    expect(pub.querySelector("h1")?.textContent).toContain(tpl.id === "video-bubble" ? "Hi, I'm Test." : "Test Pro");
    // No empty section, no empty heading, no placeholder wording.
    expect(top.querySelector("[data-card-section]")).toBeNull();
    expect(top.textContent).not.toMatch(/Add your|Add a |Add photos|Set your|license/i);
    const shown = list(pub, "[data-card-slot]", "data-card-slot");
    for (const id of ["gallery", "projects", "services", "testimonials", "booking", "quote_calculator", "social"]) expect(shown).not.toContain(id);
    cleanup();

    const pre = renderPreview(tpl, o);
    // Every section the template draws itself is there to click on, with a friendly hint.
    for (const id of tpl.owns ?? []) {
      if (id === "booking") continue;
      const part = pre.querySelector(`[data-v2-top] [data-card-section="${id}"]`);
      expect(part, `${tpl.id}/${id}`).not.toBeNull();
      expect(part!.querySelector("[data-editor-hint]"), `${tpl.id}/${id} hint`).not.toBeNull();
    }
  });
});

describe("section state and Social links", () => {
  beforeEach(() => cleanup());

  it.each(named(ALL_TEMPLATES))("%s keeps Social on with its links and renders it publicly and in the editor", (_n, tpl) => {
    const withSocial = FILLED.map((s) => s.id === "social" ? { ...s, enabled: true } : s);
    const next = applyTemplateSections(tpl, withSocial);
    expect(next.find((s) => s.id === "social")?.enabled).toBe(true);
    expect(next.find((s) => s.id === "social")?.content).toEqual(CONTENT.social);

    const pub = renderPublic(tpl, { sections: withSocial });
    expect(pub.querySelectorAll("[data-social-link]")).toHaveLength(1);
    expect(pub.querySelector("[data-social-link]")?.getAttribute("href")).toBe("https://example.com/fb");
    cleanup();

    const pre = renderPreview(tpl, { sections: withSocial });
    expect(pre.querySelectorAll("[data-social-link]")).toHaveLength(1);
    expect(pre.querySelector("[data-editor-hint]")?.textContent || "").not.toContain("Add social links");
  });

  it("keeps every unlisted section's on/off state and content, for all 45 templates", () => {
    for (const tpl of ALL_TEMPLATES) {
      for (const id of ["social", "projects", "quote_calculator", "quote_request"]) {
        for (const enabled of [true, false]) {
          const sections = FILLED.map((s) => s.id === id ? { ...s, enabled } : s);
          const next = applyTemplateSections(tpl, sections);
          const result = next.find((s) => s.id === id)!;
          const listed = tpl.sectionOrder.includes(id);
          expect(result.enabled, `${tpl.id}/${id}/${enabled}`).toBe(enabled || listed);
          expect(result.content, `${tpl.id}/${id} content`).toEqual(sections.find((s) => s.id === id)?.content);
          if (!listed) expect(result.enabled, `${tpl.id}/${id} must keep its state`).toBe(enabled);
        }
      }
      const wanted = new Set(["hero", ...tpl.sectionOrder]);
      const originalUnlisted = FILLED.filter((s) => !wanted.has(s.id)).map((s) => s.id);
      const nextUnlisted = applyTemplateSections(tpl, FILLED).filter((s) => !wanted.has(s.id)).map((s) => s.id);
      expect(nextUnlisted, `${tpl.id} unlisted order`).toEqual(originalUnlisted);
    }
  });

  it("shows an empty Social hint only in the editor", () => {
    for (const id of ["horizon", "backdrop", "classic"]) {
      const tpl = tplOf(id);
      const sections = FILLED.map((s) => s.id === "social" ? { ...s, enabled: true, content: { links: [] } } : s);
      const pub = renderPublic(tpl, { sections });
      expect(pub.querySelector("[data-social-link]"), `${id} public empty Social`).toBeNull();
      expect(pub.querySelector("[data-card-slot='social']"), `${id} public empty slot`).toBeNull();
      cleanup();
      const pre = renderPreview(tpl, { sections });
      expect(pre.textContent, `${id} editor empty Social`).toContain("Add social links");
      cleanup();
    }
  });

  it("uses the saved Social style settings in both views", () => {
    const sections = FILLED.map((s) => s.id === "social" ? { ...s, enabled: true } : s);
    const themeJson = { social_icons_only: false, social_btn_style: "outline", social_btn_color: "#123456" };
    const pub = renderPublic(tplOf("horizon"), { sections, themeJson });
    const publicLink = pub.querySelector<HTMLElement>("[data-social-link]")!;
    expect(publicLink.textContent).toContain("facebook");
    expect(publicLink.style.border).toContain("2px");
    expect(publicLink.style.minHeight).toBe("44px");
    cleanup();
    const pre = renderPreview(tplOf("horizon"), { sections, themeJson });
    const previewLink = pre.querySelector<HTMLElement>("[data-social-link]")!;
    expect(previewLink.textContent).toContain("facebook");
    expect(previewLink.style.border).toContain("2px");
    expect(previewLink.style.minHeight).toBe("44px");
  });
});

describe("applying a template", () => {
  it.each(named(CARD_TEMPLATES_V2))("%s never deletes content, and Undo puts the old look back", (_n, tpl) => {
    const next = applyTemplateSections(tpl, FILLED);
    for (const s of FILLED) expect(next.find((n) => n.id === s.id)?.content).toEqual(s.content);
    const wanted = new Set(["hero", ...tpl.sectionOrder]);
    const expectedEnabled = [
      "hero", ...tpl.sectionOrder,
      ...FILLED.filter((s) => !wanted.has(s.id) && s.enabled).map((s) => s.id),
    ];
    expect(next.filter((s) => s.enabled).map((s) => s.id)).toEqual(expectedEnabled);
    // Booking is never switched off by a template, and never switched on by one that does not place it.
    const off = applyTemplateSections(tpl, FILLED.map((s) => (s.id === "booking" ? { ...s, enabled: false } : s)));
    expect(off.find((s) => s.id === "booking")!.enabled).toBe(tpl.sectionOrder.includes("booking"));

    const before = { cover_url: "c", cta_config: CTAS, job_title: "Plumber", template_text: { magazine: { masthead: "MINE" } }, palette: { primary: "#111111" }, tokens: { header: { layout: "cover", avatarBannerText: "Hi" } } };
    const after = { ...before, ...buildTemplateLook(tpl, before, { keepColours: false }) };
    expect(after.cover_url).toBe("c");
    expect(after.cta_config).toBe(CTAS);
    expect(after.template_text).toBe(before.template_text);
    expect(after.tokens.header.avatarBannerText).toBe("Hi");
    expect(activeWholeTemplateId(after)).toBe(tpl.id);
    expect({ ...after, ...pickTemplateLookFields(before) }).toEqual({ ...before, cardLayout: undefined, template_id: undefined, style_preset_id: undefined });
  });

  it("Keep my colours: light templates take the pro's palette, dark ones keep their background and stay readable", () => {
    const mine = { palette: { primary: "#7a1f1f", secondary: "#222222", accent: "#c2410c", background: "#ffffff" } };
    expect(hasCustomColours(mine)).toBe(true);
    for (const t of CARD_TEMPLATES_V2) expect(hasCustomColours({ palette: t.palette })).toBe(false);
    expect(buildTemplateLook(tplOf("horizon"), mine, { keepColours: true }).palette).toEqual(mine.palette);
    const dark = buildTemplateLook(tplOf("work_truck"), mine, { keepColours: true }).palette;
    expect(dark.background).toBe(tplOf("work_truck").palette.background);
    expect(dark.accent).toBe("#c2410c");
    expect(contrastRatio(dark.primary, dark.background)).toBeGreaterThanOrEqual(4.5);
  });

  it("suggests two free templates for the pro's trade", () => {
    expect(suggestedTemplateIdsV2("Plumber")).toEqual(["work_truck", "storefront"]);
    expect(suggestedTemplateIdsV2("Barber")[0]).toBe("storefront");
    expect(suggestedTemplateIdsV2("Snow Removal")[0]).toBe("work_truck");
    for (const trade of ["Plumber", "Barber", "Realtor", "Landscaper", "Something Else", ""]) {
      const ids = suggestedTemplateIdsV2(trade);
      expect(new Set(ids).size).toBe(2);
      for (const id of ids) expect(isProTemplate(tplOf(id))).toBe(false);
    }
  });

  it("template wording is saved per template inside theme_json and shows on both cards", () => {
    const one = { template_text: withTemplateText({}, "work_truck", "tagline", "Thunder Bay and area") };
    const two = { template_text: withTemplateText(one, "blueprint", "license", "TEST-0001") };
    expect(two.template_text).toEqual({ work_truck: { tagline: "Thunder Bay and area" }, blueprint: { license: "TEST-0001" } });
    expect(templateTextOf(two, "work_truck")).toEqual({ tagline: "Thunder Bay and area" });
    expect(templateTextOf(two, "neon")).toEqual({});

    const pub = renderPublic(tplOf("work_truck"), { themeJson: two });
    expect(pub.querySelector("[data-v2-top]")!.textContent).toContain("Thunder Bay and area");
    cleanup();
    expect(renderPreview(tplOf("work_truck"), { themeJson: two }).querySelector("[data-v2-top]")!.textContent).toContain("Thunder Bay and area");
    cleanup();
  });

  it("Blueprint's license box: a prompt in the editor only, hidden on the public card until filled", () => {
    const bp = tplOf("blueprint");
    expect(renderPublic(bp).textContent).not.toMatch(/license/i);
    cleanup();
    expect(renderPreview(bp).querySelector("[data-v2-top]")!.textContent).toContain("Add your license number");
    cleanup();
    const filled = { template_text: { blueprint: { license: "TEST-0001" } } };
    const pub = renderPublic(bp, { themeJson: filled });
    expect(pub.querySelector("[data-v2-top]")!.textContent).toContain("License no.");
    expect(pub.querySelector("[data-v2-top]")!.textContent).toContain("TEST-0001");
    cleanup();
  });

  it("opening hours are written out from the pro's real hours", () => {
    expect(summariseHours(HOURS)).toBe("Mon to Sat, 7 am to 6 pm");
    expect(summariseHours([])).toBeNull();
    expect(summariseHours([{ day_of_week: 2, start_time: "09:30", end_time: "17:00" }])).toBe("Tue, 9:30 am to 5 pm");
  });
});

describe("Pro templates", () => {
  beforeEach(() => cleanup());

  it("a card on a plan without Pro shows the closest free template, and nothing saved changes", () => {
    for (const tpl of CARD_TEMPLATES_V2.filter(isProTemplate)) {
      const saved = cardFor(tpl).theme_json;
      const copy = JSON.parse(JSON.stringify(saved));
      expect(themeForPlan(saved, true)).toBe(saved);
      const shown = themeForPlan(saved, false);
      expect(shown.tokens.header.layout).toBe(`v2_${tpl.fallbackId}`);
      expect(shown.cover_url).toBe(saved.cover_url);
      expect(saved).toEqual(copy);
    }
    // A free template is left alone on every plan.
    const free = cardFor(tplOf("horizon")).theme_json;
    expect(themeForPlan(free, false)).toBe(free);

    const pub = renderPublic(tplOf("neon"), { plan: "free" });
    expect(pub.querySelector("[data-v2-top]")!.getAttribute("data-v2-top")).toBe("backdrop");
    expect(pub.querySelector("h1")?.textContent).toBe("Test Pro");
    cleanup();
    expect(renderPublic(tplOf("neon"), { plan: "growth" }).querySelector("[data-v2-top]")!.getAttribute("data-v2-top")).toBe("neon");
    cleanup();
    // A card that is not told the plan shows the saved template rather than guessing.
    expect(renderPublic(tplOf("neon"), { profile: { plan: undefined } }).querySelector("[data-v2-top]")!.getAttribute("data-v2-top")).toBe("neon");
  });
});

describe("the carousel picker", () => {
  beforeEach(() => { cleanup(); localStorage.clear(); });
  const data: TemplateCardData = {
    name: "Test Pro", profession: "Plumber", company: "Test Plumbing Co", city: "Thunder Bay",
    avatarUrl: PROFILE.avatar_url, coverUrl: BASE_THEME_JSON.cover_url, logoUrl: null,
    actions: CTAS, iconsOnly: false, sections: FILLED, themeJson: BASE_THEME_JSON, packTokens: null, basePalette: PALETTE,
  };
  const show = (hasPro: boolean, onApply = vi.fn(), onPreview = vi.fn()) => {
    render(<TemplateCarousel data={data} activeId={null} suggestedIds={["work_truck", "storefront"]} keepColours={false} onKeepColoursChange={vi.fn()} hasPro={hasPro} onApply={onApply} onPreview={onPreview} />);
    return { onApply, onPreview };
  };
  const centre = () => document.querySelector("[data-centre]")!.getAttribute("data-template-slide");

  it("moves with the arrow keys and buttons, draws only the nearby slides from the pro's own card, and previews the middle one", () => {
    const { onApply, onPreview } = show(true);
    expect(screen.getByText("Pick a look. You can change the words, photos and colours anytime.")).toBeTruthy();
    const first = centre();
    // Until the pro moves the carousel, the big card keeps showing their own card.
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(document.querySelectorAll("[data-template-thumb]").length).toBeLessThanOrEqual(5);
    expect(document.querySelector("[data-centre] [data-v2-top]")!.textContent).toContain("Test Pro");

    const box = document.querySelector("[data-template-carousel]")!;
    fireEvent.keyDown(box, { key: "ArrowRight" });
    expect(centre()).not.toBe(first);
    expect(onPreview).toHaveBeenLastCalledWith(centre());
    fireEvent.keyDown(box, { key: "ArrowLeft" });
    expect(centre()).toBe(first);
    fireEvent.click(screen.getByRole("button", { name: "Next template" }));
    expect(centre()).not.toBe(first);

    fireEvent.click(screen.getByRole("button", { name: "Use this template" }));
    expect(onApply).toHaveBeenCalledWith(centre());
  });

  it("filters by Free, Pro and Motion, badges Motion slides, and locks Pro and Motion on the Free plan", () => {
    show(false);
    fireEvent.click(screen.getByRole("button", { name: "Motion" }));
    expect(tplOf(centre()!).kind).toBe("motion");
    // The Pro and Motion labels sit beside the template's name, never on the slide.
    expect(document.querySelector("[data-template-name] [data-template-motion]")!.textContent).toContain("Motion");
    expect(document.querySelector("[data-template-name] [data-template-pro]")!.textContent).toContain("Pro");
    expect(document.querySelector("[data-template-slide] [data-template-motion], [data-template-slide] [data-template-pro]")).toBeNull();
    expect(screen.getByRole("button", { name: "Unlock with Pro" })).toBeTruthy();
    // Only the middle slide moves; the slides beside it are still pictures.
    expect(document.querySelector("[data-centre] [data-v2-top]")!.hasAttribute("data-v2-still")).toBe(false);
    const sides = [...document.querySelectorAll("[data-template-slide]:not([data-centre]) [data-v2-top]")];
    expect(sides.length).toBeGreaterThan(0);
    for (const side of sides) expect(side.hasAttribute("data-v2-still")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Pro" }));
    expect(isProTemplate(tplOf(centre()!))).toBe(true);
    expect(screen.getByRole("button", { name: "Unlock with Pro" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Free" }));
    expect(isProTemplate(tplOf(centre()!))).toBe(false);
    expect(screen.getByRole("button", { name: "Use this template" })).toBeTruthy();
  });

  it("turns by itself every four seconds until touched, then stops for good", () => {
    vi.useFakeTimers();
    try {
      show(true);
      const first = centre();
      act(() => { vi.advanceTimersByTime(4100); });
      const second = centre();
      expect(second).not.toBe(first);
      fireEvent.keyDown(document.querySelector("[data-template-carousel]")!, { key: "ArrowRight" });
      const third = centre();
      act(() => { vi.advanceTimersByTime(20000); });
      expect(centre()).toBe(third);
      // Opened again later: still not turning.
      cleanup();
      show(true);
      const again = centre();
      act(() => { vi.advanceTimersByTime(20000); });
      expect(centre()).toBe(again);
    } finally { vi.useRealTimers(); }
  });
});

// ════════ Batch 2: the six Pro templates with a feature of their own ════════

function renderTop(id: string, props: Record<string, any> = {}, o: Opts = {}) {
  const tpl = tplOf(id);
  const { theme_json, sections } = cardFor(tpl, o);
  return render(
    <CardTemplateV2
      theme={resolveThemeFromJson(null, PALETTE, theme_json)}
      name="Test Pro" profession="Plumber" company="Test Plumbing Co" city="Thunder Bay"
      avatarUrl="https://example.com/me.jpg" coverUrl="https://example.com/cover.jpg"
      actions={CTAS} sections={sections}
      text={templateTextOf(theme_json, id)} settings={templateSettingsFor(theme_json, id)}
      {...props}
    />,
  ).container;
}
const PAIRS = [
  { title: "Made-up job one", beforeImage: "https://example.com/b1.jpg", afterImage: "https://example.com/a1.jpg" },
  { title: "Made-up job two", beforeImage: "https://example.com/b2.jpg", afterImage: "https://example.com/a2.jpg" },
  { title: "No before photo", afterImage: "https://example.com/a3.jpg" },
];
const withProjects = (items: any[]) => FILLED.map((s) => (s.id === "projects" ? { ...s, content: { items } } : s));
const VIDEO = { themeJson: { template_settings: { cinematic: { video_url: "https://example.com/clip.mp4" } } } };

describe("batch 2 templates", () => {
  beforeEach(() => cleanup());

  it("all six are Pro, keep their settings per template inside theme_json, and never lose another template's", () => {
    for (const id of ["cinematic", "before_after", "brand_studio", "live", "story", "wallet_pass"]) expect(isProTemplate(tplOf(id))).toBe(true);
    const json = { template_settings: { story: { slides: [{ id: "book" }] } } };
    const next = withTemplateSettings(json, "cinematic", { video_url: "https://example.com/v.mp4" });
    expect(next).toEqual({ story: { slides: [{ id: "book" }] }, cinematic: { video_url: "https://example.com/v.mp4" } });
    expect(templateSettingsOf({ template_settings: next }, "cinematic").video_url).toBe("https://example.com/v.mp4");
    expect(templateSettingsOf(null, "cinematic")).toEqual({});
    // Applying another template leaves the settings alone.
    const after = { ...json, ...buildTemplateLook(tplOf("horizon"), json, { keepColours: false }) };
    expect(after.template_settings).toBe(json.template_settings);
  });

  describe("Cinematic", () => {
    it("plays the pro's video silently over the cover photo, and shows the Watch row only when there is a video", () => {
      const withVideo = renderTop("cinematic", {}, VIDEO);
      const v = withVideo.querySelector<HTMLVideoElement>("[data-v2-video]")!;
      expect(v.getAttribute("src")).toBe("https://example.com/clip.mp4");
      expect(v.getAttribute("poster")).toBe("https://example.com/cover.jpg");
      expect(v.muted).toBe(true);
      expect(v.loop).toBe(true);
      expect(v.hasAttribute("playsinline")).toBe(true);
      expect(withVideo.querySelector(".v2-kb img")?.getAttribute("src")).toBe("https://example.com/cover.jpg");
      expect(withVideo.querySelector("[data-v2-watch]")?.textContent).toContain("Watch the video");
      cleanup();
      const none = renderTop("cinematic");
      expect(none.querySelector("[data-v2-video]")).toBeNull();
      expect(none.querySelector("[data-v2-watch]")).toBeNull();
      expect(none.textContent).not.toMatch(/Watch|Video cover/);
      expect(none.querySelector(".v2-kb img")).not.toBeNull();
    });

    it("falls back to the cover photo with reduced motion, on Save-Data and on a slow connection", () => {
      const realMatch = window.matchMedia;
      (window as any).matchMedia = (q: string) => ({ ...realMatch(q), matches: /reduced-motion/.test(q) });
      expect(renderTop("cinematic", {}, VIDEO).querySelector("[data-v2-video]")).toBeNull();
      (window as any).matchMedia = realMatch;
      cleanup();
      for (const connection of [{ saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
        Object.defineProperty(navigator, "connection", { value: connection, configurable: true });
        const c = renderTop("cinematic", {}, VIDEO);
        expect(c.querySelector("[data-v2-video]")).toBeNull();
        expect(c.querySelector(".v2-kb img")).not.toBeNull();
        cleanup();
      }
      Object.defineProperty(navigator, "connection", { value: undefined, configurable: true });
      expect(renderTop("cinematic", {}, VIDEO).querySelector("[data-v2-video]")).not.toBeNull();
    });

    it("accepts MP4 or WebM up to 100 MB and 2 minutes, nothing else", () => {
      expect(COVER_VIDEO_LIMITS).toMatchObject({ maxBytes: 100 * 1024 * 1024, maxSeconds: 120 });
      expect(coverVideoProblem({ type: "video/mp4", size: 100 * 1024 * 1024 })).toBeNull();
      expect(coverVideoProblem({ type: "video/webm", size: 1024 })).toBeNull();
      expect(coverVideoProblem({ type: "video/mp4", size: 100 * 1024 * 1024 + 1 })).toMatch(/100 MB/);
      expect(coverVideoProblem({ type: "video/quicktime", size: 1024 })).toMatch(/MP4 or WebM/);
      expect(cardAssetPath("https://x.example.com/storage/v1/object/public/card-assets/u1/cover-video-1.mp4?t=2")).toBe("u1/cover-video-1.mp4");
    });
  });

  describe("Before and After", () => {
    it("uses the card's own pairs: the slider moves with the arrow keys, and a thumbnail opens that job in the same slider", () => {
      const c = renderTop("before_after", {}, { sections: withProjects(PAIRS) });
      const range = c.querySelector<HTMLInputElement>("[data-v2-compare] input[type=range]")!;
      expect(range.closest("label")!.textContent).toMatch(/Compare before and after/);
      expect(range.value).toBe("50");
      fireEvent.keyDown(range, { key: "ArrowRight" });
      expect(range.value).toBe("55");
      fireEvent.keyDown(range, { key: "ArrowLeft" });
      fireEvent.keyDown(range, { key: "ArrowLeft" });
      expect(range.value).toBe("45");
      expect(c.querySelector<HTMLImageElement>("[data-v2-compare] img[alt^='Before']")!.style.clipPath).toBe("inset(0 55% 0 0)");
      expect(c.textContent).toContain("drag to compare");
      expect(c.textContent).toContain("Made-up job one");
      // Only complete pairs count.
      const thumbs = c.querySelectorAll<HTMLElement>("[data-v2-compare-thumb]");
      expect(thumbs).toHaveLength(2);
      fireEvent.click(thumbs[1]);
      expect(c.querySelector("[data-v2-compare] img[alt^='After']")!.getAttribute("src")).toBe("https://example.com/a2.jpg");
      expect(c.querySelector("h2")!.textContent).toBe("Made-up job two");
      expect(c.querySelector<HTMLInputElement>("[data-v2-compare] input[type=range]")!.value).toBe("50");
    });

    it("with no pairs: the cover photo and no slider on the public card, 'Add a before and after' in the editor only", () => {
      const pub = renderPublic(tplOf("before_after"), { sections: withProjects([]) });
      expect(pub.querySelector("[data-v2-compare]")).toBeNull();
      expect(pub.querySelector("[data-v2-top] img[src='https://example.com/cover.jpg']")).not.toBeNull();
      expect(pub.querySelector("[data-v2-top]")!.textContent).not.toMatch(/before and after|drag to compare/i);
      cleanup();
      const pre = renderPreview(tplOf("before_after"), { sections: withProjects([]) });
      expect(pre.querySelector("[data-v2-compare]")).toBeNull();
      expect(pre.querySelector("[data-v2-top] [data-editor-hint]")!.textContent).toContain("Add a before and after");
    });
  });

  describe("Brand Studio", () => {
    it("the headline starts as the company name, the pro's own line replaces it, and there is no badge line", () => {
      const c = renderTop("brand_studio");
      expect(c.querySelector("h1")!.textContent).toBe("Test Plumbing Co");
      expect(c.textContent).not.toMatch(/guzzl|badge|We fix/i);
      cleanup();
      expect(renderTop("brand_studio", { company: null }).querySelector("h1")!.textContent).toBe("Test Pro");
      cleanup();
      const own = renderTop("brand_studio", {}, { themeJson: { template_text: { brand_studio: { headline: "Pipes done right" } } } });
      expect(own.querySelector("h1")!.textContent).toBe("Pipes done right");
    });

    it("the pattern is the pro's logo, or one of four shapes when there is none", () => {
      expect(BRAND_SHAPES).toHaveLength(4);
      const logo = renderTop("brand_studio", { logoUrl: "https://example.com/logo.png" });
      const p1 = logo.querySelector<HTMLElement>("[data-v2-pattern]")!;
      expect(p1.getAttribute("data-v2-pattern")).toBe("logo");
      expect(p1.style.backgroundImage).toContain("https://example.com/logo.png");
      cleanup();
      expect(renderTop("brand_studio").querySelector("[data-v2-pattern]")!.getAttribute("data-v2-pattern")).toBe("drop");
      cleanup();
      const bolt = renderTop("brand_studio", {}, { themeJson: { template_settings: { brand_studio: { shape: "bolt" } } } });
      expect(bolt.querySelector("[data-v2-pattern]")!.getAttribute("data-v2-pattern")).toBe("bolt");
    });

    it("offers twelve font pairings and saves the chosen one as the card's fonts", () => {
      expect(BRAND_FONT_PAIRS).toHaveLength(12);
      expect(new Set(BRAND_FONT_PAIRS.map((f) => `${f.primary}/${f.secondary}`)).size).toBe(12);
      const onFonts = vi.fn(), onSettings = vi.fn();
      const c = render(<TemplateSettingsPanel template={tplOf("brand_studio")} settings={{}} fonts={{ primary: "Bricolage Grotesque", secondary: "Bricolage Grotesque" }} hasLogo={false} onSettings={onSettings} onFonts={onFonts} />).container;
      expect(c.querySelectorAll("[data-font-pair]")).toHaveLength(12);
      expect(c.querySelector("[data-font-pair='bricolage']")!.getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(c.querySelector("[data-font-pair='playfair']")!);
      expect(onFonts).toHaveBeenCalledWith({ primary: "Playfair Display", secondary: "Lato" });
      fireEvent.click(c.querySelector("[data-brand-shape='diamond']")!);
      expect(onSettings).toHaveBeenCalledWith({ shape: "diamond" });
    });
  });

  describe("Live", () => {
    it("shows only a real status: on duty, the next real open time, or nothing", () => {
      const onDuty = renderTop("live", { isOnDuty: true, canBook: true, slots: ["Today, 2:30 PM", "Today, 4:00 PM", "Tomorrow, 9:00 AM"] });
      const status = onDuty.querySelector("[data-v2-status]")!;
      expect(status.textContent).toContain("On duty");
      expect(status.textContent).toContain("Next open: Today, 2:30 PM");
      expect(onDuty.textContent).toContain("Open today");
      expect([...onDuty.querySelectorAll("[data-book-slot]")].map((b) => b.textContent)).toEqual(["2:30 PM", "4:00 PM"]);
      expect(onDuty.querySelector("[data-card-action='book']")!.textContent).toBe("Book 2:30 PM");
      expect(onDuty.textContent).not.toMatch(/across town|Free from|km/);
      cleanup();
      const later = renderTop("live", { isOnDuty: false, canBook: true, slots: ["Tomorrow, 9:00 AM"] });
      expect(later.querySelector("[data-v2-status]")!.textContent).toBe("Next open: Tomorrow, 9:00 AM");
      expect(later.textContent).toContain("Next open times");
      expect(later.textContent).not.toContain("Open today");
      expect(later.querySelector("[data-card-action='book']")!.textContent).toBe("Book a time");
      cleanup();
      const nothing = renderTop("live", { isOnDuty: false, canBook: false, slots: null });
      expect(nothing.querySelector("[data-v2-status]")).toBeNull();
      expect(nothing.querySelector("[data-book-slot]")).toBeNull();
    });

    it("the Google reviews spot is a note in the editor only", () => {
      expect(renderTop("live", { editor: true }).querySelector("[data-editor-note]")!.textContent).toBe("Connect Google reviews (coming soon)");
      cleanup();
      const pub = renderPublic(tplOf("live"));
      expect(pub.querySelector("[data-editor-note]")).toBeNull();
      expect(pub.textContent).not.toMatch(/Google/);
    });

    it("'Am I covered?' hands the visitor's postal code or ZIP to the quote request", () => {
      const pub = renderPublic(tplOf("live"));
      fireEvent.click(pub.querySelector("[data-v2-covered]")!);
      const input = pub.querySelector<HTMLInputElement>("[data-v2-covered-form] input")!;
      fireEvent.change(input, { target: { value: "P7B 1A1" } });
      fireEvent.submit(pub.querySelector("[data-v2-covered-form]")!);
      const form = pub.querySelector("#quote-request-section")!;
      expect([...form.querySelectorAll<HTMLInputElement>("input")].some((i) => i.value === "P7B 1A1")).toBe(true);
      expect(form.querySelector("textarea")!.value).toContain("P7B 1A1");
      cleanup();
      // No quote request on the card, no question to ask.
      expect(renderTop("live").querySelector("[data-v2-covered]")).toBeNull();
    });
  });

  describe("Story", () => {
    const ids = (c: HTMLElement) => c.querySelector("[data-v2-story]")!.getAttribute("data-v2-story");

    it("builds its slides from the card and moves with taps and the arrow keys", () => {
      expect(storySlidesOf(undefined).filter((x) => !x.hidden).map((x) => x.id)).toEqual(["intro", "services", "photo", "book"]);
      const c = renderTop("story");
      const deck = c.querySelector<HTMLElement>("[data-v2-story]")!;
      expect(ids(c)).toBe("intro");
      expect(deck.getAttribute("aria-label")).toBe("Test Pro, slide 1 of 4");
      expect(deck.textContent).toContain("Hi, I'm Test");
      fireEvent.keyDown(deck, { key: "ArrowRight" });
      expect(ids(c)).toBe("services");
      expect(deck.textContent).toContain("Drain cleaning");
      fireEvent.click(c.querySelector("[data-v2-story-next]")!);
      expect(ids(c)).toBe("photo");
      fireEvent.keyDown(deck, { key: "ArrowLeft" });
      expect(ids(c)).toBe("services");
      fireEvent.click(c.querySelector("[data-v2-story-prev]")!);
      expect(ids(c)).toBe("intro");
      // The buttons stay on every slide.
      expect(list(c, "[data-card-action]", "data-card-action")).toEqual(expect.arrayContaining(["quote", "book", "call"]));
    });

    it("moves on by itself on the public card only, and pauses while held", () => {
      const c = renderTop("story");
      expect(c.querySelector("[data-v2-auto]")).not.toBeNull();
      const fill = () => c.querySelector<HTMLElement>("[data-v2-story-fill]")!;
      fireEvent.pointerDown(c.querySelector("[data-v2-story-next]")!);
      expect(fill().style.animationPlayState).toBe("paused");
      fireEvent.pointerUp(c.querySelector("[data-v2-story-next]")!);
      expect(fill().style.animationPlayState).toBe("running");
      fireEvent.animationEnd(fill());
      expect(ids(c)).toBe("services");
      cleanup();
      expect(renderTop("story", { editor: true }).querySelector("[data-v2-auto]")).toBeNull();
      cleanup();
      expect(renderTop("story", { still: true }).querySelector("[data-v2-auto]")).toBeNull();
    });

    it("the pro can reorder and hide slides, up to six, and a slide with nothing to show is left out publicly", () => {
      expect(STORY_MAX_SLIDES).toBe(6);
      const all = storySlidesOf({ slides: [{ id: "book" }, { id: "intro" }, { id: "about" }, { id: "photo2" }, { id: "services", hidden: true }, { id: "nonsense" }, { id: "book" }] });
      expect(all.map((x) => x.id)).toEqual(["book", "intro", "about", "photo2", "services", "photo"]);
      expect(all.find((x) => x.id === "services")!.hidden).toBe(true);
      const settings = { themeJson: { template_settings: { story: { slides: [{ id: "book" }, { id: "intro" }, { id: "services", hidden: true }, { id: "photo", hidden: true }] } } } };
      const c = renderTop("story", {}, settings);
      expect(ids(c)).toBe("book");
      expect(c.querySelector("[data-v2-story]")!.getAttribute("aria-label")).toContain("of 2");
      cleanup();
      // No services and no photos: those slides are skipped on the public card and prompts in the editor.
      const empty = { sections: EMPTY };
      expect(renderTop("story", {}, empty).querySelector("[data-v2-story]")!.getAttribute("aria-label")).toContain("of 2");
      cleanup();
      expect(renderTop("story", { editor: true }, empty).querySelector("[data-v2-story]")!.getAttribute("aria-label")).toContain("of 4");
      cleanup();
      const onSettings = vi.fn();
      const panel = render(<TemplateSettingsPanel template={tplOf("story")} settings={{}} fonts={{}} hasLogo={false} onSettings={onSettings} onFonts={vi.fn()} />).container;
      expect(panel.querySelectorAll("[data-story-slide]")).toHaveLength(6);
      fireEvent.click(screen.getByLabelText("Move Services up"));
      expect(onSettings.mock.calls[0][0].slides.map((x: any) => x.id).slice(0, 2)).toEqual(["services", "intro"]);
    });
  });

  describe("Wallet Pass", () => {
    it("carries a real QR code of the card's own link, on both cards", () => {
      const pub = renderPublic(tplOf("wallet_pass"));
      const qr = pub.querySelector("[data-v2-qr]")!;
      expect(qr.getAttribute("data-v2-qr")).toBe(`${window.location.origin}/test-pro`);
      expect(qr.querySelector("svg path")).not.toBeNull();
      const drawn = qr.innerHTML;
      cleanup();
      const other = renderTop("wallet_pass", { cardUrl: "https://example.com/someone-else" });
      expect(other.querySelector("[data-v2-qr]")!.innerHTML).not.toBe(drawn);
    });

    it("shows a wallet button only for a wallet that works, and never the other phone's", () => {
      // Neither pass can be made today, so neither button shows on a real card.
      expect(WALLET_PASS_SUPPORT).toEqual({ apple: false, google: false });
      const pub = renderPublic(tplOf("wallet_pass"));
      expect(pub.querySelector("[data-v2-wallet]")).toBeNull();
      expect(pub.querySelector("[data-v2-top]")!.textContent).not.toMatch(/Wallet/);
      cleanup();
      const both = { apple: true, google: true };
      expect(walletButtonsFor("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", both)).toEqual({ apple: true, google: false });
      expect(walletButtonsFor("Mozilla/5.0 (Linux; Android 14; Pixel 8)", both)).toEqual({ apple: false, google: true });
      expect(walletButtonsFor("Mozilla/5.0 (Windows NT 10.0)", both)).toEqual({ apple: true, google: true });
      expect(walletButtonsFor("Mozilla/5.0 (iPhone)", { apple: false, google: true })).toEqual({ apple: false, google: false });
      const onWallet = vi.fn();
      const c = renderTop("wallet_pass", { wallet: { apple: true, google: false }, onWallet });
      expect(list(c, "[data-v2-wallet]", "data-v2-wallet")).toEqual(["apple"]);
      fireEvent.click(c.querySelector("[data-v2-wallet]")!);
      expect(onWallet).toHaveBeenCalledWith("apple");
    });
  });
});

describe("Motion templates", () => {
  beforeEach(() => cleanup());
  const MOTION = MOTION_TEMPLATE_IDS.map((id) => tplOf(id));
  const css = fs.readFileSync("src/index.css", "utf8");
  const draw = (id: string, props: Record<string, any> = {}, o: Opts = {}) => {
    const tpl = tplOf(id);
    const { theme_json, sections } = cardFor(tpl, o);
    return render(
      <CardTemplateV2
        theme={resolveThemeFromJson(null, PALETTE, theme_json)} name="Test Pro" profession="Plumber" company="Test Plumbing Co" city="Thunder Bay"
        avatarUrl={PROFILE.avatar_url} coverUrl={BASE_THEME_JSON.cover_url} actions={CTAS as any} sections={sections}
        text={templateTextOf(theme_json, id)} {...props}
      />,
    ).container;
  };

  it("moves with transform and opacity only, and every moving class has a still version", () => {
    const frames = [...css.matchAll(/@keyframes (v2m-[\w-]+) \{([\s\S]*?)\n?\}\n/g)];
    expect(frames.length).toBeGreaterThan(25);
    for (const [, name, body] of frames) {
      const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      for (const prop of props) expect(["transform", "opacity", "z-index"], `${name} animates ${prop}`).toContain(prop);
    }
    // Reduced motion and picker side slides: no animation at all, so each element rests in its drawn, finished place.
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\[class\*="v2m-"\] \{ animation: none !important; \}/);
    expect(css).toContain('[data-v2-still] [class*="v2m-"] { animation: none !important; }');
    // Off screen or in a hidden tab, everything inside the card is paused.
    expect(css).toContain("[data-v2-paused] *");
    expect(css).toMatch(/\[data-v2-paused\][^{]*\{ animation-play-state: paused !important; \}/);
  });

  it.each(named(MOTION))("%s: marked as moving, at most one canvas, and nothing starts hidden", (_n, tpl) => {
    const root = draw(tpl.id, { isOnDuty: true, hours: "Mon to Sat, 7 am to 6 pm", slots: ["Today, 2:30 PM"] });
    const top = root.querySelector("[data-v2-top]")!;
    expect(top.hasAttribute("data-v2-motion")).toBe(true);
    expect(top.querySelectorAll("canvas").length).toBeLessThanOrEqual(1);
    // With animations switched off (reduced motion), text must already be in place: nothing readable is drawn with opacity 0.
    for (const el of top.querySelectorAll<HTMLElement>("h1, p, button, span")) {
      if (el.textContent?.trim() && !el.closest("[aria-hidden]")) expect(el.style.opacity === "0", `${tpl.id} hides text`).toBe(false);
    }
    expect(top.querySelector("h1")!.textContent!.replace(/\s+/g, " ")).toContain("Test Pro");
  });

  it("a picker slide that is not in the middle is a still picture", () => {
    const root = draw("snow", { still: true });
    expect(root.querySelector("[data-v2-top]")!.hasAttribute("data-v2-still")).toBe(true);
  });

  it("the canvas is capped: particles, frame rate and sharpness", () => {
    expect(MOTION_LIMITS.fps).toBeLessThanOrEqual(30);
    expect(MOTION_LIMITS.maxPixelRatio).toBeLessThanOrEqual(2);
    for (const mode of ["snow", "bubbles", "spark"] as const) {
      expect(particleCount(mode, 4000, 4000)).toBeLessThanOrEqual(MOTION_LIMITS[mode]);
      expect(particleCount(mode, 390, 844)).toBeGreaterThan(0);
    }
    // A phone-sized card gets the full 40 flakes; the editor's smaller frame still gets plenty.
    expect(particleCount("snow", 390, 844)).toBe(40);
    expect(particleCount("snow", 300, 770)).toBeGreaterThanOrEqual(30);
    expect(MOTION_LIMITS.snow).toBeLessThanOrEqual(40);
  });

  it("pauses while the card is off screen or the tab is hidden, and starts again when it is back", () => {
    let report: (e: any[]) => void = () => {};
    class Watcher { constructor(cb: any) { report = cb; } observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
    vi.stubGlobal("IntersectionObserver", Watcher);
    try {
      const top = draw("lava").querySelector("[data-v2-top]")!;
      expect(top.hasAttribute("data-v2-paused")).toBe(false);
      act(() => report([{ isIntersecting: false }]));
      expect(top.hasAttribute("data-v2-paused")).toBe(true);
      act(() => report([{ isIntersecting: true }]));
      expect(top.hasAttribute("data-v2-paused")).toBe(false);
      const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      act(() => { document.dispatchEvent(new Event("visibilitychange")); });
      expect(top.hasAttribute("data-v2-paused")).toBe(true);
      hidden.mockRestore();
      act(() => { document.dispatchEvent(new Event("visibilitychange")); });
      expect(top.hasAttribute("data-v2-paused")).toBe(false);
    } finally { vi.stubGlobal("IntersectionObserver", QuietObserver); }
  });

  it("Terminal types the pro's real name, trade and services, and is done inside three seconds", () => {
    const root = draw("terminal", { isOnDuty: false, slots: ["Today, 2:30 PM"] });
    const box = root.querySelector("[data-v2-typed]")!;
    expect(box.textContent).toContain("Test Pro, plumber");
    expect(box.textContent).toContain("drain cleaning · leak repair · water heaters");
    expect(box.textContent).toContain("next open: Today, 2:30 PM");
    const delays = [...box.querySelectorAll<HTMLElement>(".v2m-char")].map((n) => parseFloat(n.style.animationDelay));
    expect(delays.length).toBe(Number(box.getAttribute("data-v2-typed")));
    expect(Math.max(...delays)).toBeLessThan(KINETIC_MAX_SECONDS);
    // Typed once: the characters' animation never repeats.
    expect(css).toMatch(/\.v2m-char \{ animation: v2m-char [^;]*both; \}/);
    expect(css).not.toMatch(/\.v2m-char \{[^}]*infinite/);
    // However much there is to type, it still ends in time.
    expect(typingStep(2000) * 2000).toBeLessThan(KINETIC_MAX_SECONDS);
    cleanup();
    // No status that is not real: with no open time and off duty, the availability lines are not there.
    const bare = draw("terminal", { isOnDuty: false, slots: null });
    expect(bare.querySelector("[data-v2-typed]")!.textContent).not.toMatch(/availability|open|duty/);
    cleanup();
    expect(draw("terminal", { isOnDuty: true }).querySelector("[data-v2-typed]")!.textContent).toContain("on duty now");
  });

  it("Kinetic's name is the pro's own, hops in once inside three seconds, and its services are their real ones", () => {
    const root = draw("kinetic");
    const h1 = root.querySelector("h1")!;
    expect(h1.getAttribute("aria-label")).toBe("Test Pro");
    const hops = [...h1.querySelectorAll<HTMLElement>(".v2m-hop")];
    expect(hops.map((n) => n.textContent).join("")).toBe("TestPro");
    expect(Math.max(...hops.map((n) => parseFloat(n.style.animationDelay))) + 0.7).toBeLessThan(KINETIC_MAX_SECONDS);
    expect(css).toMatch(/\.v2m-hop \{ animation: v2m-hop [^;]*both; \}/);
    expect(css).not.toMatch(/\.v2m-hop \{[^}]*infinite/);
    const slot = root.querySelector("[data-v2-slot]")!;
    expect(slot.textContent).toContain("I do");
    expect(slot.textContent).toContain("Drain cleaning.");
    expect(slot.querySelector(".v2m-slot-3")).not.toBeNull();
    cleanup();
    // The words before the services are the pro's to change.
    const own = draw("kinetic", {}, { themeJson: { template_text: { kinetic: { lead: "We handle" } } } });
    expect(own.querySelector("[data-v2-slot]")!.textContent).toContain("We handle");
  });

  it("Tape's top strip is the pro's own button names unless they write their own, and never a made-up offer", () => {
    const root = draw("tape", { isOnDuty: false });
    const text = root.querySelector("[data-v2-top]")!.textContent!;
    expect(text).toContain("Call now");
    expect(text).not.toMatch(/free quotes|on duty/i);
    cleanup();
    expect(draw("tape", { isOnDuty: true }).textContent).toContain("On duty");
    cleanup();
    const own = draw("tape", {}, { themeJson: { template_text: { tape: { tape: "Same-day visits, Ask for Sam" } } } });
    expect(own.textContent).toContain("Same-day visits");
    expect(own.textContent).toContain("Ask for Sam");
  });

  it("Stack deals the pro's own photos: three cycle, two cycle, one stays put", () => {
    const withPhotos = (n: number) => FILLED.map((s) => s.id === "gallery" ? { ...s, content: { images: CONTENT.gallery.images.slice(0, n) } } : s);
    expect(draw("stack").querySelectorAll(".v2m-deal-3").length).toBe(3);
    cleanup();
    expect(draw("stack", {}, { sections: withPhotos(2) }).querySelectorAll(".v2m-deal-2").length).toBe(2);
    cleanup();
    const one = draw("stack", {}, { sections: withPhotos(1) });
    expect(one.querySelector("[data-v2-deck]")!.getAttribute("data-v2-deck")).toBe("1");
    expect(one.querySelector("[class*='v2m-deal']")).toBeNull();
  });

  it("Holo shows only what is real: trade, town, and 'On duty' only while on duty", () => {
    const off = draw("holo", { isOnDuty: false }).querySelector("[data-v2-top]")!.textContent!;
    expect(off).toContain("Plumber");
    expect(off).toContain("Thunder Bay");
    expect(off).not.toMatch(/On duty|Status|Since/);
    cleanup();
    expect(draw("holo", { isOnDuty: true }).querySelector("[data-card-duty]")!.textContent).toContain("On duty");
  });

  it("Radar's 'Am I covered?' hands the visitor's postal code or ZIP to the quote request, and is absent without one", () => {
    const onCovered = vi.fn();
    const root = draw("radar", { onCovered });
    fireEvent.change(root.querySelector("[data-v2-covered-form] input")!, { target: { value: "P7B 1A1" } });
    fireEvent.submit(root.querySelector("[data-v2-covered-form]")!);
    expect(onCovered).toHaveBeenCalledWith("P7B 1A1");
    expect(root.querySelector<HTMLElement>("[data-v2-covered]")!.style.height).toBe("44px");
    cleanup();
    expect(draw("radar").querySelector("[data-v2-covered-form]")).toBeNull();
  });

  it("white text over the moving backgrounds sits on a scrim dark enough for AA", () => {
    // Snow: flakes pass behind the frosted card and chips; at their brightest (white) the frost still leaves 4.5:1 for white text.
    const snow = tplOf("snow").palette.background;
    expect(contrastRatio("#FFFFFF", mixHex("#FFFFFF", snow, 0.66))).toBeGreaterThanOrEqual(4.5);
    // Stack: a caption starts where the fade over the photo is already dark.
    expect(contrastRatio("#FFFFFF", mixHex("#FFFFFF", tplOf("stack").palette.background, 0.94))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("templates v2 polish", () => {
  beforeEach(() => { cleanup(); localStorage.clear(); });
  const LONG = "Alexandria Montgomery-Fitzgerald";

  it.each(named(CARD_TEMPLATES_V2))("%s: a long name can only wrap between words, never inside one", (_n, tpl) => {
    const { theme_json, sections } = cardFor(tpl);
    const root = render(
      <CardTemplateV2 theme={resolveThemeFromJson(null, PALETTE, theme_json)} name={LONG} profession="Plumber" city="Thunder Bay"
        avatarUrl={PROFILE.avatar_url} coverUrl={BASE_THEME_JSON.cover_url} actions={CTAS as any} sections={sections} text={templateTextOf(theme_json, tpl.id)} />,
    ).container;
    const h1 = root.querySelector<HTMLElement>("h1")!;
    expect(h1.textContent!.replace(/\s+/g, " ")).toContain(tpl.id === "story" || tpl.id === "video-bubble" ? "Alexandria" : LONG.replace(/\s+/g, " "));
    if (tpl.id === "story") return; // Story's bar is one small line that ends in "…"; the name is not a display heading there.
    if (tpl.id === "video-bubble") return; // Video Bubble's heading is the greeting ("Hi, I'm Alexandria."), by first name.
    // Every word, and each side of a hyphen, is its own box that cannot break.
    const boxes = [...h1.querySelectorAll<HTMLElement>("[data-v2-word]")];
    expect(boxes.map((b) => b.textContent!.replace(/\.$/, ""))).toEqual(["Alexandria", "Montgomery-", "Fitzgerald"]);
    for (const b of boxes) {
      expect(b.style.whiteSpace).toBe("nowrap");
      expect(b.style.display).toBe("inline-block");
    }
    // No letter of the name sits outside those boxes, and the heading never allows a break inside a word.
    const outside = h1.cloneNode(true) as HTMLElement;
    outside.querySelectorAll("[data-v2-word]").forEach((n) => n.remove());
    expect(outside.textContent!.trim()).toBe("");
    expect(["anywhere", "break-word"]).not.toContain(h1.style.overflowWrap);
    expect(h1.style.wordBreak).not.toBe("break-all");
  });

  it("the name shrinks until its longest word fits, and never below the minimum", () => {
    expect(fittedNameSize(76, 300, 400)).toBeNull();
    const fitted = fittedNameSize(76, 500, 250)!;
    expect(fitted).toBeLessThan(38.1);
    expect(fitted * (500 / 76)).toBeLessThanOrEqual(250);
    expect(fittedNameSize(30, 4000, 100)).toBe(NAME_MIN_PX);

    // In a card: a word 420px wide in 210px of room halves the name's size.
    const spyParent = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(210);
    const spyWord = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(420);
    try {
      const again = render(<div><FitName style={{ fontSize: 40 }} watch="x">{nameWords("Fitzgerald")}</FitName></div>).container.querySelector("h1")!;
      expect(parseFloat(again.style.fontSize)).toBeCloseTo(19.6, 1);
    } finally { spyParent.mockRestore(); spyWord.mockRestore(); }
  });

  it("Terminal lists whole services only, with … when some are left out", () => {
    expect(wholeItems(["Drain cleaning", "Leak repair"], 52)).toBe("Drain cleaning · Leak repair");
    expect(wholeItems(["Google Business Profile setup", "Local search help", "Website care"], 52)).toBe("Google Business Profile setup · Local search help …");
    expect(wholeItems(["A very long service name that goes on and on for far too long to fit"], 30)).toBe("A very long service name that …");
    for (const out of [wholeItems(["Google Business Profile setup", "Search ads"], 20), wholeItems(["Supercalifragilistic service"], 10)]) {
      expect(out).not.toMatch(/[a-z]…|\w …\w/i);
    }
  });

  it("Radar's field has a placeholder that fits, and Holo never leaves a button alone beside a gap", () => {
    const draw = (id: string, actions: any[]) => {
      const { theme_json, sections } = cardFor(tplOf(id));
      return render(<CardTemplateV2 theme={resolveThemeFromJson(null, PALETTE, theme_json)} name="Test Pro" actions={actions} sections={sections} onCovered={vi.fn()} />).container;
    };
    expect(draw("radar", CTAS).querySelector<HTMLInputElement>("[data-v2-covered-form] input")!.placeholder).toBe("ZIP or postal code");
    cleanup();
    // Call plus four more: an even two by two.
    const four = [...draw("holo", CTAS).querySelectorAll<HTMLElement>("[data-card-actions] > div > button")];
    expect(four).toHaveLength(4);
    expect(four[0].parentElement!.style.gridTemplateColumns).toContain("repeat(2");
    expect(four.every((b) => !b.style.gridColumn)).toBe(true);
    cleanup();
    // Call plus three more: the last one takes the full width.
    const three = [...draw("holo", CTAS.slice(0, 4)).querySelectorAll<HTMLElement>("[data-card-actions] > div > button")];
    expect(three).toHaveLength(3);
    expect(three[2].style.gridColumn).toBe("1 / -1");
  });

  describe("the carousel", () => {
    const data: TemplateCardData = {
      name: "Test Pro", profession: "Plumber", company: "Test Plumbing Co", city: "Thunder Bay",
      avatarUrl: PROFILE.avatar_url, coverUrl: BASE_THEME_JSON.cover_url, logoUrl: null,
      actions: CTAS, iconsOnly: false, sections: FILLED, themeJson: BASE_THEME_JSON, packTokens: null, basePalette: PALETTE,
    };
    const show = (props: Record<string, any> = {}) => {
      const onPreview = vi.fn();
      render(<TemplateCarousel data={data} activeId={null} suggestedIds={["work_truck", "storefront"]} keepColours={false} onKeepColoursChange={vi.fn()} hasPro onApply={vi.fn()} onPreview={onPreview} {...props} />);
      return onPreview;
    };
    const centre = () => document.querySelector("[data-centre]")!.getAttribute("data-template-slide");

    it("turning by itself never changes the big card; once the pro moves it, the big card follows", () => {
      vi.useFakeTimers();
      try {
        const onPreview = show();
        const first = centre();
        act(() => { vi.advanceTimersByTime(4100); });
        expect(centre()).not.toBe(first);
        act(() => { vi.advanceTimersByTime(4100); });
        // Two turns on its own: the big card was only ever told to show the pro's own card.
        expect(onPreview.mock.calls.every(([id]) => id === null)).toBe(true);
        fireEvent.click(screen.getByRole("button", { name: "Next template" }));
        expect(onPreview).toHaveBeenLastCalledWith(centre());
      } finally { vi.useRealTimers(); }
    });

    it("shows a count instead of dots when there are more than eight templates", () => {
      show();
      expect(document.querySelector("[data-template-count]")!.textContent).toMatch(/^\d+ of 37$/);
      expect(screen.queryByRole("group", { name: "Choose a template" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Next template" }));
      const n = Number(document.querySelector("[data-template-count]")!.textContent!.split(" ")[0]);
      fireEvent.click(screen.getByRole("button", { name: "Next template" }));
      expect(document.querySelector("[data-template-count]")!.textContent).toBe(`${n + 1} of 37`);
      // Eight or fewer: dots again.
      fireEvent.click(screen.getByRole("button", { name: "Free" }));
      expect(document.querySelector("[data-template-count]")).toBeNull();
      expect(screen.getByRole("group", { name: "Choose a template" }).querySelectorAll("button")).toHaveLength(8);
    });

    it("desktop panel: the chips stay on one row, the arrows sit beside the slides, and the name and button stay at the bottom", () => {
      show({ roomy: true });
      expect(document.querySelector("[data-template-filters]")!.className).toContain("flex-nowrap");
      const track = document.querySelector("[data-template-carousel]")!;
      expect(track.contains(screen.getByRole("button", { name: "Next template" }))).toBe(false);
      expect(track.contains(screen.getByRole("button", { name: "Previous template" }))).toBe(false);
      const footer = document.querySelector("[data-template-footer]")!;
      expect(footer.className).toContain("sticky");
      expect(footer.querySelector("[data-template-name]")).not.toBeNull();
      expect(footer.querySelector("[data-template-apply]")).not.toBeNull();
    });
  });
});

describe("Powered by guzzl.pro", () => {
  beforeEach(() => cleanup());
  const line = (root: HTMLElement) => root.querySelectorAll<HTMLElement>("[data-card-powered]");
  const ALL = [...WHOLE_CARD_TEMPLATES, ...CARD_TEMPLATES_V2];

  it.each(["free", "starter", "growth", "pro", "pro_plus", "business", "agency"])("shows on a card on the %s plan", (plan) => {
    const found = line(renderPublic(tplOf("neon"), { plan }));
    expect(found).toHaveLength(1);
    expect(found[0].textContent).toBe("Powered by\u00a0guzzl.pro");
    expect(found[0].querySelector("a")!.getAttribute("href")).toBe("/?ref=card&from=test-pro");
  });

  it("shows on a Pro card with the older full-width layout too", () => {
    expect(line(renderPublic(tplOf("horizon"), { plan: "pro", themeJson: { cardLayout: "modern" } }))).toHaveLength(1);
  });

  it.each(named(ALL))("%s: on the public card and in the editor preview, readable at AA", (_n, tpl) => {
    const pub = line(renderPublic(tpl, { plan: "pro" }));
    expect(pub).toHaveLength(1);
    cleanup();
    const pre = line(renderPreview(tpl));
    expect(pre).toHaveLength(1);
    expect(pre[0].textContent).toBe(pub[0].textContent);
    // The editor draws the line but it does not leave the editor.
    expect(pre[0].querySelector("a")).toBeNull();

    const theme = resolveThemeFromJson(null, PALETTE, cardFor(tpl).theme_json);
    // A Premium skin writes the line in its own quiet ink, checked against everything the skin puts behind text.
    const look = skinLook(theme);
    if (look) {
      for (const bg of look.inks.on) expect(contrastRatio(look.inks.text.faint, bg), `${tpl.id} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      return;
    }
    const color = poweredByColor([theme.palette.background])!;
    expect(contrastRatio(color, theme.palette.background)).toBeGreaterThanOrEqual(4.5);
    const hex = (rgb: string) => "#" + rgb.match(/\d+/g)!.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    expect(hex(pre[0].querySelector("span")!.style.color).toLowerCase()).toBe(color.toLowerCase());
  });

  it("picks a tone that reads on both ends of a gradient, light or dark", () => {
    for (const bgs of [["#ffffff"], ["#0b1220"], ["#2563eb"], ["#ffffff", "#e2e8f0"], ["#0b1220", "#1e293b"], ["#f97316"]]) {
      const color = poweredByColor(bgs)!;
      for (const bg of bgs) expect(contrastRatio(color, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(poweredByColor([])).toBeUndefined();
  });
});


// ── Text settings: one panel, every template, the same on the public card and in the editor ──
import CardTextPanel from "@/modules/card/components/CardTextPanel";
import { TEXT_SCALE, cardFontsOf, clearedLegacyText, scaleSize, textScalesOf } from "@/lib/cardText";

describe("text settings", () => {
  beforeEach(() => cleanup());
  /** The part of the card a template draws: the v2 top, or the whole card for the first set. */
  // The same wording the parity tests use, so no editor-only prompt shows.
  const WORDING = { themeJson: { template_text: { work_truck: { tagline: "Thunder Bay and area" }, blueprint: { license: "TEST-0001" } }, template_settings: { cinematic: { video_url: "https://example.com/clip.mp4" } }, video: { cover: { url: "https://example.com/clip.mp4", label: "Sink swap", seconds: 18 }, clips: [] } } };
  // The first set has no single top: compare every element's own styling and the words (ids differ from one render to the next).
  const drawn = (root: HTMLElement) => topMarkup(root) ?? [...root.querySelectorAll<HTMLElement>("[style]")].map((n) => n.getAttribute("style")).join("|") + root.textContent;
  const nameOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-v2-name], [data-text-kind="name"]') ?? root.querySelector<HTMLElement>("h1")!;
  const SETTINGS: Array<[string, Record<string, any>]> = [
    ["heading font", { primary: "Caveat" }],
    ["body font", { secondary: "Karla" }],
    ["name size", { nameScale: 1.4 }],
    ["text size", { textScale: 1.25 }],
    ["button size", { buttonScale: 1.3 }],
    ["weight", { nameFontWeight: 900 }],
    ["case", { nameTransform: "uppercase" }],
  ];
  const ALL = Object.assign({}, ...SETTINGS.map(([, v]) => v));

  it.each(named([...CARD_TEMPLATES_V2, ...WHOLE_CARD_TEMPLATES]))("%s: every text setting changes the public card and the editor preview the same way", (_n, tpl) => {
    const base = drawn(renderPublic(tpl, WORDING));
    cleanup();
    for (const [label, fonts] of SETTINGS) {
      const pub = renderPublic(tpl, { ...WORDING, fonts });
      // "case" is the one setting a template may already have (Luxe, Tape and others are upper case as drawn).
      if (label === "case") expect(nameOf(pub).style.textTransform, label).toBe("uppercase");
      else expect(drawn(pub), label).not.toBe(base);
      if (label === "weight") expect(nameOf(pub).style.fontWeight).toBe("900");
      cleanup();
    }
    // Normal case really is normal, even on a template drawn in capitals.
    expect(nameOf(renderPublic(tpl, { ...WORDING, fonts: { nameTransform: "none" } })).style.textTransform).not.toBe("uppercase");
    cleanup();

    // Everything at once: the editor preview draws exactly what the public card does.
    const pub = renderPublic(tpl, { ...WORDING, fonts: ALL });
    const pubTop = topMarkup(pub);
    const pubName = nameOf(pub).getAttribute("style");
    const pubSize = nameOf(pub).getAttribute("data-v2-size");
    const pubButton = pub.querySelector<HTMLElement>("[data-card-action]")?.getAttribute("style");
    cleanup();
    const pre = renderPreview(tpl, { ...WORDING, fonts: ALL });
    if (pubTop) expect(topMarkup(pre)).toBe(pubTop);
    expect(nameOf(pre).getAttribute("style")).toBe(pubName);
    expect(nameOf(pre).getAttribute("data-v2-size")).toBe(pubSize);
    if (pubButton) expect(pre.querySelector<HTMLElement>("[data-card-action]")?.getAttribute("style")).toBe(pubButton);
    cleanup();

    // "Template default" (and Reset to template): the template's own fonts and nothing else is the template's look again.
    expect(drawn(renderPublic(tpl, { ...WORDING, fonts: { primary: tpl.fonts.primary, secondary: tpl.fonts.secondary } }))).toBe(base);
  });

  it.each(named(CARD_TEMPLATES_V2))("%s: the name starts from the scaled size and still never breaks inside a word at the largest size", (_n, tpl) => {
    const LONG = "Alexandria Montgomery-Fitzgerald";
    const plain = renderPublic(tpl, { profile: { name: LONG } });
    const before = plain.querySelector("[data-v2-name]")?.getAttribute("data-v2-size");
    cleanup();
    const pub = renderPublic(tpl, { profile: { name: LONG }, fonts: { nameScale: TEXT_SCALE.max } });
    const h1 = pub.querySelector<HTMLElement>("[data-v2-name]");
    if (!h1) { expect(tpl.id).toBe("story"); return; }
    // The size handed to the name fitter is the template's own size times the scale: its maximum.
    expect(h1.getAttribute("data-v2-size")).not.toBe(before);
    expect(h1.getAttribute("data-v2-size")).toMatch(/\* 1\.4\)$|^[\d.]+px$/);
    const boxes = [...h1.querySelectorAll<HTMLElement>("[data-v2-word]")];
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) expect(b.style.whiteSpace).toBe("nowrap");
    expect(h1.style.overflowWrap).toBe("normal");
    expect(h1.style.wordBreak).toBe("normal");
  });

  it("shrinks a name that is too wide at the largest size, never below the minimum", () => {
    const big = scaleSize(56, TEXT_SCALE.max) as number;
    expect(big).toBeCloseTo(78.4);
    const fitted = fittedNameSize(big, 620, 346)!;
    expect(fitted).toBeLessThan(big);
    expect(fitted * (620 / big)).toBeLessThanOrEqual(346);
    expect(fittedNameSize(big, 6000, 346)).toBe(NAME_MIN_PX);
    expect(scaleSize("clamp(26px, 8.7cqw, 34px)", 1.2)).toBe("calc(clamp(26px, 8.7cqw, 34px) * 1.2)");
    expect(scaleSize(26, 1)).toBe(26);
  });

  it("reads older cards' text keys, and a scale replaces the pixel size it came from", () => {
    const old = { name_font_size: 33, name_font_weight: 300, name_italic: true, uppercase_name: true, name_letter_spacing: 2, fonts: { primary: "Sora", secondary: "Inter", buttonFontSize: 21 } };
    const fonts = cardFontsOf(old)!;
    expect(fonts).toMatchObject({ primary: "Sora", nameFontSize: 33, nameFontWeight: 300, nameItalic: true, nameTransform: "uppercase", nameLetterSpacing: 2 });
    // The first layouts keep the pixel size; a template that draws its own sizes turns it into a scale, inside the limits.
    expect(textScalesOf(fonts)).toEqual({ name: 1, text: 1, button: 1 });
    expect(textScalesOf(fonts, true)).toEqual({ name: 1.4, text: 1, button: 1.4 });
    expect(textScalesOf({ nameFontSize: 22 }, true).name).toBe(1);
    // Once the pro picks a size in the Text panel, the old pixel size no longer counts.
    const next = cardFontsOf({ ...old, ...clearedLegacyText(), fonts: { ...fonts, nameScale: 0.9, nameFontSize: 33 } })!;
    expect(next.nameFontSize).toBeUndefined();
    expect(textScalesOf(next, true).name).toBe(0.9);
    expect(cardFontsOf({ fonts: { nameScale: 9 } })!.nameScale).toBe(TEXT_SCALE.max);
    expect(cardFontsOf({})).toBeUndefined();
  });

  it("a card on the first layout, with no template, follows the name, text and button sizes too", () => {
    const sizeOf = (fonts?: Record<string, any>) => {
      publicData = {
        profile: PROFILE, card: { theme_json: { ...BASE_THEME_JSON, ...(fonts ? { fonts } : {}) }, sections_json: FILLED, status: "published" },
        stylePack: null, services: [], hasAvailability: true, availability: HOURS, recentViewCount: 0, isDemo: false,
      };
      const root = render(
        <HelmetProvider><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={["/test-pro"]}>
          <Routes><Route path="/:handle" element={<PublicCard />} /></Routes>
        </MemoryRouter></QueryClientProvider></HelmetProvider>,
      ).container;
      const out = { name: parseFloat(root.querySelector<HTMLElement>("h1")!.style.fontSize), html: root.innerHTML };
      cleanup();
      return out;
    };
    const base = sizeOf();
    expect(sizeOf({ nameScale: 1.4 }).name).toBeCloseTo(base.name * 1.4, 1);
    expect(sizeOf({ nameScale: 0.8 }).name).toBeCloseTo(base.name * 0.8, 1);
    expect(sizeOf({ textScale: 1.2 }).html).not.toBe(base.html);
    expect(sizeOf({ buttonScale: 1.2 }).html).not.toBe(base.html);
  });

  describe("the Text panel", () => {
    const DEFAULTS = { primary: "Fraunces", secondary: "Inter" };
    const open = (fonts: Record<string, any> = DEFAULTS) => {
      const onChange = vi.fn();
      const root = render(<CardTextPanel fonts={fonts} defaults={DEFAULTS} onChange={onChange} />).container;
      return { root, onChange, last: () => onChange.mock.calls[onChange.mock.calls.length - 1][0] };
    };

    it("saves sizes as scales, the name's style and a pairing, all in the one fonts object", () => {
      const { root, last } = open();
      fireEvent.click(root.querySelector('[data-text-size="name-XL"]')!);
      expect(last()).toEqual({ ...DEFAULTS, nameScale: 1.4 });
      fireEvent.click(root.querySelector('[data-text-size="text-S"]')!);
      expect(last()).toEqual({ ...DEFAULTS, textScale: 0.85 });
      fireEvent.click(root.querySelector('[data-text-size="button-L"]')!);
      expect(last()).toEqual({ ...DEFAULTS, buttonScale: 1.2 });
      fireEvent.click(root.querySelector('[data-text-case="uppercase"]')!);
      expect(last()).toEqual({ ...DEFAULTS, nameTransform: "uppercase" });
      fireEvent.click(root.querySelector("[data-text-italic]")!);
      expect(last()).toEqual({ ...DEFAULTS, nameItalic: true });
      fireEvent.click(root.querySelector('[data-text-pair="playfair"]')!);
      expect(last()).toEqual({ primary: "Playfair Display", secondary: "Lato" });
      expect(root.querySelectorAll("[data-text-pair]").length).toBe(12);
    });

    it("shows the template's own fonts as Template default, and Reset to template clears only text settings", () => {
      const fresh = open();
      expect(fresh.root.querySelector('[data-text-font="heading"]')!.textContent).toContain("Template default (Fraunces)");
      expect(fresh.root.querySelector('[data-text-font="body"]')!.textContent).toContain("Template default (Inter)");
      expect(fresh.root.querySelector<HTMLButtonElement>("[data-text-reset]")!.disabled).toBe(true);
      cleanup();

      const { root, last } = open({ primary: "Caveat", secondary: "Karla", nameFont: "Oswald", nameScale: 1.3, buttonScale: 0.9, nameFontWeight: 900, nameTransform: "uppercase", nameItalic: true, buttonFont: "Rubik", nameFontSize: 40 });
      expect(root.querySelector('[data-text-font="heading"]')!.textContent).toContain("Oswald");
      expect(root.querySelector('[data-text-size-value="name"]')!.textContent).toBe("130%");
      // M (100%) removes the scale rather than saving a 1.
      fireEvent.click(root.querySelector('[data-text-size="name-M"]')!);
      expect(last().nameScale).toBeUndefined();
      expect(last().nameFontSize).toBeUndefined();
      fireEvent.click(root.querySelector("[data-text-reset]")!);
      expect(last()).toEqual(DEFAULTS);
    });
  });
});


describe("company logo on the new templates", () => {
  const LOGO = "https://example.com/logo.png";
  const withLogo = (extra: Record<string, any> = {}) => ({ themeJson: { logo_url: LOGO, ...extra } });
  const logos = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-v2-top] [data-card-logo]")];
  /** Where an element sits inside the template: each ancestor's tag and how many element siblings come before it. */
  const pathOf = (el: HTMLElement) => {
    const out: string[] = [];
    for (let n: HTMLElement | null = el; n && !n.hasAttribute("data-v2-top"); n = n.parentElement) {
      out.push(`${n.tagName}:${[...n.parentElement!.children].filter((c) => !c.hasAttribute("data-editor-hint") && !c.hasAttribute("data-editor-note")).indexOf(n)}`);
    }
    return out.reverse().join(">");
  };

  it("every template has a logo spot on record, and a corner only where one was measured clear", () => {
    expect(Object.keys(TEMPLATE_LOGO).sort()).toEqual(CARD_TEMPLATES_V2.map((t) => t.id).sort());
    for (const t of CARD_TEMPLATES_V2) {
      const entry = TEMPLATE_LOGO[t.id];
      // A template's own spot and a corner badge never both apply.
      expect(!!entry.own && !!entry.corners?.length, t.id).toBe(false);
      for (const pos of ["top-left", "top-right", "bottom-left", "bottom-right", "beside-name", "beside-name-right"] as const) {
        const spot = logoSpotFor(t.id, pos);
        if (spot === "left" || spot === "right") expect(entry.corners, `${t.id} ${pos}`).toContain(spot);
        if (entry.own) expect(spot).toBe("own");
      }
      // The editor offers only positions the template can honour.
      for (const pos of logoPositionsFor(t.id)) expect(["left", "right", "name"]).toContain(logoSpotFor(t.id, pos));
    }
    // The owner's examples: a corner badge on photo heroes, the template's own spot beside the company, above the name where no corner is free.
    expect(logoSpotFor("backdrop", "top-left")).toBe("left");
    expect(logoSpotFor("ledger", "top-right")).toBe("own");
    expect(logoSpotFor("snow", "top-right")).toBe("name");
    expect(logoSpotFor("luxe", "top-left")).toBe("right");
    expect(logoSpotFor("kinetic", "top-right")).toBe("name");
  });

  for (const [name, tpl] of named(CARD_TEMPLATES_V2)) {
    it(`${name}: a logo shows once on the public card and in the editor preview, in the same spot, and nothing shows without one`, () => {
      const pub = renderPublic(tpl, withLogo());
      const pubLogos = logos(pub);
      expect(pubLogos, "public").toHaveLength(1);
      expect(pubLogos[0].querySelector("img")!.getAttribute("src")).toBe(LOGO);
      const pubLogo = pubLogos[0].outerHTML, pubPath = pathOf(pubLogos[0]);
      const spot = pubLogos[0].getAttribute("data-logo-spot");
      expect(spot).toBe(logoSpotFor(tpl.id, "top-right"));
      cleanup();
      const pre = renderPreview(tpl, withLogo());
      expect(logos(pre), "preview").toHaveLength(1);
      expect(logos(pre)[0].getAttribute("data-logo-spot")).toBe(spot);
      // The same logo, drawn the same way, in the same place in the layout.
      expect(logos(pre)[0].outerHTML).toBe(pubLogo);
      expect(pathOf(logos(pre)[0])).toBe(pubPath);
      cleanup();
      // No logo: nothing on the public card, not even a prompt.
      const bare = renderPublic(tpl);
      expect(bare.querySelector("[data-card-logo]")).toBeNull();
      expect(bare.querySelector("[data-logo-hint]")).toBeNull();
    });

    it(`${name}: the logo never sits on the name, the photo or a button, at any size or position`, () => {
      for (const position of ["top-left", "top-right", "beside-name"]) {
        for (const size of ["small", "xxl"]) {
          const root = renderPublic(tpl, withLogo({ logo_position: position, logo_size: size }));
          const [logo] = logos(root);
          const tag = `${tpl.id} ${position}/${size}`;
          expect(logo, tag).toBeTruthy();
          // It is never drawn inside the name, the photo or a button.
          expect(logo.closest("h1, button, a, [data-card-avatar], [data-card-actions]"), tag).toBeNull();
          expect(logo.querySelector("h1, button")).toBeNull();
          const spot = logo.getAttribute("data-logo-spot")!;
          if (spot === "left" || spot === "right") {
            // A corner badge floats over the card, so it is only allowed in a corner measured clear on this template.
            expect(TEMPLATE_LOGO[tpl.id].corners, tag).toContain(spot);
            expect(logo.style.position).toBe("absolute");
            expect(logo.style[spot as "left" | "right"]).toBe("14px");
            // At phone width (390) it stays inside its half of the card.
            expect(logo.style.maxWidth, tag).toMatch(/46cqw/);
          } else {
            // Everywhere else it takes its own room in the layout, so nothing can end up under it.
            expect(logo.style.position, tag).not.toBe("absolute");
            expect(logo.style.position, tag).not.toBe("fixed");
          }
          cleanup();
        }
      }
    });
  }

  it("follows the pro's size, opacity and white backing, and matches between the public card and the preview", () => {
    for (const id of ["horizon", "snow", "panel", "wallet_pass", "brand_studio", "story", "bento"]) {
      const tpl = tplOf(id);
      const px = (o: Record<string, any>) => { const el = logos(renderPublic(tpl, withLogo(o)))[0]; const out = { h: parseFloat(el.style.height), bg: el.style.background, op: el.style.opacity }; cleanup(); return out; };
      const small = px({ logo_size: "small" }), mid = px({}), big = px({ logo_size: "xxl" });
      expect(small.h, id).toBeLessThan(mid.h);
      expect(big.h, id).toBeGreaterThan(mid.h);
      expect(Math.round(big.h / mid.h * 10) / 10, id).toBe(LOGO_SCALE.xxl);
      expect(mid.op).toBe("1");
      expect(px({ logo_opacity: 50 }).op, id).toBe("0.5");
      expect(mid.bg, id).toContain("255, 255, 255");
      const o = { logo_size: "large", logo_opacity: 70, logo_frosted_bg: false, logo_position: "top-left", logo_glow: true };
      const pubTop = topMarkup(renderPublic(tpl, withLogo(o)));
      cleanup();
      const preO = renderPreview(tpl, withLogo(o));
      preO.querySelectorAll("[data-editor-hint]").forEach((n) => n.remove());
      expect(topMarkup(preO), id).toBe(pubTop);
      cleanup();
    }
    // The white backing can be switched off where the template does not need it for its own design.
    const plain = logos(renderPublic(tplOf("horizon"), withLogo({ logo_frosted_bg: false })))[0];
    expect(plain.style.background).toBe("transparent");
  });

  it("the editor opens the logo settings from the logo, and from \"Add your logo\" when there is none", () => {
    for (const id of ["horizon", "snow", "panel", "ledger", "wallet_pass", "story", "bento", "work_truck", "kinetic"]) {
      const onEditLogo = vi.fn();
      const pre = renderPreview(tplOf(id), { onEditLogo });
      const hint = pre.querySelector<HTMLElement>("[data-v2-top] [data-logo-hint]");
      expect(hint, id).not.toBeNull();
      expect(hint!.textContent).toContain("Add your logo");
      fireEvent.click(hint!);
      expect(onEditLogo, id).toHaveBeenCalledTimes(1);
      cleanup();
      const set = renderPreview(tplOf(id), { ...withLogo(), onEditLogo });
      expect(set.querySelector("[data-logo-hint]")).toBeNull();
      const logo = logos(set)[0];
      expect(logo.getAttribute("role")).toBe("button");
      fireEvent.click(logo);
      fireEvent.keyDown(logo, { key: "Enter" });
      expect(onEditLogo, id).toHaveBeenCalledTimes(3);
      cleanup();
    }
    // The picker's slides are pictures: no prompt on them.
    const data: any = {
      name: "Test Pro", profession: "Plumber", company: "Test Plumbing Co", city: "Thunder Bay", handle: "test-pro",
      avatarUrl: PROFILE.avatar_url, coverUrl: BASE_THEME_JSON.cover_url, logoUrl: LOGO,
      themeJson: { ...BASE_THEME_JSON, logo_size: "xl" }, basePalette: PALETTE, packTokens: null, sections: FILLED, actions: CTAS,
      isOnDuty: false, verified: false, canBook: false, slots: null, hours: null,
    };
    const slide = render(<TemplateSlide template={tplOf("snow")} data={data} keepColours={false} width={200} />).container;
    expect(slide.querySelectorAll("[data-card-logo]")).toHaveLength(1);
    expect(slide.querySelector("[data-logo-hint]")).toBeNull();
  });
});

describe("editor fixes: chosen main button and flipped cover", () => {
  it("Holo makes the pro's chosen main action its first button", () => {
    const actions = CTAS.map((a) => ({ ...a, isPrimary: a.id === "text" }));
    const top = renderTop("holo", { actions });
    const buttons = [...top.querySelectorAll<HTMLElement>("[data-card-actions] button")];
    expect(buttons[0].textContent).toContain("Text");
    expect(buttons.some((b) => b.textContent?.includes("Call"))).toBe(true);
  });

  it("Luxe flips its cover image when the pro asks", () => {
    const top = renderTop("luxe", { coverFlipX: true });
    const cover = top.querySelector<HTMLImageElement>('img[src="https://example.com/cover.jpg"]');
    expect(cover?.style.transform).toBe("scaleX(-1)");
  });
});

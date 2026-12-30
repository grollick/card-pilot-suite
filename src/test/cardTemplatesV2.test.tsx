import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent, screen, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import {
  CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook, applyTemplateSections, pickTemplateLookFields,
  activeWholeTemplateId, getWholeTemplate, hasCustomColours, isProTemplate, suggestedTemplateIdsV2, themeForPlan,
  templateTextOf, withTemplateText, templateSettingsOf, withTemplateSettings, storySlidesOf, walletButtonsFor,
  BRAND_FONT_PAIRS, BRAND_SHAPES, COVER_VIDEO_LIMITS, STORY_MAX_SLIDES, WALLET_PASS_SUPPORT, type WholeCardTemplate,
} from "@/lib/cardTemplates";
import CardTemplateV2 from "@/modules/card/components/CardTemplateV2";
import TemplateSettingsPanel, { coverVideoProblem, cardAssetPath } from "@/modules/card/components/TemplateSettingsPanel";
import { resolveThemeFromJson, contrastRatio, legibleOn, mixHex } from "@/lib/cardTokens";
import { summariseHours } from "@/hooks/useNextBookingSlots";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";

class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
vi.stubGlobal("ResizeObserver", QuietObserver);
// The card records a view when the browser is idle; in tests that timer would outlive the page.
vi.stubGlobal("requestIdleCallback", () => 0);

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
import { TemplateCarousel, type TemplateCardData } from "@/modules/card/components/TemplatePicker";

type Opts = { sections?: any[]; themeJson?: Record<string, any>; plan?: string; profile?: Record<string, any>; hasHours?: boolean };

function cardFor(tpl: WholeCardTemplate, o: Opts = {}) {
  const base = { ...BASE_THEME_JSON, ...(o.themeJson ?? {}) };
  return { theme_json: { ...base, ...buildTemplateLook(tpl, base, { keepColours: false }) }, sections: applyTemplateSections(tpl, o.sections ?? FILLED) };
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
        logoUrl={null} logoFrostedBg logoPosition="top-right" logoSize="medium" logoOpacity={100} logoPadding={4}
        ctaConfig={CTAS} ctaIconsOnly={false}
        editName={null} editCompany={null} displayJobTitle="Plumber"
        onAvatarChange={vi.fn()} setEditingSection={vi.fn()}
        templateText={templateTextOf(theme_json, tpl.id)}
        templateSettings={templateSettingsOf(theme_json, tpl.id)}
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

describe("template set two", () => {
  it("has the eight free and twelve Pro templates, each with its own layout", () => {
    const names = (pro: boolean) => CARD_TEMPLATES_V2.filter((t) => isProTemplate(t) === pro).map((t) => t.name);
    expect(names(false)).toEqual(["Horizon", "Panel", "Float", "Backdrop", "Ledger", "Storefront", "Work Truck", "Portfolio"]);
    expect(names(true)).toEqual(["Luxe", "Aurora", "Magazine", "Bento", "Blueprint", "Neon", "Cinematic", "Before and After", "Brand Studio", "Live", "Story", "Wallet Pass"]);
    expect(new Set(CARD_TEMPLATES_V2.map((t) => t.tokens.header.layout)).size).toBe(20);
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
  const WORDING = { themeJson: { template_text: { work_truck: { tagline: "Thunder Bay and area" }, blueprint: { license: "TEST-0001" } }, template_settings: { cinematic: { video_url: "https://example.com/clip.mp4" } } } };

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
    expect(pubText).toContain("Test Pro");

    // Buttons are at least 44px tall.
    for (const b of pub.querySelectorAll<HTMLElement>("[data-v2-top] button")) {
      const h = parseInt(b.style.height || b.style.minHeight || "0", 10);
      expect(h).toBeGreaterThanOrEqual(44);
    }

    // Sections the template draws itself are in the top, once; the rest follow in the template's order in both places.
    const owned = tpl.owns ?? [];
    for (const id of owned) expect(pubSlots).not.toContain(id);
    // Booking stays on when the pro had it on, even in a template that does not place it.
    const below = [...tpl.sectionOrder, ...(tpl.sectionOrder.includes("booking") ? [] : ["booking"])].filter((id) => !owned.includes(id));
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
    expect(pub.querySelector("h1")?.textContent).toContain("Test Pro");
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

describe("applying a template", () => {
  it.each(named(CARD_TEMPLATES_V2))("%s never deletes content, and Undo puts the old look back", (_n, tpl) => {
    const next = applyTemplateSections(tpl, FILLED);
    for (const s of FILLED) expect(next.find((n) => n.id === s.id)?.content).toEqual(s.content);
    const bookingWasOn = FILLED.some((s) => s.id === "booking" && s.enabled);
    expect(next.filter((s) => s.enabled).map((s) => s.id)).toEqual(["hero", ...tpl.sectionOrder, ...(bookingWasOn && !tpl.sectionOrder.includes("booking") ? ["booking"] : [])]);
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
    expect(onPreview).toHaveBeenLastCalledWith(first);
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

  it("filters by Free and Pro, hides Motion until there are Motion templates, and locks Pro on the Free plan", () => {
    show(false);
    expect(screen.queryByRole("button", { name: "Motion" })).toBeNull();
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
      text={templateTextOf(theme_json, id)} settings={templateSettingsOf(theme_json, id)}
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

    it("accepts MP4 or WebM up to 25 MB and 30 seconds, nothing else", () => {
      expect(COVER_VIDEO_LIMITS).toMatchObject({ maxBytes: 25 * 1024 * 1024, maxSeconds: 30 });
      expect(coverVideoProblem({ type: "video/mp4", size: 25 * 1024 * 1024 })).toBeNull();
      expect(coverVideoProblem({ type: "video/webm", size: 1024 })).toBeNull();
      expect(coverVideoProblem({ type: "video/mp4", size: 25 * 1024 * 1024 + 1 })).toMatch(/25 MB/);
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

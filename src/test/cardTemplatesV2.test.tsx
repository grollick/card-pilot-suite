import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent, screen, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import {
  CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook, applyTemplateSections, pickTemplateLookFields,
  activeWholeTemplateId, getWholeTemplate, hasCustomColours, isProTemplate, suggestedTemplateIdsV2, themeForPlan,
  templateTextOf, withTemplateText, type WholeCardTemplate,
} from "@/lib/cardTemplates";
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
  return top.outerHTML;
}
const list = (root: HTMLElement, sel: string, attr: string) => [...root.querySelectorAll(sel)].map((n) => n.getAttribute(attr)!);
const named = (ts: WholeCardTemplate[]) => ts.map((t) => [t.name, t] as const);
const tplOf = (id: string) => getWholeTemplate(id)!;

describe("template set two", () => {
  it("has the eight free and six Pro templates of this batch, each with its own layout", () => {
    const names = (pro: boolean) => CARD_TEMPLATES_V2.filter((t) => isProTemplate(t) === pro).map((t) => t.name);
    expect(names(false)).toEqual(["Horizon", "Panel", "Float", "Backdrop", "Ledger", "Storefront", "Work Truck", "Portfolio"]);
    expect(names(true)).toEqual(["Luxe", "Aurora", "Magazine", "Bento", "Blueprint", "Neon"]);
    expect(new Set(CARD_TEMPLATES_V2.map((t) => t.tokens.header.layout)).size).toBe(14);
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
  const WORDING = { themeJson: { template_text: { work_truck: { tagline: "Thunder Bay and area" }, blueprint: { license: "TEST-0001" } } } };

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
    expect(pubText).not.toMatch(/Example|\bPRO\b|Dan Ortiz|555|since 20|Est\. /);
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

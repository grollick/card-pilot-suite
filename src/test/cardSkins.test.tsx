import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { CARD_TEMPLATES_V2, buildTemplateLook, applyTemplateSections, hasCustomColours, type WholeCardTemplate } from "@/lib/cardTemplates";
import { resolveThemeFromJson } from "@/lib/cardTokens";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import { logoSettingsOf } from "@/lib/cardLogo";
import { SKIN_OF_TEMPLATE, SKIN_HERO_TEMPLATES, dockActions, roman, skinFacts, skinForTemplate, skinLook, skinWords } from "@/lib/cardSkins";
import { bookingPicks } from "@/hooks/useBookingPicks";
import { TESTIMONIAL_LABEL } from "@/lib/reviewKinds";

/**
 * Premium section skins. Every Pro and Motion template draws the whole card below its top in its skin
 * (one marker per part, the same on the public card and in the editor preview); free templates keep the
 * standard sections; nothing is invented and nothing depends on motion to be seen.
 */

class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
vi.stubGlobal("ResizeObserver", QuietObserver);
vi.stubGlobal("requestIdleCallback", () => 0);

const PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };
const PROFILE: Record<string, any> = {
  id: "u1", name: "Dana Test", handle: "example-pro", company: "Test Plumbing", city: "Thunder Bay",
  avatar_url: "https://example.com/me.jpg", phone: "555-0100", email: "pro@example.com", primary_cta: "call",
  style_pack: null, plan: "pro", is_on_duty: true, professions: { name: "Plumber", category: "home_trade" },
};
const CTAS = [
  { id: "call", label: "Call", enabled: true, isPrimary: true },
  { id: "text", label: "Text", enabled: true, isPrimary: false },
  { id: "quote", label: "Get a quote", enabled: true, isPrimary: false },
  { id: "book", label: "Book Now", enabled: true, isPrimary: false },
];
const CONTENT: Record<string, any> = {
  about: { text: "Example about text." },
  services: { items: [{ name: "Drain cleaning", description: "Example service", price: "100" }, { name: "Leak repair" }, { name: "Water heaters" }] },
  testimonials: { testimonials: [{ name: "Example Person", text: "Typed in by the pro.", role: "Homeowner" }] },
  gallery: { images: [{ url: "https://example.com/1.jpg", caption: "Example caption" }, { url: "https://example.com/2.jpg" }, { url: "https://example.com/3.jpg" }, { url: "https://example.com/4.jpg" }] },
  social: { links: [{ platform: "facebook", url: "https://example.com/fb" }] },
  contact: { heading: "Get in touch" },
};
const ON = ["hero", "about", "services", "gallery", "testimonials", "booking", "contact", "social"];
const FILLED = DEFAULT_SECTIONS.map((s) => ({ ...s, enabled: ON.includes(s.id), content: CONTENT[s.id] ?? (s as any).content }));
const EMPTY = DEFAULT_SECTIONS.map((s) => ({ ...s, enabled: ON.includes(s.id), content: {} }));
const BASE = { cover_url: "https://example.com/cover.jpg", cta_config: CTAS, scan_to_save: false };
const HOURS = [1, 2, 3, 4, 5].map((d) => ({ day_of_week: d, start_time: "09:00", end_time: "17:00" }));

let publicData: any = null;
let reviews: any[] = [];
vi.mock("@/hooks/useCard", async (orig) => ({ ...(await orig<any>()), usePublicCard: () => ({ data: publicData, isLoading: false, isError: false }) }));
vi.mock("@/hooks/useReviews", async (orig) => ({ ...(await orig<any>()), usePublicReviews: () => ({ data: reviews }) }));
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
  const chain: any = new Proxy(function () {}, { get: (_t, prop) => (prop === "then" ? (resolve: any) => resolve(answer) : chain), apply: () => chain });
  return { supabase: chain };
});

import PublicCard from "@/modules/public/pages/PublicCard";
import CardBuilderPreview from "@/modules/card/components/CardBuilderPreview";

const PRO = CARD_TEMPLATES_V2.filter((t) => t.tier === "pro");
const FREE = CARD_TEMPLATES_V2.filter((t) => t.tier !== "pro");
const named = (list: WholeCardTemplate[]) => list.map((t) => [t.name, t] as const);

function cardFor(tpl: WholeCardTemplate, o: { sections?: any[]; themeJson?: Record<string, any> } = {}) {
  const theme_json = { ...BASE, ...buildTemplateLook(tpl, BASE, { keepColours: false }), ...(o.themeJson ?? {}) };
  // Every section under test stays on, whatever the template's own order lists.
  const sections = (applyTemplateSections(tpl, (o.sections ?? FILLED) as any) as any[]).map((s) => ({ ...s, enabled: ON.includes(s.id) }));
  return { theme_json, sections };
}
function renderPublic(tpl: WholeCardTemplate, o: { sections?: any[]; themeJson?: Record<string, any>; profile?: Record<string, any>; hours?: any[] } = {}) {
  const { theme_json, sections } = cardFor(tpl, o);
  const hours = o.hours ?? HOURS;
  publicData = { profile: { ...PROFILE, ...(o.profile ?? {}) }, card: { theme_json, sections_json: sections, status: "published" }, stylePack: null, services: [], hasAvailability: hours.length > 0, availability: hours, recentViewCount: 0, isDemo: false };
  return render(
    <HelmetProvider><QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/example-pro"]}><Routes><Route path="/:handle" element={<PublicCard />} /></Routes></MemoryRouter>
    </QueryClientProvider></HelmetProvider>,
  ).container;
}
function renderPreview(tpl: WholeCardTemplate, o: { sections?: any[]; onEdit?: (id: string | null) => void } = {}) {
  const { theme_json, sections } = cardFor(tpl, o);
  const lg = logoSettingsOf(theme_json);
  const qc = new QueryClient();
  qc.setQueryData(["estimate-duty-status"], { is_on_duty: true });
  return render(
    <QueryClientProvider client={qc}>
      <CardBuilderPreview
        profile={PROFILE} previewTheme={resolveThemeFromJson(null, PALETTE, theme_json)} currentThemeOverrides={{}} sections={sections as any}
        coverUrl={theme_json.cover_url} coverOffsetY={0} coverFlipX={false} coverHeight={144}
        avatarUrl={PROFILE.avatar_url} avatarBgColor="transparent" avatarRotation={0}
        logoUrl={null} logoFrostedBg={lg.frosted} logoPosition={lg.position} logoSize={lg.size} logoOpacity={lg.opacity} logoGlow={lg.glow} logoPadding={4}
        ctaConfig={CTAS as any} ctaIconsOnly={false} editName={null} editCompany={null} displayJobTitle="Plumber"
        onAvatarChange={vi.fn()} setEditingSection={o.onEdit ?? vi.fn()}
      />
    </QueryClientProvider>,
  ).container;
}
const markers = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-skin-section]")].map((n) => n.dataset.skinSection!);
/** The parts a filled card must show in its skin: every section that is on and that the template's top does not already draw. */
const expected = (tpl: WholeCardTemplate) => [
  "facts", "quick", "footer", "dock",
  ...ON.filter((id) => id !== "hero" && !(tpl.owns ?? []).includes(id)).map((id) => (id === "testimonials" ? "reviews" : id)),
];

beforeEach(() => { cleanup(); reviews = []; });

describe("which template wears which skin", () => {
  it("every Pro and Motion template has a skin, and no free template does", () => {
    for (const t of PRO) expect(skinForTemplate(t.id), t.id).not.toBeNull();
    for (const t of FREE) expect(skinForTemplate(t.id), t.id).toBeNull();
    expect(Object.keys(SKIN_OF_TEMPLATE).sort()).toEqual(PRO.map((t) => t.id).sort());
  });

  it("follows the owner's map", () => {
    const of = (skin: string) => Object.entries(SKIN_OF_TEMPLATE).filter(([, s]) => s === skin).map(([id]) => id).sort();
    expect(of("luxe")).toEqual(["luxe"]);
    expect(of("glass")).toEqual(["aurora", "blob", "holo", "lava", "reel", "snow", "video-showcase", "water"]);
    expect(of("editorial")).toEqual(["cinematic", "kinetic", "letterbox", "magazine", "story", "tape", "video-bubble"]);
    expect(of("tiles")).toEqual(["before_after", "bento", "live", "stack", "video-split", "wallet_pass"]);
    expect(of("technical")).toEqual(["blueprint", "pipeline", "radar", "terminal"]);
    expect(of("neon")).toEqual(["brand_studio", "neon", "spark"]);
  });

  it("Luxe and Aurora no longer lay out sections in their top: the skin carries them", () => {
    for (const id of SKIN_HERO_TEMPLATES) expect(CARD_TEMPLATES_V2.find((t) => t.id === id)!.owns).toEqual([]);
  });

  it("a card saved with Luxe's or Aurora's earlier colours still shows the reference colours, and they are not the pro's own", () => {
    const luxe = CARD_TEMPLATES_V2.find((t) => t.id === "luxe")!;
    const old = { primary: "#E7D6B4", secondary: "#D6CDBD", accent: "#B89F72", background: "#111214" };
    const theme = resolveThemeFromJson(null, PALETTE, { ...buildTemplateLook(luxe, BASE, { keepColours: false }), palette: old });
    expect(skinLook(theme)!.exact).toBe(true);
    expect(hasCustomColours({ palette: old })).toBe(false);
  });
});

describe.each(named(PRO))("%s", (_name, tpl) => {
  it("draws its skin's marker for every section, on the public card and in the editor preview alike", () => {
    const pub = renderPublic(tpl);
    const body = pub.querySelector<HTMLElement>(".sk-body")!;
    expect(body, "skin body").not.toBeNull();
    expect(body.dataset.skin).toBe(SKIN_OF_TEMPLATE[tpl.id]);
    const pubMarks = markers(pub);
    for (const id of expected(tpl)) expect(pubMarks, `public ${id}`).toContain(id);
    // Nothing is drawn twice, and the standard sections are gone.
    expect(new Set(pubMarks).size).toBe(pubMarks.length);
    expect(pub.querySelector("[data-card-slot]")).toBeNull();
    expect(pub.querySelector("[data-sticky-bar]")).toBeNull();
    // The owner's labels from the mockups never reach a real card.
    expect([...pub.querySelectorAll("span, p, div")].some((n) => ["PRO", "Example"].includes((n.textContent ?? "").trim()))).toBe(false);
    cleanup();

    const pre = renderPreview(tpl);
    expect(pre.querySelector<HTMLElement>(".sk-body")!.dataset.skin).toBe(SKIN_OF_TEMPLATE[tpl.id]);
    expect(markers(pre)).toEqual(pubMarks);
    expect(pre.querySelector(".sk-body [data-editor-hint]")).toBeNull();
  });

  it("shows every section with reduced motion: nothing is held back for a scroll-in", () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as any;
    try {
      const pub = renderPublic(tpl);
      for (const id of expected(tpl)) expect(markers(pub), id).toContain(id);
      // A section only waits below its place while "data-reveal" is set on the skin, and it is never set here.
      expect(pub.querySelector("[data-reveal]")).toBeNull();
    } finally { window.matchMedia = original; }
  });

  it("hides empty sections on the public card and shows a hint for them in the editor", () => {
    const pub = renderPublic(tpl, { sections: EMPTY, profile: { city: null }, hours: [] });
    const marks = markers(pub);
    for (const id of ["about", "services", "gallery", "reviews", "social", "booking", "facts"]) expect(marks, id).not.toContain(id);
    expect(pub.querySelector("[data-editor-hint]")).toBeNull();
    expect(marks).toContain("footer");
    cleanup();
    const pre = renderPreview(tpl, { sections: EMPTY });
    expect(pre.querySelector(".sk-body [data-editor-hint]")).not.toBeNull();
  });
});

describe("scroll-in", () => {
  it("with motion on, a section that is never reported as seen is shown anyway", async () => {
    // This test's observer never reports anything, like a browser that stalls: the skin shows its sections regardless.
    const pub = renderPublic(CARD_TEMPLATES_V2.find((t) => t.id === "luxe")!);
    expect(pub.querySelector(".sk-body")!.hasAttribute("data-reveal")).toBe(true);
    await new Promise((r) => setTimeout(r, 1300));
    const parts = [...pub.querySelectorAll<HTMLElement>(".sk-body [data-skin-section]")];
    expect(parts.length).toBeGreaterThan(5);
    for (const part of parts) expect(part.hasAttribute("data-in"), part.dataset.skinSection).toBe(true);
  });

  it("the editor preview never holds a section back", () => {
    const pre = renderPreview(CARD_TEMPLATES_V2.find((t) => t.id === "aurora")!);
    expect(pre.querySelector("[data-reveal]")).toBeNull();
  });
});

describe("free templates", () => {
  it.each(named(FREE))("%s keeps the standard sections: no skin, no skin markers", (_n, tpl) => {
    const pub = renderPublic(tpl);
    expect(pub.querySelector("[data-skin-section]")).toBeNull();
    expect(pub.querySelector(".sk")).toBeNull();
    expect(pub.querySelector("[data-card-slot]")).not.toBeNull();
    cleanup();
    expect(renderPreview(tpl).querySelector("[data-skin-section]")).toBeNull();
  });
});

describe("what a skin shows is the pro's real data", () => {
  const luxe = CARD_TEMPLATES_V2.find((t) => t.id === "luxe")!;
  const aurora = CARD_TEMPLATES_V2.find((t) => t.id === "aurora")!;

  it("facts come only from the town, the hours, the next real opening and the number of services", () => {
    expect(skinFacts({ serviceCount: 0 })).toEqual([]);
    expect(skinFacts({ city: "Thunder Bay", hours: "Mon to Fri, 8 am to 5 pm", serviceCount: 3 })).toEqual([
      { id: "area", value: "Thunder Bay", label: "Service area" },
      { id: "hours", value: "Mon–Fri", label: "8 am to 5 pm" },
      { id: "services", value: "3", label: "Services" },
    ]);
    const picks = [{ iso: "2027-01-04", dow: "MON", day: 4, today: false, times: ["9:00 AM"] }];
    expect(skinFacts({ picks, serviceCount: 1, prefer: "opening" })).toEqual([
      { id: "opening", value: "Mon", unit: "9:00", label: "Next opening" },
      { id: "services", value: "1", label: "Service" },
    ]);
    expect(skinFacts({ picks: [{ ...picks[0], today: true, times: ["2:30 PM"] }], serviceCount: 0, prefer: "opening" })[0]).toEqual({ id: "opening", value: "2:30", unit: "pm", label: "Next opening" });
  });

  it("the booking picker offers only days and times the pro's hours really have", () => {
    const monday = new Date(2027, 0, 4, 7, 0, 0);
    const everyDay = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: "09:00", end_time: "17:00" }));
    const picks = bookingPicks({ availability: everyDay, existingBookings: [], services: [] }, 5, 3, monday)!;
    expect(picks.map((p) => p.dow)).toEqual(["MON", "TUE", "WED", "THU", "FRI"]);
    expect(picks[0]).toMatchObject({ iso: "2027-01-04", day: 4, today: true });
    expect(picks[0].times).toHaveLength(3);
    // One open day a week: every pick is that weekday, a week apart.
    const weekly = bookingPicks({ availability: everyDay.slice(0, 1), existingBookings: [], services: [] }, 3, 3, monday)!;
    expect(new Set(weekly.map((p) => p.dow)).size).toBe(1);
    expect(weekly).toHaveLength(3);
    expect(bookingPicks({ availability: [] })).toBeNull();
    expect(bookingPicks(null)).toBeNull();
  });

  it("a review a customer left carries stars; one the pro typed in is labelled Testimonial, with none", () => {
    reviews = [
      { id: "r1", reviewer_name: "Sam Example", rating: 4, review_text: "Left through the review form.", from_customer: true, created_at: "2026-01-01" },
      { id: "r2", reviewer_name: "Lee Example", rating: 5, review_text: "Added by the pro.", from_customer: false, created_at: "2026-01-02" },
    ];
    const pub = renderPublic(luxe);
    const cards = [...pub.querySelectorAll<HTMLElement>(".sk-rev")];
    expect(cards.map((c) => c.dataset.reviewKind)).toEqual(["customer", "testimonial", "testimonial"]);
    expect(cards[0].querySelector(".sk-stars")!.textContent).toBe("★★★★");
    for (const typed of cards.slice(1)) {
      expect(typed.querySelector(".sk-stars")).toBeNull();
      expect(typed.querySelector(".sk-rev-kind")!.textContent).toBe(TESTIMONIAL_LABEL);
    }
  });

  it("Aurora's stats sit in its top card and are not repeated below", () => {
    const pub = renderPublic(aurora);
    expect(pub.querySelectorAll('[data-skin-section="facts"]')).toHaveLength(1);
    expect(pub.querySelector('[data-v2-top] [data-skin-section="facts"]')).not.toBeNull();
    expect(pub.querySelector('[data-fact="area"] .sk-fact-v')!.textContent).toBe("Thunder Bay");
    expect(pub.querySelector('[data-fact="services"] .sk-fact-v')!.textContent).toBe("3");
  });

  it("the dock uses the pro's own enabled buttons, main one first, three at most", () => {
    expect(dockActions(CTAS).map((a) => a.id)).toEqual(["call", "book", "quote"]);
    expect(dockActions([{ id: "book", isPrimary: false }, { id: "text", isPrimary: true }]).map((a) => a.id)).toEqual(["text", "book"]);
    expect(dockActions([{ id: "vcard" }, { id: "website" }])).toEqual([]);
    const pub = renderPublic(luxe);
    expect([...pub.querySelectorAll<HTMLElement>("[data-dock-action]")].map((b) => b.dataset.dockAction)).toEqual(["call", "book", "quote"]);
  });

  it("numbers the menu and words each skin without a claim", () => {
    expect([1, 2, 3, 4, 9, 14].map(roman)).toEqual(["I", "II", "III", "IV", "IX", "XIV"]);
    for (const skin of ["luxe", "glass", "editorial", "tiles", "technical", "neon"] as const) {
      for (const id of ["about", "services", "gallery", "booking", "contact"]) {
        const [kick, title] = skinWords(skin, id);
        expect(kick && title, `${skin}/${id}`).toBeTruthy();
        expect(`${kick} ${title}`).not.toMatch(/licen|insur|since|guarant|\d/i);
      }
    }
  });
});

describe("editing a Premium card", () => {
  afterEach(() => cleanup());
  it.each(named(PRO.filter((t) => ["luxe", "aurora", "magazine", "bento", "blueprint", "neon"].includes(t.id))))("%s: clicking a part of the skin opens that section's settings", (_n, tpl) => {
    const onEdit = vi.fn();
    const pre = renderPreview(tpl, { onEdit });
    for (const [marker, section] of [["contact", "contact"], ["reviews", "testimonials"], ["booking", "booking"]] as const) {
      const part = pre.querySelector<HTMLElement>(`[data-card-section="${section}"] [data-skin-section="${marker}"]`);
      expect(part, marker).not.toBeNull();
      fireEvent.click(part!);
      expect(onEdit).toHaveBeenLastCalledWith(section);
    }
    // The editor's dock does not follow the screen, so it never covers what is being edited.
    expect(pre.querySelector(".sk-body")!.hasAttribute("data-editor")).toBe(true);
  });
});

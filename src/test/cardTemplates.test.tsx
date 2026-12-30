import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import {
  WHOLE_CARD_TEMPLATES, CARD_TEMPLATES, buildTemplateLook, applyTemplateSections, applyLegacyTemplateSections, pickTemplateLookFields,
  activeWholeTemplateId, hasCustomColours, suggestedWholeTemplateIds, type WholeCardTemplate,
} from "@/lib/cardTemplates";
import { resolveThemeFromJson, contrastRatio, readableOn } from "@/lib/cardTokens";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import { OLDER_LAYOUT_LOGO, logoSettingsOf, logoSpotFor } from "@/lib/cardLogo";
import { fireEvent } from "@testing-library/react";

// jsdom has no IntersectionObserver; the card's sections use one to fade in.
class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
vi.stubGlobal("ResizeObserver", QuietObserver);
// The card records a view when the browser is idle; in tests that timer would outlive the page.
vi.stubGlobal("requestIdleCallback", () => 0);

// ── One pro's card, used for both the public card and the editor preview ──
const PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };
const PROFILE = {
  id: "u1", name: "Example Pro", handle: "example-pro", company: "Example Co", city: "Thunder Bay",
  avatar_url: "https://example.com/me.jpg", phone: "555-0100", email: "pro@example.com", primary_cta: "call",
  style_pack: null, plan: "free", is_on_duty: true, professions: { name: "Plumber", category: "home_trade" },
};
const CTAS = [
  { id: "call", label: "Call", enabled: true, isPrimary: true },
  { id: "text", label: "Text", enabled: true, isPrimary: false },
  { id: "email", label: "Email", enabled: true, isPrimary: false },
];
const CONTENT: Record<string, any> = {
  about: { text: "Example about text." },
  services: { items: [{ name: "Drain cleaning", price: "$100" }, { name: "Leak repair" }, { name: "Water heaters" }] },
  testimonials: { testimonials: [{ name: "Example Customer", text: "Example review text." }] },
  gallery: { images: [{ url: "https://example.com/1.jpg" }, { url: "https://example.com/2.jpg" }, { url: "https://example.com/3.jpg" }] },
  projects: { items: [{ title: "Example job", beforeImage: "https://example.com/b.jpg", afterImage: "https://example.com/a.jpg" }] },
  social: { links: [{ platform: "facebook", url: "https://example.com/fb" }] },
};
const FILLED_SECTIONS = DEFAULT_SECTIONS.map((s) => ({ ...s, content: CONTENT[s.id] }));
const BASE_THEME_JSON = {
  cover_url: "https://example.com/cover.jpg", logo_url: "https://example.com/logo.png",
  cta_config: CTAS, scan_to_save: false, cardLayout: "modern",
};
// Monday to Sunday, 9 to 5, so there are always open times to show.
const HOURS = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day_of_week: d, start_time: "09:00", end_time: "17:00" }));

let publicData: any = null;

vi.mock("@/hooks/useCard", async (orig) => ({ ...(await orig<any>()), usePublicCard: () => ({ data: publicData, isLoading: false, isError: false }) }));
vi.mock("@/hooks/useReviews", async (orig) => ({ ...(await orig<any>()), usePublicReviews: () => ({ data: [] }) }));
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

type Extra = Record<string, any>;
function cardFor(tpl: WholeCardTemplate, extra: Extra = {}) {
  const theme_json: Record<string, any> = { ...BASE_THEME_JSON, ...buildTemplateLook(tpl, BASE_THEME_JSON, { keepColours: false }), ...extra };
  const sections = applyTemplateSections(tpl, FILLED_SECTIONS);
  return { theme_json, sections };
}

function renderPublic(tpl: WholeCardTemplate, extra: Extra = {}) {
  const { theme_json, sections } = cardFor(tpl, extra);
  publicData = {
    profile: PROFILE, card: { theme_json, sections_json: sections, status: "published" },
    stylePack: null, services: [], hasAvailability: true, recentViewCount: 0, isDemo: false,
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

function renderPreview(tpl: WholeCardTemplate, extra: Extra = {}, onEditLogo?: () => void) {
  const { theme_json, sections } = cardFor(tpl, extra);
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
        onEditLogo={onEditLogo}
        ctaConfig={CTAS} ctaIconsOnly={false}
        editName={null} editCompany={null} displayJobTitle="Plumber"
        onAvatarChange={vi.fn()} setEditingSection={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

const html = (root: HTMLElement, sel: string) => root.querySelector(sel)?.outerHTML ?? null;
const list = (root: HTMLElement, sel: string, attr: string) => [...root.querySelectorAll(sel)].map((n) => n.getAttribute(attr)!);
const uniq = (a: string[]) => [...new Set(a)];

describe("whole-card templates: the public card matches the editor preview", () => {
  beforeEach(() => cleanup());

  it("there are eight templates, each with its own hero, buttons, order and section style", () => {
    expect(WHOLE_CARD_TEMPLATES).toHaveLength(8);
    const distinct = (pick: (t: WholeCardTemplate) => string) => new Set(WHOLE_CARD_TEMPLATES.map(pick)).size;
    expect(distinct((t) => t.tokens.header.layout)).toBe(8);
    expect(distinct((t) => t.sectionOrder.join(","))).toBe(8);
    expect(distinct((t) => t.tokens.button.layout)).toBeGreaterThanOrEqual(6);
    expect(distinct((t) => `${t.tokens.section.cardStyle}/${t.tokens.section.headingStyle}/${t.tokens.radius.card}/${t.fonts.primary}`)).toBe(8);
  });

  it.each(WHOLE_CARD_TEMPLATES.map((t) => [t.name, t] as const))("%s looks the same on the public card and in the editor", (_name, tpl) => {
    const pub = renderPublic(tpl).container;
    const pubHero = html(pub, "[data-template-hero]");
    const pubActions = html(pub, "[data-card-actions]");
    const pubName = pub.querySelector("h1")?.textContent;
    const pubOrder = list(pub, "[data-card-slot]", "data-card-slot");
    const pubFrames = uniq(list(pub, "[data-card-frame]", "data-card-frame"));
    const pubHeadings = uniq(list(pub, "[data-card-heading]", "data-card-heading"));
    cleanup();

    const pre = renderPreview(tpl).container;
    // The top of the card: the very same markup in both places.
    expect(html(pre, "[data-template-hero]")).toBe(pubHero);
    expect(html(pre, "[data-card-actions]")).toBe(pubActions);
    expect(pubActions).not.toBeNull();
    expect(pre.querySelector("h1")?.textContent).toBe(pubName);
    expect(pre.querySelector("[data-editor-hint]")).toBeNull();
    if (tpl.id !== "classic") expect(pubHero).toContain(`data-template-hero="${tpl.tokens.header.layout}"`);

    // Sections come in the template's order, followed by enabled sections it did not list.
    const preOrder = list(pre, "[data-card-section]", "data-card-section").filter((id) => id !== "hero");
    const expectedOrder = applyTemplateSections(tpl, FILLED_SECTIONS).filter((s) => s.enabled && s.id !== "hero").map((s) => s.id);
    expect(preOrder).toEqual(expectedOrder);
    const shared = preOrder.filter((id) => pubOrder.includes(id));
    expect(shared.length).toBeGreaterThanOrEqual(3);
    expect(pubOrder.filter((id) => shared.includes(id))).toEqual(shared);

    // Same section style and heading style.
    expect(uniq(list(pre, "[data-card-frame]", "data-card-frame"))).toEqual(pubFrames);
    expect(pubFrames).toEqual([tpl.tokens.section.cardStyle]);
    expect(uniq(list(pre, "[data-card-heading]", "data-card-heading"))).toEqual(pubHeadings);
    expect(pubHeadings).toEqual([tpl.tokens.section.headingStyle]);
  });
});

describe("a template on a card with nothing filled in yet", () => {
  beforeEach(() => cleanup());
  const EMPTY = DEFAULT_SECTIONS.map((s) => ({ ...s, content: undefined }));

  it.each(WHOLE_CARD_TEMPLATES.map((t) => [t.name, t] as const))("%s: hints show in the editor only, and the public card shows no empty section", (_n, tpl) => {
    const theme_json = buildTemplateLook(tpl, {}, { keepColours: false });
    const sections = applyTemplateSections(tpl, EMPTY);
    publicData = {
      profile: { ...PROFILE, avatar_url: null }, card: { theme_json, sections_json: sections, status: "published" },
      stylePack: null, services: [], hasAvailability: false, recentViewCount: 0, isDemo: false,
    };
    const pub = render(
      <HelmetProvider><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/example-pro"]}><Routes><Route path="/:handle" element={<PublicCard />} /></Routes></MemoryRouter>
      </QueryClientProvider></HelmetProvider>,
    ).container;
    expect(pub.querySelector("[data-editor-hint]")).toBeNull();
    const shown = list(pub, "[data-card-slot]", "data-card-slot");
    for (const id of ["gallery", "projects", "services", "testimonials", "booking", "quote_calculator", "social"]) expect(shown).not.toContain(id);
    expect(pub.querySelector("h1")?.textContent).toBe("Example Pro");
    cleanup();

    const pre = render(
      <QueryClientProvider client={new QueryClient()}>
        <CardBuilderPreview
          profile={{ ...PROFILE, avatar_url: null }}
          previewTheme={resolveThemeFromJson(null, PALETTE, theme_json)}
          currentThemeOverrides={{}}
          sections={sections as any}
          coverUrl={null} coverOffsetY={0} coverFlipX={false} coverHeight={144}
          avatarUrl={null} avatarBgColor="transparent" avatarRotation={0}
          logoUrl={null} logoFrostedBg logoPosition="top-right" logoSize="medium" logoOpacity={100} logoPadding={4}
          ctaConfig={CTAS} ctaIconsOnly={false}
          editName={null} editCompany={null} displayJobTitle="Plumber"
          onAvatarChange={vi.fn()} setEditingSection={vi.fn()}
        />
      </QueryClientProvider>,
    ).container;
    // Every section the template wants is there to click on, even with nothing in it yet.
    const expectedEmptyOrder = applyTemplateSections(tpl, EMPTY).filter((s) => s.enabled && s.id !== "hero").map((s) => s.id);
    expect(list(pre, "[data-card-section]", "data-card-section").filter((id) => id !== "hero")).toEqual(expectedEmptyOrder);
    if (tpl.sectionOrder.includes("gallery")) expect(pre.textContent).toContain("Add photos");
    if (tpl.id === "showcase") expect(pre.textContent).toContain("Add 3 photos to your gallery");
    if (tpl.id === "bold_banner") expect(pre.textContent).toContain("Add your logo");
  });
});

describe("applying a template", () => {
  const filled = FILLED_SECTIONS;

  it.each(WHOLE_CARD_TEMPLATES.map((t) => [t.name, t] as const))("%s never deletes content, and Undo fields put the old look back", (_n, tpl) => {
    const next = applyTemplateSections(tpl, filled);
    // Every section is still there with exactly the content it had.
    for (const s of filled) expect(next.find((n) => n.id === s.id)?.content).toEqual(s.content);
    const wanted = new Set(["hero", ...tpl.sectionOrder]);
    const expectedEnabled = [
      "hero", ...tpl.sectionOrder,
      ...filled.filter((s) => !wanted.has(s.id) && s.enabled).map((s) => s.id),
    ];
    expect(next.filter((s) => s.enabled).map((s) => s.id)).toEqual(expectedEnabled);
    expect(next.filter((s) => !s.enabled).map((s) => s.id)).toEqual(filled.filter((s) => !s.enabled && !wanted.has(s.id)).map((s) => s.id));

    const before = { cover_url: "c", logo_url: "l", cta_config: CTAS, job_title: "Plumber", palette: { primary: "#111111" }, tokens: { header: { layout: "cover", avatarBannerText: "Hi" } } };
    const look = buildTemplateLook(tpl, before, { keepColours: false });
    const after = { ...before, ...look };
    // Photos, wording and buttons are not touched; settings the template does not own stay.
    expect(after.cover_url).toBe("c");
    expect(after.cta_config).toBe(CTAS);
    expect(after.job_title).toBe("Plumber");
    expect(after.tokens.header.avatarBannerText).toBe("Hi");
    expect(activeWholeTemplateId(after)).toBe(tpl.id);
    // Undo: writing the saved fields back gives exactly the look from before.
    expect({ ...after, ...pickTemplateLookFields(before) }).toEqual({ ...before, cardLayout: undefined, template_id: undefined, style_preset_id: undefined });
  });

  it("the older profession-template chooser also keeps section choices and Social content", () => {
    for (const tpl of CARD_TEMPLATES) {
      for (const id of ["social", "projects", "quote_calculator", "quote_request"]) {
        for (const enabled of [true, false]) {
          const sections = filled.map((s) => s.id === id ? { ...s, enabled } : s);
          const next = applyLegacyTemplateSections(tpl, sections);
          const result = next.find((s) => s.id === id)!;
          const templateSection = tpl.sections.find((s) => s.id === id);
          expect(result.enabled, `${tpl.id}/${id}/${enabled}`).toBe(enabled || templateSection?.enabled === true);
          expect(result.content, `${tpl.id}/${id} content`).toEqual(sections.find((s) => s.id === id)?.content);
        }
      }
      const wanted = new Set(tpl.sections.map((s) => s.id));
      expect(applyLegacyTemplateSections(tpl, filled).filter((s) => !wanted.has(s.id)).map((s) => s.id), `${tpl.id} unlisted order`)
        .toEqual(filled.filter((s) => !wanted.has(s.id)).map((s) => s.id));
    }
  });

  it("Keep my colours keeps the pro's palette and still changes the layout", () => {
    const mine = { palette: { primary: "#7a1f1f", secondary: "#222222", accent: "#c2410c", background: "#ffffff" } };
    expect(hasCustomColours(mine)).toBe(true);
    expect(hasCustomColours({})).toBe(false);
    // Colours a template brought are not the pro's own, so the switch stays off for the next template.
    for (const t of WHOLE_CARD_TEMPLATES) expect(hasCustomColours({ palette: t.palette })).toBe(false);
    const tpl = WHOLE_CARD_TEMPLATES.find((t) => t.id === "bold_banner")!;
    const kept = buildTemplateLook(tpl, mine, { keepColours: true });
    expect(kept.palette).toEqual(mine.palette);
    expect(kept.tokens.header.layout).toBe("banner");
    expect(buildTemplateLook(tpl, mine, { keepColours: false }).palette).toEqual(tpl.palette);
  });

  it("suggests two templates for the pro's trade", () => {
    expect(suggestedWholeTemplateIds("Plumber")).toEqual(["on_call", "split_pro"]);
    expect(suggestedWholeTemplateIds("Barber")[0]).toBe("booking_first");
    expect(suggestedWholeTemplateIds("Snow Removal")[0]).toBe("on_call");
    expect(suggestedWholeTemplateIds("Landscaper")[0]).toBe("full_photo");
    for (const trade of ["Plumber", "Barber", "Realtor", "Something Else", ""]) {
      const ids = suggestedWholeTemplateIds(trade);
      expect(new Set(ids).size).toBe(2);
      for (const id of ids) expect(WHOLE_CARD_TEMPLATES.some((t) => t.id === id)).toBe(true);
    }
  });

  it("template colours are brand blue and orange and read at AA", () => {
    for (const t of WHOLE_CARD_TEMPLATES) {
      expect(t.palette.accent).toBe("#C2410C");
      expect(contrastRatio(t.palette.primary, t.palette.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.palette.secondary, t.palette.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(readableOn(t.palette.primary), t.palette.primary)).toBeGreaterThanOrEqual(4.5);
    }
    // White over the lightest part of the Full Photo fade that text can sit on (62% black) passes AA even on a white photo.
    const overWhite = Math.round(255 * (1 - 0.62));
    const hex = `#${overWhite.toString(16).padStart(2, "0").repeat(3)}`;
    expect(contrastRatio("#FFFFFF", hex)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("company logo on the six older templates and the full-width layout", () => {
  beforeEach(() => cleanup());
  const SIX = ["split_pro", "photo", "minimal", "compact", "mosaic", "oncall"];
  const older = WHOLE_CARD_TEMPLATES.filter((t) => SIX.includes(t.tokens.header.layout));
  const logos = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-template-hero] [data-card-logo]")];

  it("each of the six has one spot on record", () => {
    expect(older.map((t) => t.tokens.header.layout).sort()).toEqual([...SIX].sort());
    for (const layout of [...SIX, "modern"]) expect(OLDER_LAYOUT_LOGO[layout], layout).toBeTruthy();
  });

  it.each(older.map((t) => [t.name, t] as const))("%s: the logo shows once, the same on the public card and in the editor, and nothing shows without one", (_n, tpl) => {
    const layout = tpl.tokens.header.layout;
    const pub = renderPublic(tpl).container;
    const found = logos(pub);
    expect(found).toHaveLength(1);
    expect(found[0].querySelector("img")!.getAttribute("src")).toBe(BASE_THEME_JSON.logo_url);
    expect(found[0].getAttribute("data-logo-spot")).toBe(logoSpotFor(layout, "top-right"));
    const pubHtml = found[0].outerHTML;
    cleanup();
    const pre = logos(renderPreview(tpl).container);
    expect(pre).toHaveLength(1);
    expect(pre[0].outerHTML).toBe(pubHtml);
    cleanup();

    const bare = renderPublic(tpl, { logo_url: null }).container;
    expect(bare.querySelector("[data-card-logo]")).toBeNull();
    expect(bare.querySelector("[data-logo-hint]")).toBeNull();
    expect(bare.querySelector("[data-logo-row]")).toBeNull();
  });

  it.each(older.map((t) => [t.name, t] as const))("%s: the logo never sits on the name, the photo or a button, at any size or position", (_n, tpl) => {
    const layout = tpl.tokens.header.layout;
    for (const logo_position of ["top-left", "top-right", "beside-name"]) {
      for (const logo_size of ["small", "xxl"]) {
        const [logo] = logos(renderPublic(tpl, { logo_position, logo_size }).container);
        const tag = `${layout} ${logo_position} ${logo_size}`;
        expect(logo, tag).toBeTruthy();
        expect(logo.closest("h1, button, a, [data-card-avatar], [data-card-actions]"), tag).toBeNull();
        expect(logo.querySelector("h1, button"), tag).toBeNull();
        // Never wider than under half the card, so a wide logo cannot push the name out.
        expect(logo.style.maxWidth, tag).toMatch(/46%/);
        if (layout === "mosaic") {
          // The one corner badge: over the photos at the top, on the side the pro chose.
          expect(logo.style.position, tag).toBe("absolute");
          expect(logo.style.top, tag).toBe("12px");
          expect(logo.style[logo_position === "top-left" ? "left" : "right"], tag).toBe("12px");
        } else {
          // Everywhere else it takes its own room in the layout.
          expect(logo.style.position, tag).not.toBe("absolute");
          expect(logo.style.position, tag).not.toBe("fixed");
        }
        cleanup();
      }
    }
  });

  it.each(older.map((t) => [t.name, t] as const))("%s: size, opacity and the white backing follow the pro's settings", (_n, tpl) => {
    const read = (extra: Extra) => { const el = logos(renderPublic(tpl, extra).container)[0]; const out = { h: parseFloat(el.style.height), bg: el.style.background, op: el.style.opacity }; cleanup(); return out; };
    const small = read({ logo_size: "small" }), mid = read({}), big = read({ logo_size: "xxl" });
    expect(small.h).toBeLessThan(mid.h);
    expect(big.h).toBeGreaterThan(mid.h);
    expect(mid.bg).toContain("255");
    expect(read({ logo_frosted_bg: false }).bg).toBe("transparent");
    expect(read({ logo_opacity: 50 }).op).toBe("0.5");
  });

  it.each(older.map((t) => [t.name, t] as const))("%s: in the editor the logo, or \"Add your logo\", opens the logo settings", (_n, tpl) => {
    const open = vi.fn();
    const withLogo = renderPreview(tpl, {}, open).container;
    fireEvent.click(logos(withLogo)[0]);
    expect(open).toHaveBeenCalledTimes(1);
    cleanup();
    const none = renderPreview(tpl, { logo_url: null }, open).container;
    expect(none.querySelector("[data-card-logo]")).toBeNull();
    const hint = none.querySelector<HTMLElement>("[data-template-hero] [data-logo-hint]")!;
    expect(hint.textContent).toContain("Add your logo");
    fireEvent.click(hint);
    expect(open).toHaveBeenCalledTimes(2);
  });

  describe("full-width layout", () => {
    const modern = (extra: Extra = {}) => {
      publicData = {
        profile: PROFILE, card: { theme_json: { ...BASE_THEME_JSON, ...extra }, sections_json: FILLED_SECTIONS, status: "published" },
        stylePack: null, services: [], hasAvailability: true, recentViewCount: 0, isDemo: false,
      };
      return render(
        <HelmetProvider><QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={["/example-pro"]}><Routes><Route path="/:handle" element={<PublicCard />} /></Routes></MemoryRouter>
        </QueryClientProvider></HelmetProvider>,
      ).container;
    };
    const all = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-card-logo]")];

    it("shows the logo once in the chosen top corner of the cover, with the pro's size", () => {
      const right = all(modern());
      expect(right).toHaveLength(1);
      expect(right[0].getAttribute("data-logo-spot")).toBe("right");
      expect(right[0].style.right).toBe("12px");
      expect(right[0].closest("h1, button, a")).toBeNull();
      const mid = parseFloat(right[0].style.height);
      cleanup();
      const left = all(modern({ logo_position: "top-left", logo_size: "xxl", logo_opacity: 60 }));
      expect(left).toHaveLength(1);
      expect(left[0].style.left).toBe("12px");
      expect(parseFloat(left[0].style.height)).toBeGreaterThan(mid);
      expect(left[0].style.opacity).toBe("0.6");
    });

    it("by the name: on a line of its own above the name", () => {
      const [logo] = all(modern({ logo_position: "beside-name" }));
      expect(logo.getAttribute("data-logo-spot")).toBe("name");
      expect(logo.style.position).not.toBe("absolute");
      expect(logo.parentElement!.hasAttribute("data-logo-row")).toBe(true);
      expect(logo.closest("h1")).toBeNull();
    });

    it("shows nothing without a logo", () => {
      const root = modern({ logo_url: null });
      expect(root.querySelector("[data-card-logo]")).toBeNull();
      expect(root.querySelector("[data-logo-hint]")).toBeNull();
    });
  });
});

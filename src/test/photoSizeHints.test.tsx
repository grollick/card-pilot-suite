import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/pointerLocks", () => ({ clearPointerLocksSoon: () => {}, clearPointerLocks: () => {} }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "user-1" }, session: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = { data: null, error: null, count: 0 };
  const chain: any = new Proxy(function () {}, {
    get: (_t, prop) => (prop === "then" ? (resolve: any) => resolve(answer) : prop === "getPublicUrl" ? () => ({ data: { publicUrl: "https://files.example.com/p.png" } }) : chain),
    apply: () => chain,
  });
  return { supabase: chain };
});
// A picked file's size comes from its name here ("800x600.png"), because this test environment cannot decode pictures.
vi.mock("@/lib/photoSizes", async (orig) => {
  const real = await orig<any>();
  const fromName = async (f: any) => { const m = /(\d+)x(\d+)/.exec(f?.name ?? ""); return m ? { w: +m[1], h: +m[2] } : null; };
  return { ...real, imageSizeOf: fromName, videoSizeOf: fromName };
});
vi.mock("@/lib/logoUpload", async (orig) => ({ ...(await orig<any>()), uploadCardLogo: async () => "https://files.example.com/logo.png" }));
vi.mock("@/hooks/useProjects", () => ({
  useProjects: () => ({ data: [], isLoading: false }),
  useCreateProject: () => ({ mutateAsync: async () => {}, isPending: false }),
  useDeleteProject: () => ({ mutate: () => {}, isPending: false }),
}));
let cardTheme: Record<string, any> = {};
vi.mock("@/hooks/useCard", async (orig) => ({ ...(await orig<any>()), useCard: () => ({ data: { theme_json: cardTheme } }), useProfile: () => ({ data: { handle: "example" } }) }));

(globalThis as any).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

import PhotoSizeHint from "@/components/PhotoSizeHint";
import CardPhotoTools from "@/modules/card/components/CardPhotoTools";
import LogoUploader from "@/modules/card/components/LogoUploader";
import CardVideoPanel from "@/modules/card/components/CardVideoPanel";
import TemplateSettingsPanel from "@/modules/card/components/TemplateSettingsPanel";
import SectionEditor from "@/modules/card/components/SectionEditor";
import StepPhoto from "@/modules/onboarding/components/StepPhoto";
import BrandKitSettings from "@/modules/settings/components/BrandKitSettings";
import ProjectsPage from "@/modules/marketplace/pages/ProjectsPage";
import { CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook, getWholeTemplate } from "@/lib/cardTemplates";
import { LOGO_MIN_PX, photoAdvice, photoCheck, photoHintText, photoTemplateIdOf, type PhotoSpot } from "@/lib/photoSizes";

const ALL = [...WHOLE_CARD_TEMPLATES, ...CARD_TEMPLATES_V2];
const hint = (spot: string, root: ParentNode = document) => root.querySelector(`[data-photo-hint="${spot}"]`)?.textContent ?? null;
const warnings = (root: ParentNode = document) => [...root.querySelectorAll("[data-photo-warning]")].map((n) => n.getAttribute("data-photo-warning"));
const LOGO_TEXT = "Square or wide logo, PNG or SVG with a transparent background works best, at least 400 px.";
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);
const pick = (input: Element, name: string, type = "image/png") => fireEvent.change(input, { target: { files: [new File(["x"], name, { type })] } });

describe("picture size advice", () => {
  it("every template keeps its measured picture boxes beside its definition", () => {
    expect(ALL).toHaveLength(45);
    for (const t of ALL) {
      expect(t.photo, t.id).toBeTruthy();
      expect(t.photo!.gallery, `${t.id} gallery`).toBeTruthy();
      for (const box of Object.values(t.photo!)) { expect(box[0]).toBeGreaterThan(20); expect(box[1]).toBeGreaterThan(20); expect(box[0]).toBeLessThanOrEqual(390); }
    }
  });

  it("recommends at least twice the box the template draws, in round numbers", () => {
    for (const t of ALL) {
      for (const spot of ["avatar", "cover", "gallery"] as const) {
        const a = photoAdvice(spot, t.id);
        expect(a.shown, `${t.id} ${spot}`).toBe(!!t.photo![spot]);
        expect(a.w, `${t.id} ${spot} width`).toBeGreaterThanOrEqual(a.box[0] * 2);
        expect(a.h, `${t.id} ${spot} height`).toBeGreaterThanOrEqual(a.box[1] * 2);
        expect(a.w % 10).toBe(0); expect(a.h % 10).toBe(0);
        if (a.shown) expect(a.box).toEqual(t.photo![spot]);
      }
    }
  });

  it("gives a tall cover on Backdrop, Float and Cinematic and a short one on Horizon and Storefront", () => {
    expect(photoHintText(photoAdvice("cover", "backdrop"))).toBe("Best: 900 × 1600 px (tall 9:16), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("cover", "cinematic"))).toBe("Best: 800 × 1200 px (tall 2:3), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("cover", "float"))).toBe("Best: 800 × 800 px (square), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("cover", "horizon"))).toBe("Best: 900 × 600 px (wide 3:2), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("cover", "storefront"))).toBe("Best: 800 × 400 px (wide 2:1), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("cover", null))).toBe("Best: 900 × 300 px (very wide 3:1), JPG or PNG, under 5 MB.");
    // Panel has no cover: the hint says so rather than inventing a box.
    expect(photoHintText(photoAdvice("cover", "panel"))).toContain("Your current template does not show a cover photo.");
    expect(photoHintText(photoAdvice("avatar", "horizon"))).toBe("Best: 400 × 400 px (square), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("gallery", "story"))).toBe("Best: 900 × 1600 px (tall 9:16), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("compare", "before_after"))).toBe("Best: 1200 × 1200 px (square), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("compare", "horizon"))).toBe("Best: 1200 × 900 px (wide 4:3), JPG or PNG, under 5 MB.");
    expect(photoHintText(photoAdvice("coverVideo", "cinematic"))).toBe("Best: 720 × 1280 px (tall 9:16), MP4 or WebM, up to 2 minutes and 100 MB.");
    expect(photoHintText(photoAdvice("logo"))).toBe(LOGO_TEXT);
  });

  it("knows which template a saved card wears", () => {
    expect(photoTemplateIdOf(null)).toBeNull();
    expect(photoTemplateIdOf({ cardLayout: "modern" })).toBe("modern");
    for (const t of CARD_TEMPLATES_V2) expect(photoTemplateIdOf(buildTemplateLook(t, {}, { keepColours: false }))).toBe(t.id);
    expect(photoTemplateIdOf(buildTemplateLook(getWholeTemplate("full_photo")!, {}, { keepColours: false }))).toBe("full_photo");
  });

  it("flags a small picture and a wrong shape, and not a good one", () => {
    const cover = photoAdvice("cover", "horizon"); // box 358 × 250
    expect(photoCheck(cover, { w: 900, h: 600 })).toEqual({ small: false, crop: false });
    expect(photoCheck(cover, { w: 1600, h: 1200 })).toEqual({ small: false, crop: false });
    expect(photoCheck(cover, { w: 500, h: 350 })).toEqual({ small: true, crop: false });
    expect(photoCheck(cover, { w: 900, h: 1600 })).toEqual({ small: false, crop: true });
    expect(photoCheck(cover, { w: 300, h: 900 })).toEqual({ small: true, crop: true });
    expect(photoCheck(cover, null)).toEqual({ small: false, crop: false });
    const logo = photoAdvice("logo");
    expect(photoCheck(logo, { w: 64, h: 64 }).small).toBe(true);
    expect(photoCheck(logo, { w: 64, h: 64 }, true).small).toBe(false); // an SVG is sharp at any size
    expect(photoCheck(logo, { w: LOGO_MIN_PX, h: 120 })).toEqual({ small: false, crop: false });
    // Small gallery tiles open the whole picture on tap, so their shape is not a warning; large ones are.
    expect(photoCheck(photoAdvice("gallery", "horizon"), { w: 900, h: 1600 }).crop).toBe(false);
    expect(photoCheck(photoAdvice("gallery", "story"), { w: 1600, h: 900 }).crop).toBe(true);
    expect(photoCheck(photoAdvice("gallery", "horizon"), { w: 600, h: 450 }).small).toBe(true);
  });
});

describe("picture size hints on screen", () => {
  beforeEach(() => { cleanup(); cardTheme = {}; });

  it("shows the two notes with their wording, and the Reposition link only where there is one", () => {
    const go = vi.fn();
    const { rerender } = render(<PhotoSizeHint spot="cover" templateId="horizon" size={{ w: 300, h: 900 }} onReposition={go} />);
    expect(warnings()).toEqual(["small", "crop"]);
    expect(document.querySelector('[data-photo-warning="small"]')!.textContent).toBe("This picture is a bit small and may look blurry. Best is at least 900 × 600 px.");
    expect(document.querySelector('[data-photo-warning="crop"]')!.textContent).toContain("This picture will be cropped to fit. Use Reposition to choose what shows.");
    fireEvent.click(screen.getByRole("button", { name: "Reposition" }));
    expect(go).toHaveBeenCalledTimes(1);
    rerender(<PhotoSizeHint spot="cover" templateId="horizon" size={{ w: 300, h: 900 }} />);
    expect(document.querySelector('[data-photo-warning="crop"]')!.textContent).toBe("This picture will be cropped to fit.");
    expect(screen.queryByRole("button", { name: "Reposition" })).toBeNull();
    rerender(<PhotoSizeHint spot="cover" templateId="horizon" size={{ w: 1200, h: 800 }} />);
    expect(warnings()).toEqual([]);
    expect(hint("cover")).toBe("Best: 900 × 600 px (wide 3:2), JPG or PNG, under 5 MB.");
  });

  it("profile photo, cover photo and logo in Style > Photos follow the template", () => {
    const props = { avatarUrl: null, coverUrl: null, profession: "Plumber", onAvatarChange: () => {}, onCoverChange: () => {}, onLogoChange: () => {} };
    const { rerender } = render(<CardPhotoTools {...props} photoTemplateId="horizon" />);
    expect(hint("avatar")).toBe("Best: 400 × 400 px (square), JPG or PNG, under 5 MB.");
    expect(hint("cover")).toBe("Best: 900 × 600 px (wide 3:2), JPG or PNG, under 5 MB.");
    expect(hint("logo")).toBe(LOGO_TEXT);
    rerender(<CardPhotoTools {...props} photoTemplateId="backdrop" />);
    expect(hint("cover")).toBe("Best: 900 × 1600 px (tall 9:16), JPG or PNG, under 5 MB.");
    rerender(<CardPhotoTools {...props} photoTemplateId="blob" />);
    expect(hint("avatar")).toBe("Best: 600 × 600 px (square), JPG or PNG, under 5 MB.");
    expect(hint("cover")).toContain("does not show a cover photo");
    rerender(<CardPhotoTools {...props} />);
    expect(hint("cover")).toBe("Best: 900 × 300 px (very wide 3:1), JPG or PNG, under 5 MB.");
  });

  it.each(ALL.map((t) => [t.id] as const))("%s: every picture spot in the editor shows a hint for it", (id) => {
    render(<CardPhotoTools avatarUrl={null} coverUrl={null} profession="Plumber" onAvatarChange={() => {}} onCoverChange={() => {}} onLogoChange={() => {}} photoTemplateId={id} />);
    for (const spot of ["avatar", "cover"] as PhotoSpot[]) expect(hint(spot)).toBe(photoHintText(photoAdvice(spot, id)));
    cleanup();
    render(<SectionEditor inline open sectionId="gallery" sectionLabel="Gallery" content={{}} onOpenChange={() => {}} onSave={() => {}} photoTemplateId={id} />);
    expect(hint("gallery")).toBe(photoHintText(photoAdvice("gallery", id)));
  });

  it("logo: hint before and after upload, a note for a small logo and none for a good one or an SVG", async () => {
    const Harness = () => { const [url, setUrl] = React.useState<string | null>(null); return <LogoUploader logoUrl={url} onLogoChange={setUrl} bare />; };
    render(<Harness />);
    expect(hint("logo")).toBe(LOGO_TEXT);
    pick(screen.getByLabelText("Logo file"), "64x64.png");
    await waitFor(() => expect(warnings()).toEqual(["small"]));
    expect(document.querySelector('[data-photo-warning="small"]')!.textContent).toBe("This logo is a bit small and may look blurry. Best is at least 400 px.");
    expect(hint("logo")).toBe(LOGO_TEXT);
    pick(screen.getByLabelText("Logo file"), "800x300.png");
    await waitFor(() => expect(warnings()).toEqual([]));
    pick(screen.getByLabelText("Logo file"), "64x64.svg", "image/svg+xml");
    await waitFor(() => expect(screen.getByAltText("Logo")).toBeTruthy());
    expect(warnings()).toEqual([]);
  });

  it("cover video, Brand Studio pattern and Story slides each show their hint", () => {
    const base = { settings: {}, fonts: {}, onSettings: () => {}, onFonts: () => {} };
    const noVideo = { cover: null, clips: [] };
    render(<CardVideoPanel template={getWholeTemplate("cinematic")!} video={noVideo} onChange={() => {}} />);
    expect(hint("coverVideo")).toBe("Best: 720 × 1280 px (tall 9:16), MP4 or WebM, up to 2 minutes and 100 MB.");
    cleanup();
    // The round video on Video Bubble is square; the band on Letterbox is wide.
    render(<CardVideoPanel template={getWholeTemplate("video-bubble")!} video={noVideo} onChange={() => {}} />);
    expect(hint("coverVideo")).toBe("Best: 1080 × 1080 px (square), MP4 or WebM, up to 2 minutes and 100 MB.");
    cleanup();
    render(<CardVideoPanel template={getWholeTemplate("letterbox")!} video={noVideo} onChange={() => {}} />);
    expect(hint("coverVideo")).toBe("Best: 1280 × 720 px (wide 16:9), MP4 or WebM, up to 2 minutes and 100 MB.");
    cleanup();
    render(<TemplateSettingsPanel template={getWholeTemplate("brand_studio")!} hasLogo={false} {...base} />);
    expect(hint("logo")).toBe(LOGO_TEXT);
    cleanup();
    render(<TemplateSettingsPanel template={getWholeTemplate("brand_studio")!} hasLogo {...base} />);
    expect(hint("logo")).toBe(LOGO_TEXT);
    cleanup();
    render(<TemplateSettingsPanel template={getWholeTemplate("story")!} hasLogo={false} {...base} />);
    expect(hint("cover", document.querySelector("[data-story-photo-hint]")!)).toBe("Best: 900 × 1600 px (tall 9:16), JPG or PNG, under 5 MB.");
  });

  it("gallery and before/after sections show their hints, and a pasted gallery picture is checked once it loads", () => {
    const content = { images: [{ url: "https://files.example.com/small.jpg" }, { url: "https://files.example.com/good.jpg" }] };
    render(<SectionEditor inline open sectionId="gallery" sectionLabel="Gallery" content={content} onOpenChange={() => {}} onSave={() => {}} photoTemplateId="story" />);
    expect(hint("gallery")).toBe("Best: 900 × 1600 px (tall 9:16), JPG or PNG, under 5 MB.");
    expect(document.querySelectorAll('[data-photo-hint="gallery"]')).toHaveLength(1);
    const [small, good] = [...document.querySelectorAll<HTMLImageElement>('img[src*="files.example.com"]')];
    const load = (img: HTMLImageElement, w: number, h: number) => {
      Object.defineProperty(img, "naturalWidth", { value: w, configurable: true });
      Object.defineProperty(img, "naturalHeight", { value: h, configurable: true });
      fireEvent.load(img);
    };
    load(good, 1080, 1920);
    expect(warnings()).toEqual([]);
    load(small, 640, 360);
    expect(warnings()).toEqual(["small", "crop"]);
    cleanup();
    render(<SectionEditor inline open sectionId="projects" sectionLabel="Projects" content={{}} onOpenChange={() => {}} onSave={() => {}} photoTemplateId="before_after" />);
    expect(hint("compare")).toBe("Best: 1200 × 1200 px (square), JPG or PNG, under 5 MB.");
  });

  it("onboarding photo step: hint, a note for a small or wrong-shape picture, none for a good one", async () => {
    render(<StepPhoto photoUrl={null} initial="D" uploading={false} onPick={() => {}} onNext={() => {}} onSkip={() => {}} onBack={() => {}} />);
    expect(hint("avatar")).toBe("Best: 400 × 400 px (square), JPG or PNG, under 5 MB.");
    const input = screen.getByLabelText("Upload a photo or logo");
    pick(input, "120x120.png");
    await waitFor(() => expect(warnings()).toEqual(["small"]));
    pick(input, "1600x400.png");
    await waitFor(() => expect(warnings()).toEqual(["crop"]));
    pick(input, "800x800.png");
    await waitFor(() => expect(warnings()).toEqual([]));
  });

  it("Settings > Brand Kit logo shows the logo hint", async () => {
    render(wrap(<BrandKitSettings />));
    await waitFor(() => expect(hint("logo")).toBe(LOGO_TEXT));
  });

  it("Projects: before and after photos show the hint for the card's template and check each upload", async () => {
    cardTheme = buildTemplateLook(getWholeTemplate("before_after")!, {}, { keepColours: false });
    render(wrap(<ProjectsPage />));
    fireEvent.click(screen.getByRole("button", { name: /New Project/ }));
    await waitFor(() => expect(hint("compare")).toBe("Best: 1200 × 1200 px (square), JPG or PNG, under 5 MB."));
    const inputs = () => [...document.querySelectorAll<HTMLInputElement>('input[type="file"]')];
    pick(inputs()[0], "400x300.jpg", "image/jpeg");
    await waitFor(() => expect(warnings()).toEqual(["small"]));
    cleanup();
    cardTheme = {};
    render(wrap(<ProjectsPage />));
    fireEvent.click(screen.getByRole("button", { name: /New Project/ }));
    await waitFor(() => expect(hint("compare")).toBe("Best: 1200 × 900 px (wide 4:3), JPG or PNG, under 5 MB."));
    pick(inputs()[0], "1600x1200.jpg", "image/jpeg");
    await waitFor(() => expect(document.querySelector('img[alt="Before"]')).not.toBeNull());
    expect(warnings()).toEqual([]);
  });
});

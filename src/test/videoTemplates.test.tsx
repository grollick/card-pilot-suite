import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent, screen, act } from "@testing-library/react";
import fs from "node:fs";
import {
  CARD_TEMPLATES_V2, COVER_VIDEO_LIMITS, MAX_EXTRA_CLIPS, VIDEO_TEMPLATE_IDS, applyTemplateSections, buildTemplateLook, cardVideoOf, clipLimitProblem, clipTime,
  getWholeTemplate, isProTemplate, isVideoTemplate, templateSettingsFor, templateTextOf, withCardVideo, type WholeCardTemplate,
} from "@/lib/cardTemplates";
import { resolveThemeFromJson } from "@/lib/cardTokens";
import { skinForTemplate, skinLook } from "@/lib/cardSkins";
import { photoAdvice, photoHintText } from "@/lib/photoSizes";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import CardTemplateV2 from "@/modules/card/components/CardTemplateV2";
import { createVideoBus, longLabel } from "@/modules/card/components/CardTemplateV2Video";
import { TemplateCarousel, templateInFilter, type TemplateCardData } from "@/modules/card/components/TemplatePicker";
import CardVideoPanel, { videoLengthProblem } from "@/modules/card/components/CardVideoPanel";
import { coverVideoProblem } from "@/modules/card/components/TemplateSettingsPanel";

/** An observer a test can fire by hand, to stand in for scrolling. */
class Watcher {
  static all: Watcher[] = [];
  constructor(public cb: (entries: any[]) => void) { Watcher.all.push(this); }
  els: Element[] = [];
  observe(el: Element) { this.els.push(el); }
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
  fire(isIntersecting: boolean) { this.cb(this.els.map((target) => ({ target, isIntersecting }))); }
}
class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("ResizeObserver", QuietObserver);
HTMLCanvasElement.prototype.getContext = (() => null) as any;

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "user-1" }, session: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = { data: [], error: null, count: 0 };
  const chain: any = new Proxy(function () {}, { get: (_t, prop) => (prop === "then" ? (resolve: any) => resolve(answer) : chain), apply: () => chain });
  return { supabase: chain };
});

const NEW_IDS = ["reel", "video-split", "video-bubble", "letterbox", "video-showcase"];
const PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };
const CTAS = [
  { id: "book", label: "Book", enabled: true, isPrimary: true },
  { id: "call", label: "Call", enabled: true, isPrimary: false },
  { id: "text", label: "Text", enabled: true, isPrimary: false },
  { id: "quote", label: "Quote", enabled: true, isPrimary: false },
];
const CONTENT: Record<string, any> = {
  about: { text: "Leaks and drains, done properly." },
  services: { items: [{ name: "Drain cleaning" }, { name: "Leak repair" }, { name: "Water heaters" }] },
  gallery: { images: [{ url: "https://example.com/1.jpg", caption: "Rough-in" }, { url: "https://example.com/2.jpg" }, { url: "https://example.com/3.jpg" }] },
};
const FILLED = DEFAULT_SECTIONS.map((s) => ({ ...s, enabled: true, content: CONTENT[s.id] }));
const COVER = { url: "https://example.com/cover.mp4", label: "Kitchen sink swap", seconds: 18 };
const CLIPS = [{ url: "https://example.com/a.mp4", label: "Rough-in", seconds: 22 }, { url: "https://example.com/b.mp4", label: "Heater swap", seconds: 15 }, { url: "https://example.com/c.mp4", label: "", seconds: 30 }];
const tplOf = (id: string) => getWholeTemplate(id)!;

function draw(id: string, video: Record<string, any> | null = { cover: COVER, clips: [] }, props: Record<string, any> = {}, themeJson: Record<string, any> = {}) {
  const tpl = tplOf(id);
  const json = { cover_url: "https://example.com/cover.jpg", ...themeJson, ...(video ? { video } : {}) };
  const theme_json = { ...json, ...buildTemplateLook(tpl, json, { keepColours: !!themeJson.palette }) };
  return render(
    <CardTemplateV2
      theme={resolveThemeFromJson(null, PALETTE, theme_json)} name="Test Pro" profession="Plumber" company="Test Plumbing Co" city="Thunder Bay"
      avatarUrl="https://example.com/me.jpg" coverUrl="https://example.com/cover.jpg" hours="Mon to Fri, 8 AM to 5 PM" cardUrl="https://guzzl.pro/test-pro"
      actions={CTAS as any} sections={applyTemplateSections(tpl, FILLED)} text={templateTextOf(theme_json, id)} settings={templateSettingsFor(theme_json, id)} {...props}
    />,
  ).container;
}
const playing = (root: HTMLElement) => [...root.querySelectorAll<HTMLVideoElement>("[data-v2-video]")];

beforeEach(() => { cleanup(); Watcher.all = []; vi.stubGlobal("IntersectionObserver", QuietObserver); });
afterEach(() => { Object.defineProperty(navigator, "connection", { value: undefined, configurable: true }); });

describe("the video templates", () => {
  it.each(["reel", "video-split", "video-showcase"])("%s can keep gallery photos out of the top", (id) => {
    const initial = draw(id, { cover: COVER, clips: [] });
    const gallerySrc = CONTENT.gallery.images[0].url;
    if (id === "reel") fireEvent.click(screen.getByRole("button", { name: "Slide 2 of 3" }));
    expect(initial.querySelector(`[data-v2-top] img[src="${gallerySrc}"]`)).not.toBeNull();
    cleanup();
    const hidden = draw(id, { cover: COVER, clips: [], showGalleryPhotos: false });
    expect(hidden.querySelector(`[data-v2-top] img[src="${gallerySrc}"]`)).toBeNull();
    expect(hidden.querySelector('[data-v2-top] video')!.getAttribute("src")).toBe(COVER.url);
    if (id === "reel") expect(hidden.querySelector("[data-v2v-bars]")).toBeNull();
  });
  it.each(["video-split", "video-showcase"])("%s still shows extra video clips when gallery photos are switched off", (id) => {
    const root = draw(id, { cover: COVER, clips: CLIPS, showGalleryPhotos: false });
    if (id === "video-split") {
      fireEvent.click(screen.getByRole("button", { name: "Play Rough-in" }));
      expect(root.querySelector('[data-v2v-frame="lead"] video')!.getAttribute("src")).toBe(CLIPS[0].url);
    } else {
      expect(root.querySelectorAll("[data-v2v-frame]")).toHaveLength(3);
      expect(root.querySelector("[data-v2-top]")!.textContent).toContain("▶ Rough-in");
    }
  });
  it("keeps the gallery-top choice through the saved video read and later video edits", () => {
    const json = { video: { cover: COVER, clips: CLIPS, showGalleryPhotos: false } };
    expect(cardVideoOf(json).showGalleryPhotos).toBe(false);
    expect(templateSettingsFor(json, "video-showcase").video.showGalleryPhotos).toBe(false);
    expect(withCardVideo(json, { cover: null }).showGalleryPhotos).toBe(false);
    expect(cardVideoOf({ video: { showGalleryPhotos: true } }).showGalleryPhotos).toBe(true);
  });
  it.each([...VIDEO_TEMPLATE_IDS])("%s respects whole-upload fit for its cover and clips", (id) => {
    const root = draw(id, { cover: { ...COVER, fit: "contain" }, clips: CLIPS.map((clip) => ({ ...clip, fit: "contain" })) });
    expect(playing(root).length).toBeGreaterThan(0);
    for (const video of playing(root)) expect(video.style.objectFit).toBe("contain");
  });
  it("are five new Pro templates beside Cinematic, each with a Premium design that matches its tone", () => {
    expect([...VIDEO_TEMPLATE_IDS]).toEqual(["cinematic", ...NEW_IDS]);
    expect(CARD_TEMPLATES_V2.filter(isVideoTemplate).map((t) => t.id)).toEqual([...VIDEO_TEMPLATE_IDS]);
    expect(NEW_IDS.map((id) => tplOf(id).name)).toEqual(["Reel", "Split Screen", "Video Bubble", "Letterbox", "Showcase Wall"]);
    const order = CARD_TEMPLATES_V2.map((t) => t.id);
    expect(order.slice(order.indexOf("cinematic"), order.indexOf("cinematic") + 6)).toEqual([...VIDEO_TEMPLATE_IDS]);
    for (const id of NEW_IDS) {
      const tpl = tplOf(id);
      expect(isProTemplate(tpl), id).toBe(true);
      expect(isProTemplate(tplOf(tpl.fallbackId!)), id).toBe(false);
      expect(skinForTemplate(id), id).not.toBeNull();
      // Dark templates get a dark design, light ones a light one.
      const look = skinLook(resolveThemeFromJson(null, PALETTE, buildTemplateLook(tpl, {}, { keepColours: false })))!;
      expect(look.tone, id).toBe(["reel", "letterbox", "video-showcase"].includes(id) ? "dark" : "light");
      // Nothing in a template's own colours is green.
      for (const hex of Object.values(tpl.palette)) {
        const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        expect(g > r + 24 && g > b + 24, `${id} ${hex}`).toBe(false);
      }
    }
  });

  it.each(NEW_IDS)("%s plays the cover video silent, looped and inline, with a sound button that turns the sound on and off", (id) => {
    const root = draw(id);
    const v = playing(root)[0];
    expect(v, "main video").toBeTruthy();
    expect(v.getAttribute("src")).toBe(COVER.url);
    expect(v.muted).toBe(true);
    expect(v.hasAttribute("autoplay")).toBe(true);
    expect(v.hasAttribute("playsinline")).toBe(true);
    // Reel moves on to its photos when the clip ends; every other template loops.
    expect(v.loop).toBe(id !== "reel");
    const sound = root.querySelector<HTMLButtonElement>("[data-v2v-sound]")!;
    expect(sound.getAttribute("aria-label")).toBe("Sound on");
    expect(sound.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(sound);
    expect(playing(root)[0].muted).toBe(false);
    expect(sound.getAttribute("aria-label")).toBe("Sound off");
    fireEvent.click(sound);
    expect(playing(root)[0].muted).toBe(true);
  });

  it("Cinematic has the sound button too", () => {
    const root = draw("cinematic");
    expect(playing(root)).toHaveLength(1);
    fireEvent.click(root.querySelector("[data-v2v-sound]")!);
    expect(playing(root)[0].muted).toBe(false);
  });

  it.each([...VIDEO_TEMPLATE_IDS])("%s shows the photo and no video with reduced motion, Save-Data or a slow connection", (id) => {
    const realMatch = window.matchMedia;
    (window as any).matchMedia = (q: string) => ({ ...realMatch(q), matches: /reduced-motion/.test(q) });
    let root = draw(id, { cover: COVER, clips: CLIPS });
    (window as any).matchMedia = realMatch;
    expect(root.querySelectorAll("video[autoplay]")).toHaveLength(0);
    expect(root.querySelector("[data-v2v-sound]")).toBeNull();
    expect(root.querySelector(`img[src="${id === "video-bubble" ? "https://example.com/me.jpg" : "https://example.com/cover.jpg"}"]`)).not.toBeNull();
    cleanup();
    for (const connection of [{ saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
      Object.defineProperty(navigator, "connection", { value: connection, configurable: true });
      root = draw(id, { cover: COVER, clips: CLIPS });
      // Not even a clip's first frame is fetched.
      expect(root.querySelectorAll("video"), JSON.stringify(connection)).toHaveLength(0);
      expect(root.querySelector("[data-v2v-sound]")).toBeNull();
      cleanup();
    }
  });

  it.each(NEW_IDS)("%s with no video shows the pro's photo with the slow zoom, and no sound button, clock or made-up label", (id) => {
    const root = draw(id, null);
    expect(root.querySelectorAll("video")).toHaveLength(0);
    expect(root.querySelector(".v2v-kb")).not.toBeNull();
    for (const sel of ["[data-v2v-sound]", "[data-v2v-now]", "[data-v2v-clock]", "[data-v2v-bar]"]) expect(root.querySelector(sel), sel).toBeNull();
    const text = root.querySelector("[data-v2-top]")!.textContent!;
    expect(text).not.toMatch(/Now playing|0:18|20-second|Kitchen reno|Heater swap|Example|\bPRO\b|Dan Ortiz|Ortiz Plumbing/);
    expect(root.querySelector("[data-editor-hint]")).toBeNull();
  });

  it("the editor preview points at the missing video, the public card never does", () => {
    for (const id of NEW_IDS) {
      expect(draw(id, null, { editor: true }).querySelector("[data-editor-hint]")!.textContent, id).toMatch(/Add (a cover|your intro) video/);
      cleanup();
    }
  });

  it("extra clips wait until they are near the screen, and a clip that leaves the screen is paused", () => {
    vi.stubGlobal("IntersectionObserver", Watcher);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => {});
    try {
      const root = draw("video-showcase", { cover: COVER, clips: CLIPS });
      // Only the main video, at the top of the card, loads with the page.
      expect(playing(root).map((v) => v.getAttribute("src"))).toEqual([COVER.url]);
      act(() => Watcher.all.forEach((w) => w.fire(true)));
      expect(playing(root).map((v) => v.getAttribute("src"))).toEqual([COVER.url, CLIPS[0].url, CLIPS[1].url]);
      // The side tiles never have sound.
      fireEvent.click(root.querySelector("[data-v2v-sound]")!);
      expect(playing(root).map((v) => v.muted)).toEqual([false, true, true]);
      act(() => Watcher.all.forEach((w) => w.fire(false)));
      expect(pause).toHaveBeenCalled();
      act(() => Watcher.all.forEach((w) => w.fire(true)));
      expect(play).toHaveBeenCalled();
    } finally { pause.mockRestore(); play.mockRestore(); }
  });
});

describe("Reel", () => {
  it("puts Call, Text, Book and Share down the right, name and caption bottom left, and Book and Quote along the bottom", () => {
    const root = draw("reel");
    const rail = [...root.querySelectorAll('[data-card-actions="v2-rail"] button')];
    expect(rail.map((b) => b.textContent)).toEqual(["Call", "Text", "Book", "Share"]);
    expect(root.querySelector("h1")!.textContent).toBe("Test Pro");
    expect(root.querySelector('[data-card-section="about"]')!.textContent).toBe("Leaks and drains, done properly.");
    expect([...root.querySelectorAll('[data-card-actions="v2"] button')].map((b) => b.textContent)).toEqual(["Book a time", "Get a quote"]);
    expect(root.textContent).toContain("Test Plumbing Co · Thunder Bay");
  });

  it("has one bar per slide (the video, then up to two photos) and a tap on a bar jumps to it", () => {
    const root = draw("reel");
    const bars = [...root.querySelectorAll<HTMLButtonElement>("[data-v2v-bars] button")];
    expect(bars).toHaveLength(3);
    expect(bars[0].getAttribute("aria-current")).toBe("true");
    fireEvent.click(bars[1]);
    expect(bars[1].getAttribute("aria-current")).toBe("true");
    // The second slide is a photo: the video is gone and so is the sound button.
    expect(playing(root)).toHaveLength(0);
    expect(root.querySelector('img.v2v-kb')!.getAttribute("src")).toBe("https://example.com/1.jpg");
    expect(root.querySelector("[data-v2v-sound]")).toBeNull();
  });

  it("Share hands over the card's own link", async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    const root = draw("reel");
    await act(async () => { fireEvent.click(root.querySelector("[data-v2v-share]")!); });
    expect(share).toHaveBeenCalledWith({ title: "Test Pro", url: "https://guzzl.pro/test-pro" });
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });
});

describe("Split Screen", () => {
  it("names the clip that is playing and lists the other clips with their real lengths", () => {
    const root = draw("video-split", { cover: COVER, clips: CLIPS });
    expect(root.querySelector("[data-v2v-now]")!.textContent).toBe("Now playing · Kitchen sink swap");
    const thumbs = [...root.querySelectorAll("[data-v2v-clip]")];
    expect(thumbs.map((t) => t.textContent)).toEqual(["▶ 0:22", "▶ 0:15", "▶ 0:30"]);
    expect(root.textContent).toContain("More videos");
    expect([...root.querySelectorAll('[data-card-actions="v2"] button')].map((b) => b.textContent)).toEqual(["Book", "Call", "Text"]);
  });

  it("a tap on a clip plays it in the top player, and the one that was playing takes its place in the row", () => {
    const root = draw("video-split", { cover: COVER, clips: CLIPS });
    fireEvent.click(root.querySelectorAll("[data-v2v-clip]")[1]);
    expect(root.querySelector('[data-v2v-frame="lead"] [data-v2-video]')!.getAttribute("src")).toBe(CLIPS[1].url);
    expect(root.querySelector("[data-v2v-now]")!.textContent).toBe("Now playing · Heater swap");
    expect([...root.querySelectorAll("[data-v2v-clip]")].map((t) => t.getAttribute("aria-label"))).toEqual(["Play Kitchen sink swap", "Play Rough-in", "Play clip"]);
  });

  it("falls back to gallery photos where there is no clip, and then says photos, not videos", () => {
    const root = draw("video-split", { cover: COVER, clips: [CLIPS[0]] });
    expect([...root.querySelectorAll("[data-v2v-clip]")].map((t) => t.getAttribute("data-v2v-clip"))).toEqual(["video", "photo", "photo"]);
    cleanup();
    const photos = draw("video-split", { cover: null, clips: [] });
    expect([...photos.querySelectorAll("[data-v2v-clip]")].map((t) => t.getAttribute("data-v2v-clip"))).toEqual(["photo", "photo", "photo"]);
    expect(photos.textContent).toContain("More photos");
    expect(photos.textContent).not.toContain("More videos");
    expect(photos.textContent).not.toContain("▶");
  });
});

describe("Video Bubble, Letterbox and Showcase Wall", () => {
  it("Video Bubble greets by first name, states the video's real length and puts the main button first", () => {
    const root = draw("video-bubble");
    expect(root.querySelector("h1")!.textContent).toBe("Hi, I'm Test.");
    expect(root.textContent).toContain("▶ My 18-second hello");
    expect(root.querySelector("[data-v2v-sound]")!.textContent).toBe("Tap for sound");
    expect([...root.querySelectorAll('[data-card-actions="v2"] button')].map((b) => b.textContent)).toEqual(["Book a time with Test", "Call", "Text", "Quote"]);
    cleanup();
    // No video: no length is claimed.
    expect(draw("video-bubble", null).textContent).not.toMatch(/second hello/);
  });

  it("Letterbox prints credits only from real details, and a strip of the pro's own services", () => {
    const root = draw("letterbox");
    const text = root.querySelector("[data-v2-top]")!.textContent!;
    expect(text).toContain("Test Plumbing Co presents");
    for (const bit of ["Starring", "Test Pro", "Location", "Thunder Bay", "Now showing", "Mon to Fri"]) expect(text).toContain(bit);
    expect(text).toContain("Drain cleaning · Leak repair · Water heaters");
    expect(root.querySelector("h1")!.textContent!.replace(/\s+/g, " ")).toBe("Test Pro");
    cleanup();
    const bare = draw("letterbox", null, { city: null, hours: null }).querySelector("[data-v2-top]")!.textContent!;
    expect(bare).not.toMatch(/Location|Now showing/);
    expect(bare).toContain("Starring");
  });

  it("Showcase Wall plays the cover video beside two more clips, each with the name the pro gave it", () => {
    const root = draw("video-showcase", { cover: COVER, clips: CLIPS });
    expect(root.querySelectorAll("[data-v2v-frame]")).toHaveLength(3);
    expect(root.querySelector("[data-v2v-sound]")!.textContent).toBe("Kitchen sink swap");
    const text = root.querySelector("[data-v2-top]")!.textContent!;
    expect(text).toContain("▶ Rough-in");
    expect(text).toContain("▶ Heater swap");
    expect([...root.querySelectorAll('[data-card-actions="v2"] button')].map((b) => b.textContent)).toEqual(["Book a time", "Call", "Text", "Get a quote"]);
  });

  it("spells a short button name out only when it is the standard one", () => {
    expect(longLabel({ id: "book", label: "Book" } as any)).toBe("Book a time");
    expect(longLabel({ id: "quote", label: "Quote" } as any)).toBe("Get a quote");
    expect(longLabel({ id: "book", label: "Reserve a visit" } as any)).toBe("Reserve a visit");
  });

  it("keeps the reference colours until the pro picks their own, then uses theirs", () => {
    const ref = draw("video-split").querySelector<HTMLElement>('[data-card-action="book"]')!;
    expect(ref.style.background).toBe("rgb(29, 78, 216)");
    cleanup();
    const own = draw("video-split", { cover: COVER, clips: [] }, {}, { palette: { primary: "#7A1F3D", secondary: "#334155", accent: "#B45309", background: "#FFF7ED" } });
    expect(own.querySelector<HTMLElement>('[data-card-action="book"]')!.style.background).toBe("rgb(122, 31, 61)");
  });
});

describe("card videos saved on the card", () => {
  it("keeps one cover video and up to three clips, and still reads a video saved on Cinematic before", () => {
    expect(cardVideoOf(null)).toEqual({ cover: null, clips: [] });
    const legacy = { template_settings: { cinematic: { video_url: "https://example.com/old.mp4" } } };
    expect(cardVideoOf(legacy).cover).toEqual({ url: "https://example.com/old.mp4", label: "", seconds: null });
    // Removing it in the new settings wins over the old place.
    expect(cardVideoOf({ ...legacy, video: withCardVideo(legacy, { cover: null }) }).cover).toBeNull();
    const many = { video: { cover: COVER, clips: [...CLIPS, { url: "https://example.com/d.mp4" }, { nope: true }] } };
    expect(cardVideoOf(many).clips).toHaveLength(MAX_EXTRA_CLIPS);
    expect(MAX_EXTRA_CLIPS).toBe(3);
    expect(clipLimitProblem(2)).toBeNull();
    expect(clipLimitProblem(3)).toMatch(/up to 3/);
    // Applying another template leaves the videos alone.
    const after = { ...many, ...buildTemplateLook(tplOf("horizon"), many, { keepColours: false }) };
    expect(after.video).toBe(many.video);
    // Only video templates are handed the videos.
    expect(templateSettingsFor(many, "reel").video.cover.url).toBe(COVER.url);
    expect(templateSettingsFor(many, "horizon").video).toBeUndefined();
  });

  it("every video keeps the 100 MB and 2 minute limits", () => {
    expect(COVER_VIDEO_LIMITS).toMatchObject({ maxBytes: 100 * 1024 * 1024, maxSeconds: 120 });
    expect(coverVideoProblem({ type: "video/mp4", size: 100 * 1024 * 1024 })).toBeNull();
    expect(coverVideoProblem({ type: "video/mp4", size: 100 * 1024 * 1024 + 1 })).toMatch(/100 MB/);
    expect(coverVideoProblem({ type: "video/quicktime", size: 10 })).toMatch(/MP4 or WebM/);
    expect(videoLengthProblem(120)).toBeNull();
    expect(videoLengthProblem(121)).toMatch(/2 minutes/);
    expect(videoLengthProblem(NaN)).toBeNull();
    expect(clipTime(22)).toBe("0:22");
    expect(clipTime(75.9)).toBe("1:15");
    expect(clipTime(null)).toBe("");
  });

  it("clips go in the same card media folder as the cover video", () => {
    const src = fs.readFileSync("src/modules/card/components/CardVideoPanel.tsx", "utf8");
    expect(src).toContain('const BUCKET = "card-assets";');
    expect(src).toMatch(/`\$\{user\.id\}\/\$\{kind === "cover" \? "cover-video" : "clip"\}-/);
  });
});

describe("video settings in the editor", () => {
  const noVideo = { cover: null, clips: [] };
  const panel = (id: string, video: any = noVideo, onChange = vi.fn(), onBrowseVideo = vi.fn()) => {
    render(<CardVideoPanel template={tplOf(id)} video={video} onChange={onChange} onBrowseVideo={onBrowseVideo} />);
    return { onChange, onBrowseVideo };
  };
  it.each(["reel", "video-split", "video-showcase"])("%s offers the gallery-top choice and preserves all videos", (id) => {
    const video = { cover: COVER, clips: CLIPS };
    const { onChange } = panel(id, video);
    const toggle = screen.getByRole("switch", { name: "Show gallery photos at the top" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith({ ...video, showGalleryPhotos: false });
    cleanup();
    const changed = panel(id, { ...video, showGalleryPhotos: false });
    const off = screen.getByRole("switch", { name: "Show gallery photos at the top" });
    expect(off.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(off);
    expect(changed.onChange).toHaveBeenCalledWith({ ...video, showGalleryPhotos: true });
  });

  it.each([...VIDEO_TEMPLATE_IDS])("%s shows the cover video upload with its size tip", (id) => {
    panel(id);
    expect(document.querySelector(`[data-video-settings="${id}"]`)).not.toBeNull();
    expect(screen.getByRole("button", { name: id === "video-bubble" ? "Add your intro video" : "Add a cover video" })).toBeTruthy();
    expect(document.querySelector('[data-photo-hint="coverVideo"]')!.textContent).toBe(photoHintText(photoAdvice("coverVideo", id)));
    expect(document.querySelector('[data-photo-hint="coverVideo"]')!.textContent).toMatch(/MP4 or WebM, up to 2 minutes and 100 MB\.$/);
    // Extra clips only where the template shows them.
    expect(!!document.querySelector("[data-video-clips]")).toBe(id === "video-split" || id === "video-showcase");
  });

  it("lets the pro name, remove and add clips up to three", () => {
    const { onChange } = panel("video-split", { cover: COVER, clips: CLIPS });
    expect(document.querySelectorAll("[data-video-clip]")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "All three clips added" }).hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("Clip 3 name"), { target: { value: "Drain job" } });
    expect(onChange.mock.calls.at(-1)![0].clips[2].label).toBe("Drain job");
    fireEvent.click(screen.getByRole("button", { name: "Remove clip 1" }));
    expect(onChange.mock.calls.at(-1)![0].clips.map((c: any) => c.url)).toEqual([CLIPS[1].url, CLIPS[2].url]);
    cleanup();
    panel("video-split", { cover: COVER, clips: [CLIPS[0]] });
    expect(screen.getByRole("button", { name: "Add a clip" }).hasAttribute("disabled")).toBe(false);
  });

  it("on any other template shows one line that opens the Video templates", () => {
    const { onBrowseVideo } = panel("horizon");
    expect(document.querySelector("[data-video-hint]")!.textContent).toBe("Want a moving hero? Try a Video template");
    expect(document.querySelector("[data-video-settings]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try a Video template" }));
    expect(onBrowseVideo).toHaveBeenCalled();
  });

  it("is in the hero settings on every screen size, and Cinematic no longer has a panel of its own", () => {
    const builder = fs.readFileSync("src/modules/card/pages/CardBuilder.tsx", "utf8");
    expect(builder.match(/<PanelSection title=\{videoPanelTitle\} icon=\{Video\} defaultOpen>\{cardVideoEl\}<\/PanelSection>/g)).toHaveLength(3);
    const old = fs.readFileSync("src/modules/card/components/TemplateSettingsPanel.tsx", "utf8");
    expect(old).not.toContain('template.id === "cinematic"');
  });
});

describe("finding the video templates in the carousel", () => {
  const data: TemplateCardData = {
    name: "Test Pro", profession: "Plumber", company: "Test Plumbing Co", city: "Thunder Bay",
    avatarUrl: "https://example.com/me.jpg", coverUrl: "https://example.com/cover.jpg", logoUrl: null,
    actions: CTAS as any, iconsOnly: false, sections: FILLED, themeJson: { cover_url: "https://example.com/cover.jpg" }, packTokens: null, basePalette: PALETTE,
  } as any;
  const show = (hasPro: boolean, extra: Record<string, any> = {}) =>
    render(<TemplateCarousel data={data} activeId={null} suggestedIds={[]} keepColours={false} onKeepColoursChange={vi.fn()} hasPro={hasPro} onApply={vi.fn()} onPreview={vi.fn()} {...extra} />);
  const centre = () => document.querySelector("[data-centre]")!.getAttribute("data-template-slide");
  beforeEach(() => localStorage.clear());

  it("has a Video chip that lists Cinematic and the five new templates, each badged on its thumbnail", () => {
    expect(CARD_TEMPLATES_V2.filter((t: WholeCardTemplate) => templateInFilter(t, "video")).map((t) => t.id)).toEqual([...VIDEO_TEMPLATE_IDS]);
    show(true);
    expect([...document.querySelectorAll("[data-template-filter]")].map((b) => b.textContent)).toEqual(["All", "Free", "Pro", "Video", "Motion"]);
    fireEvent.click(screen.getByRole("button", { name: "Video" }));
    expect(centre()).toBe("cinematic");
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) {
      seen.add(centre()!);
      expect(document.querySelector("[data-centre] [data-template-video]")!.textContent).toBe("▶ Video");
      fireEvent.click(screen.getByRole("button", { name: "Next template" }));
    }
    expect([...seen]).toEqual([...VIDEO_TEMPLATE_IDS]);
    // A template that is not a video one has no badge.
    fireEvent.click(screen.getByRole("button", { name: "Free" }));
    expect(document.querySelector("[data-centre] [data-template-video]")).toBeNull();
  });

  it("locks them for Free pros with the same upgrade prompt as other Pro templates", () => {
    show(false);
    fireEvent.click(screen.getByRole("button", { name: "Video" }));
    for (let i = 0; i < 6; i++) {
      expect(screen.getByRole("button", { name: "Unlock with Pro" })).toBeTruthy();
      expect(document.querySelector("[data-template-name] [data-template-pro]")!.textContent).toContain("Pro");
      if (i < 5) fireEvent.click(screen.getByRole("button", { name: "Next template" }));
    }
  });

  it("opens on the Video filter when the editor's hint asks for it", () => {
    const view = show(true);
    expect(centre()).not.toBe("cinematic");
    view.rerender(<TemplateCarousel data={data} activeId={null} suggestedIds={[]} keepColours={false} onKeepColoursChange={vi.fn()} hasPro onApply={vi.fn()} onPreview={vi.fn()} show={{ filter: "video", n: 1 }} />);
    expect(screen.getByRole("button", { name: "Video" }).getAttribute("aria-pressed")).toBe("true");
    expect(centre()).toBe("cinematic");
  });
});

describe("the shared player store", () => {
  it("tells its listeners only when something really changed", () => {
    const bus = createVideoBus();
    const fn = vi.fn();
    bus.subscribe(fn);
    bus.set({ muted: true });
    expect(fn).not.toHaveBeenCalled();
    bus.set({ muted: false, index: 2 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(bus.get()).toMatchObject({ muted: false, index: 2 });
  });
});

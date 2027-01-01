import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { mediaFitOf, wholeMediaRect } from "@/lib/mediaFit";
import { cardVideoOf, getWholeTemplate } from "@/lib/cardTemplates";
import { VideoFrame, createVideoBus } from "@/modules/card/components/CardTemplateV2Video";
import CardVideoPanel, { videoPreviewRatio } from "@/modules/card/components/CardVideoPanel";
import ImageCropDialog from "@/modules/card/components/ImageCropDialog";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "test-user" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: vi.fn() } } }));
class QuietObserver { observe() {} unobserve() {} disconnect() {} }
vi.stubGlobal("ResizeObserver", QuietObserver);
afterEach(cleanup);

describe("uploader fit choices", () => {
  it("keeps old uploads filling the space and rejects unknown fit values", () => {
    expect(mediaFitOf(undefined)).toBe("cover");
    expect(mediaFitOf("stretch")).toBe("cover");
    expect(mediaFitOf("contain")).toBe("contain");
  });
  it("centres the whole portrait in a wide box without stretching or cropping", () => {
    expect(wholeMediaRect(600, 1200, 1000, 500)).toEqual({ x: 375, y: 0, width: 250, height: 500 });
    expect(wholeMediaRect(1200, 600, 500, 1000)).toEqual({ x: 0, y: 375, width: 500, height: 250 });
  });
  it("keeps separate saved fit choices for the cover and extra clips", () => {
    const video = cardVideoOf({ video: { cover: { url: "cover.mp4", fit: "contain" }, clips: [{ url: "clip.mp4", fit: "cover" }] } });
    expect(video.cover?.fit).toBe("contain");
    expect(video.clips[0].fit).toBe("cover");
  });
  it.each(["cover", "contain"] as const)("plays video with the saved %s fit", (fit) => {
    const root = render(<VideoFrame bus={createVideoBus()} media={[{ video: "https://example.com/video.mp4", fit }]} lead blank="#111" />).container;
    expect(root.querySelector("[data-v2-video]")).toHaveStyle({ objectFit: fit, objectPosition: "center" });
  });
  it("previews Showcase's real space with and without extra clips", () => {
    const template = getWholeTemplate("video-showcase")!;
    expect(videoPreviewRatio(template, 0, "cover")).toBeCloseTo(358 / 324);
    expect(videoPreviewRatio(template, 1, "cover")).toBeCloseTo(186 / 336);
    expect(videoPreviewRatio(template, 0, "clip")).toBeCloseTo(186 / 336);
  });
  it("changes a saved video's fit without replacing the upload", () => {
    const onChange = vi.fn();
    render(<CardVideoPanel template={getWholeTemplate("video-showcase")} video={{ cover: { url: "https://example.com/video.mp4", label: "My work", seconds: 120 }, clips: [] }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Show whole upload" }));
    expect(onChange).toHaveBeenCalledWith({ cover: { url: "https://example.com/video.mp4", label: "My work", seconds: 120, fit: "contain" }, clips: [] });
  });
  it("previews the whole picture without saving it, and Cancel discards it", () => {
    const apply = vi.fn(), close = vi.fn();
    render(<ImageCropDialog open imageSrc="https://example.com/photo.png" onClose={close} onCropComplete={apply} best={{ aspect: 358 / 324, label: "Best fit" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Show whole upload" }));
    const preview = screen.getByRole("img", { name: "Whole upload preview" });
    expect(preview.style.objectFit).toBe("contain");
    expect(Number(preview.style.aspectRatio)).toBeCloseTo(358 / 324);
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(close).toHaveBeenCalledOnce();
    expect(apply).not.toHaveBeenCalled();
  });
});
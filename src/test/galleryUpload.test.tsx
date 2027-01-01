import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import SectionEditor from "@/modules/card/components/SectionEditor";
const { upload } = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "test-owner" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://example.com/${path}` } }) }) } } }));
vi.mock("@/modules/card/components/ImageCropDialog", () => ({ default: ({ open, title, imageSrc, onClose, onCropComplete }: any) => open ? <div role="dialog" aria-label={title}><button onClick={() => onCropComplete(new Blob([imageSrc], { type: "image/png" }), "contain")}>Apply whole photo</button><button onClick={onClose}>Cancel fit</button></div> : null }));
beforeEach(() => { upload.mockReset(); upload.mockResolvedValue({ error: null }); vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:test-photo"), revokeObjectURL: vi.fn() }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function open(content = {}) {
  const save = vi.fn();
  render(<SectionEditor inline open sectionId="gallery" sectionLabel="Gallery" content={content} onOpenChange={() => {}} onSave={save} photoTemplateId="video-showcase" />);
  return save;
}
function pick() { fireEvent.change(screen.getByLabelText("Gallery photo file"), { target: { files: [new File(["photo"], "work.jpg", { type: "image/jpeg" })] } }); }
describe("direct gallery photo uploads", () => {
  it("accepts several photos and adds every approved photo in order without losing existing ones", async () => {
    const original = { url: "https://example.com/original.jpg", caption: "Original" };
    const save = open({ images: [original] });
    const files = ["first", "second", "third"].map((name) => new File([name], `${name}.jpg`, { type: "image/jpeg" }));
    const input = screen.getByLabelText("Gallery photo file") as HTMLInputElement;
    expect(input.multiple).toBe(true);
    fireEvent.change(input, { target: { files } });
    for (let i = 1; i <= 3; i++) {
      await screen.findByRole("dialog", { name: `Fit gallery photo (${i} of 3)` });
      expect(upload).toHaveBeenCalledTimes(i - 1);
      fireEvent.click(screen.getByRole("button", { name: "Apply whole photo" }));
    }
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(upload).toHaveBeenCalledTimes(3);
    expect(save.mock.calls[0][0].images).toEqual([original, ...upload.mock.calls.map(([path]) => ({ url: `https://example.com/${path}#guzzl-fit=contain`, caption: "" }))]);
    expect(URL.createObjectURL).toHaveBeenNthCalledWith(1, files[0]);
    expect(URL.createObjectURL).toHaveBeenNthCalledWith(2, files[1]);
    expect(URL.createObjectURL).toHaveBeenNthCalledWith(3, files[2]);
  });
  it("skips a cancelled photo and invalid files while keeping the remaining selection", async () => {
    const save = open();
    fireEvent.change(screen.getByLabelText("Gallery photo file"), { target: { files: [new File(["bad"], "bad.txt", { type: "text/plain" }), new File(["skip"], "skip.jpg", { type: "image/jpeg" }), new File(["keep"], "keep.png", { type: "image/png" })] } });
    expect(screen.getByRole("dialog", { name: "Fit gallery photo (1 of 2)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel fit" }));
    expect(screen.getByRole("dialog", { name: "Fit gallery photo (2 of 2)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Apply whole photo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(upload).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][0].images).toHaveLength(1);
  });
  it("previews first, then adds an uploaded photo without requiring an image link", async () => {
    const save = open(); pick();
    expect(screen.getByRole("dialog", { name: "Fit gallery photo" })).toBeInTheDocument();
    expect(upload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Apply whole photo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(upload).toHaveBeenCalledWith(expect.stringMatching(/^test-owner\/gallery-.*\.png$/), expect.any(Blob), expect.objectContaining({ contentType: "image/png" }));
    expect(save.mock.calls[0][0].images).toEqual([{ url: expect.stringMatching(/#guzzl-fit=contain$/), caption: "" }]);
  });
  it("can cancel the fit preview without uploading or changing saved photos", () => {
    const content = { images: [{ url: "https://example.com/original.jpg", caption: "Original job" }] };
    const save = open(content); pick();
    fireEvent.click(screen.getByRole("button", { name: "Cancel fit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(upload).not.toHaveBeenCalled(); expect(save).toHaveBeenCalledWith(content);
  });
  it("replaces a photo while keeping its caption and other photos", async () => {
    const content = { images: [{ url: "https://example.com/first.jpg", caption: "Kitchen" }, { url: "https://example.com/second.jpg", caption: "Bath" }] };
    const save = open(content);
    const input = screen.getByLabelText("Gallery photo file") as HTMLInputElement;
    const click = vi.spyOn(input, "click");
    fireEvent.click(screen.getAllByRole("button", { name: "Replace photo" })[0]); expect(click).toHaveBeenCalled(); expect(input.multiple).toBe(false); pick();
    fireEvent.click(screen.getByRole("button", { name: "Apply whole photo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(save.mock.calls[0][0].images).toEqual([{ url: expect.stringMatching(/gallery-.*#guzzl-fit=contain$/), caption: "Kitchen" }, content.images[1]]);
  });
  it("keeps the existing gallery if storage refuses the upload", async () => {
    upload.mockResolvedValue({ error: new Error("Upload refused") });
    const content = { images: [{ url: "https://example.com/original.jpg", caption: "Original" }] };
    const save = open(content); pick(); fireEvent.click(screen.getByRole("button", { name: "Apply whole photo" }));
    await waitFor(() => expect(upload).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByRole("button", { name: "Upload photo" })).toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Cancel fit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(save).toHaveBeenCalledWith(content);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";

const upload = vi.fn(async (..._a: any[]) => ({ error: null as any }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files.example.com/${path}` } }) }) } },
}));
vi.mock("heic2any", () => ({ default: vi.fn(async () => { throw new Error("no decoder"); }) }));

import heic2any from "heic2any";
import { LOGO_ACCEPT, LOGO_MAX_BYTES, logoFileExt, logoFileProblem, logoNeedsConverting, prepareLogoFile, uploadCardLogo } from "@/lib/logoUpload";

const file = (name: string, type: string, size = 2000) => { const f = new File(["x"], name, { type }); Object.defineProperty(f, "size", { value: size }); return f; };

describe("logo upload rules", () => {
  beforeEach(() => { upload.mockClear(); upload.mockImplementation(async () => ({ error: null })); });

  it("takes the formats pros have: png, jpg, jpeg, webp, svg and gif as they are", () => {
    for (const [name, type] of [["a.png", "image/png"], ["a.JPG", "image/jpeg"], ["a.jpeg", "image/jpeg"], ["a.webp", "image/webp"], ["a.svg", "image/svg+xml"], ["a.gif", "image/gif"]]) {
      const f = file(name, type);
      expect(logoFileProblem(f), name).toBeNull();
      expect(logoNeedsConverting(logoFileExt(f)!), name).toBe(false);
    }
    for (const ext of ["png", "jpg", "jpeg", "webp", "svg", "gif", "heic", "heif", "avif"]) expect(LOGO_ACCEPT).toContain(`.${ext}`);
  });

  it("marks phone formats for converting, even when the phone reports no type", () => {
    expect(logoNeedsConverting(logoFileExt(file("IMG_0001.HEIC", ""))!)).toBe(true);
    expect(logoNeedsConverting(logoFileExt(file("photo.heif", "image/heif"))!)).toBe(true);
    expect(logoNeedsConverting(logoFileExt(file("logo.avif", "image/avif"))!)).toBe(true);
    expect(logoFileProblem(file("IMG_0001.HEIC", ""))).toBeNull();
  });

  it("says plainly when a file is the wrong type or over 25 MB, and uploads nothing", async () => {
    expect(logoFileProblem(file("logo.pdf", "application/pdf"))).toMatch(/file type can't be used/i);
    expect(logoFileProblem(file("logo.psd", ""))).toMatch(/PNG, JPG/);
    expect(logoFileProblem(file("big.png", "image/png", LOGO_MAX_BYTES + 1))).toMatch(/too big.*25 MB/i);
    expect(logoFileProblem(file("ok.png", "image/png", LOGO_MAX_BYTES))).toBeNull();
    await expect(uploadCardLogo(file("big.png", "image/png", LOGO_MAX_BYTES + 1), "u1")).rejects.toThrow(/too big/i);
    await expect(uploadCardLogo(file("logo.pdf", "application/pdf"), "u1")).rejects.toThrow(/file type/i);
    expect(upload).not.toHaveBeenCalled();
  });

  it("stores a normal logo in the pro's own folder and hands back its address at once", async () => {
    const url = await uploadCardLogo(file("My Logo.JPEG", "image/jpeg"), "u1");
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0]).toBe("u1/logo.jpg");
    expect(upload.mock.calls[0][2]).toMatchObject({ upsert: true, contentType: "image/jpeg" });
    expect(url).toMatch(/^https:\/\/files\.example\.com\/u1\/logo\.jpg\?t=\d+$/);
  });

  it("gives a clear message when a HEIC photo cannot be converted on this device, and when storage refuses the file", async () => {
    // This test browser can read neither HEIC nor AVIF.
    await expect(prepareLogoFile(file("IMG_0001.heic", "image/heic"))).rejects.toThrow(/Save it as a PNG or JPG/);
    expect(heic2any).toHaveBeenCalled();
    await expect(uploadCardLogo(file("logo.avif", "image/avif"), "u1")).rejects.toThrow(/Save it as a PNG or JPG/);
    expect(upload).not.toHaveBeenCalled();
    upload.mockImplementation(async () => ({ error: { message: "The object exceeded the maximum allowed size" } }));
    await expect(uploadCardLogo(file("a.png", "image/png"), "u1")).rejects.toThrow(/too big/i);
  });

  it("converts a HEIC photo to PNG before storing it when the converter can read it", async () => {
    (heic2any as any).mockImplementationOnce(async () => new Blob(["png"], { type: "image/png" }));
    const url = await uploadCardLogo(file("IMG_0002.heic", "image/heic"), "u1");
    expect(upload.mock.calls[0][0]).toBe("u1/logo.png");
    expect(upload.mock.calls[0][2]).toMatchObject({ contentType: "image/png" });
    expect(url).toContain("u1/logo.png");
  });
});

import { supabase } from "@/integrations/supabase/client";

/**
 * Uploading a company logo. Pros pick whatever their phone or designer gave them, so this
 * takes the common image types as they are and turns phone formats the card cannot show
 * everywhere (HEIC, HEIF, AVIF) into WebP or PNG in the browser first.
 */

/** The storage limit for one card file. */
export const LOGO_MAX_BYTES = 25 * 1024 * 1024;
const DIRECT = ["png", "jpg", "jpeg", "webp", "svg", "gif"];
const CONVERT = ["heic", "heif", "avif"];
export const LOGO_ACCEPT = [...DIRECT, ...CONVERT].map((e) => `.${e}`).join(",") + ",image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/heic,image/heif,image/avif";
export const LOGO_TYPES_TEXT = "PNG, JPG, WebP, SVG, GIF, HEIC or AVIF";

const MIME_EXT: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/jpg": "jpg", "image/webp": "webp", "image/svg+xml": "svg", "image/gif": "gif",
  "image/heic": "heic", "image/heif": "heif", "image/heic-sequence": "heic", "image/heif-sequence": "heif", "image/avif": "avif",
};
const CONTENT_TYPE: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml", gif: "image/gif" };

/** The file's type as an extension we know, from its name first and its reported type second; null for anything else. */
export function logoFileExt(file: { name: string; type?: string }): string | null {
  const fromName = (/\.([a-z0-9]+)$/i.exec(file.name)?.[1] ?? "").toLowerCase();
  if (DIRECT.includes(fromName) || CONVERT.includes(fromName)) return fromName;
  return MIME_EXT[(file.type ?? "").toLowerCase()] ?? null;
}
export const logoNeedsConverting = (ext: string) => CONVERT.includes(ext);

/** Why a picked file cannot be used, in words a pro can act on; null when it is fine. */
export function logoFileProblem(file: { name: string; type?: string; size: number }): string | null {
  if (!logoFileExt(file)) return `That file type can't be used for a logo. Pick a ${LOGO_TYPES_TEXT} file.`;
  if (file.size > LOGO_MAX_BYTES) return `That file is too big (${(file.size / 1024 / 1024).toFixed(1)} MB). Logos can be up to 25 MB.`;
  if (file.size === 0) return "That file is empty. Pick another one.";
  return null;
}

const CANT_CONVERT = "We couldn't read that photo format on this device. Save it as a PNG or JPG and try again.";

async function drawToBlob(source: Blob): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const bmp = await createImageBitmap(source);
    // A logo never needs to be bigger than this on a card.
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * k));
    canvas.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const as = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b && b.type === type ? b : null), type, 0.92));
    return (await as("image/webp")) ?? (await as("image/png"));
  } catch {
    return null;
  }
}

/** The file ready to store: as it is for the common types, converted to WebP or PNG for HEIC, HEIF and AVIF. */
export async function prepareLogoFile(file: File): Promise<{ blob: Blob; ext: string }> {
  const ext = logoFileExt(file);
  if (!ext) throw new Error(logoFileProblem(file) ?? CANT_CONVERT);
  if (!logoNeedsConverting(ext)) return { blob: file, ext: ext === "jpeg" ? "jpg" : ext };
  // The browser may read the format itself (AVIF nearly everywhere, HEIC in Safari).
  let out = await drawToBlob(file);
  if (!out && (ext === "heic" || ext === "heif")) {
    try {
      const heic2any = (await import("heic2any")).default as (o: { blob: Blob; toType: string }) => Promise<Blob | Blob[]>;
      const png = await heic2any({ blob: file, toType: "image/png" });
      out = Array.isArray(png) ? png[0] : png;
    } catch {
      out = null;
    }
  }
  if (!out) throw new Error(CANT_CONVERT);
  if (out.size > LOGO_MAX_BYTES) throw new Error("That photo is too big once converted. Logos can be up to 25 MB.");
  return { blob: out, ext: out.type === "image/webp" ? "webp" : "png" };
}

const storeError = (error: { message?: string }): Error => {
  const msg = String(error.message ?? "");
  if (/too large|exceeded|maximum/i.test(msg)) return new Error("That file is too big. Logos can be up to 25 MB.");
  if (/mime|type|row-level|policy/i.test(msg)) return new Error(`That file type can't be stored. Pick a ${LOGO_TYPES_TEXT} file.`);
  return new Error("The logo didn't upload. Check your connection and try again.");
};

/** A file name inside the pro's folder: letters, numbers, dashes and one folder level only. */
const safeName = (name: string) => (/^[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(name) ? name : "logo");

/**
 * Checks, converts if needed and stores the logo in the pro's own folder; returns the address to save.
 * `name` is the file's name there without its ending: "logo" for the card's own slot (replaced on each
 * upload), or a dated name under "brand/" for a brand logo, so the original is always kept.
 */
export async function uploadCardLogo(file: File, userId: string, name = "logo"): Promise<string> {
  const problem = logoFileProblem(file);
  if (problem) throw new Error(problem);
  const { blob, ext } = await prepareLogoFile(file);
  const path = `${userId}/${safeName(name)}.${ext}`;
  const { error } = await supabase.storage.from("card-assets").upload(path, blob, { upsert: true, contentType: CONTENT_TYPE[ext] ?? blob.type });
  if (error) throw storeError(error);
  const { data } = supabase.storage.from("card-assets").getPublicUrl(path);
  return `${data.publicUrl}?t=${Date.now()}`;
}

/** Stores a copy the app made of a logo (cleaned, white or dark), always a PNG, beside the original. */
export async function uploadLogoVersion(png: Blob, userId: string, name: string): Promise<string> {
  if (png.size > LOGO_MAX_BYTES) throw new Error("That file is too big. Logos can be up to 25 MB.");
  const path = `${userId}/${safeName(name)}.png`;
  const { error } = await supabase.storage.from("card-assets").upload(path, png, { upsert: true, contentType: "image/png" });
  if (error) throw storeError(error);
  return supabase.storage.from("card-assets").getPublicUrl(path).data.publicUrl;
}

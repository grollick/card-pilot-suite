import { supabase } from "@/integrations/supabase/client";
import { prepareLogoFile } from "@/lib/logoUpload";
import { TRUST_BUCKET, TRUST_MAX_BYTES, type TrustKind } from "@/lib/trust";

/**
 * Uploading a licence or insurance document. It goes to the private trust bucket, in the pro's own
 * folder, and is never given a public address. Phone photo formats (HEIC, HEIF, AVIF) are turned
 * into WebP or PNG in the browser first.
 */
const DIRECT = ["jpg", "jpeg", "png", "webp", "pdf"];
const CONVERT = ["heic", "heif", "avif"];
const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  "image/heic": "heic", "image/heif": "heif", "image/avif": "avif",
};
const CONTENT_TYPE: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };
export const TRUST_ACCEPT = [...DIRECT, ...CONVERT].map((e) => `.${e}`).join(",") + "," + Object.keys(MIME_EXT).join(",");
export const TRUST_TYPES_TEXT = "a photo (JPG, PNG, WebP, HEIC) or a PDF, up to 10 MB";

export function trustFileExt(file: { name: string; type?: string }): string | null {
  const fromName = (/\.([a-z0-9]+)$/i.exec(file.name)?.[1] ?? "").toLowerCase();
  if (DIRECT.includes(fromName) || CONVERT.includes(fromName)) return fromName;
  return MIME_EXT[(file.type ?? "").toLowerCase()] ?? null;
}

/** Why a picked file cannot be used, in plain words; null when it is fine. */
export function trustFileProblem(file: { name: string; type?: string; size: number }): string | null {
  if (!trustFileExt(file)) return `That file type can't be used. Pick ${TRUST_TYPES_TEXT}.`;
  if (file.size === 0) return "That file is empty. Pick another one.";
  if (file.size > TRUST_MAX_BYTES) return `That file is too big (${(file.size / 1024 / 1024).toFixed(1)} MB). Documents can be up to 10 MB.`;
  return null;
}

/** Checks, converts if needed and stores the document; returns where it was put (never an address anyone can open). */
export async function uploadTrustDocument(file: File, userId: string, kind: TrustKind): Promise<string> {
  const problem = trustFileProblem(file);
  if (problem) throw new Error(problem);
  let ext = trustFileExt(file)!;
  let blob: Blob = file;
  if (CONVERT.includes(ext)) ({ blob, ext } = await prepareLogoFile(file));
  if (ext === "jpeg") ext = "jpg";
  if (blob.size > TRUST_MAX_BYTES) throw new Error("That photo is too big once converted. Documents can be up to 10 MB.");
  const path = `${userId}/${kind}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(TRUST_BUCKET).upload(path, blob, { upsert: false, contentType: CONTENT_TYPE[ext] ?? blob.type });
  if (error) {
    const msg = String(error.message ?? "");
    if (/too large|exceeded|maximum/i.test(msg)) throw new Error("That file is too big. Documents can be up to 10 MB.");
    if (/row-level|policy|unauthorized/i.test(msg)) throw new Error("The Trust panel is part of Pro, Ultra and Agency.");
    if (/mime|type/i.test(msg)) throw new Error(`That file type can't be stored. Pick ${TRUST_TYPES_TEXT}.`);
    throw new Error("The document didn't upload. Check your connection and try again.");
  }
  return path;
}

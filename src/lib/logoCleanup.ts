import { supabase } from "@/integrations/supabase/client";
import { LOGO_DARK, LOGO_WHITE } from "@/lib/brandLogoPick";
import { cleanLogoPixels, hasOwnBacking, hexOf, inkOf, type CleanedLogo, type Pixels, type Rgb } from "@/lib/logoPixels";

/**
 * Automatic logo clean-up in the browser. A see-through logo or one on a flat colour is handled right
 * here, for free and in a moment. A logo on a photo or another busy background is sent to the server to
 * be redrawn without it, then finished here the same way. Whatever happens the upload is never changed
 * or lost: a failure just means there is no cleaned copy, and the pro is told.
 */
const rgb = (hex: string): Rgb => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const WHITE = rgb(LOGO_WHITE), DARK = rgb(LOGO_DARK);
/** Big enough to stay sharp anywhere a logo is drawn, small enough to work through quickly on a phone. */
const WORK_SIZE = 1024;

async function bitmapOf(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function" && blob.type !== "image/svg+xml") {
    try { return await createImageBitmap(blob); } catch { /* fall through to an <img> */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error("unreadable")); img.src = url; });
    return img;
  } finally {
    // The picture is decoded by now; the temporary address can go once it has drawn.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/** A picture file as plain pixels, scaled to fit the working size. */
export async function pixelsOf(blob: Blob, max = WORK_SIZE): Promise<Pixels> {
  const src = await bitmapOf(blob);
  const sw = (src as any).naturalWidth || src.width || max, sh = (src as any).naturalHeight || src.height || max;
  const k = Math.min(1, max / Math.max(sw, sh)) || 1;
  // A vector logo has no size of its own worth keeping: draw it at the working size.
  const grow = blob.type === "image/svg+xml" ? max / Math.max(sw, sh) : k;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * grow));
  canvas.height = Math.max(1, Math.round(sh * grow));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(src as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  (src as ImageBitmap).close?.();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { data: img.data, width: img.width, height: img.height };
}

function canvasOf(p: Pixels): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = p.width; canvas.height = p.height;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(p.width, p.height);
  img.data.set(p.data);
  ctx.putImageData(img, 0, 0);
  return canvas;
}
export const pngOf = (p: Pixels): Promise<Blob> => new Promise((ok, fail) => canvasOf(p).toBlob((b) => (b ? ok(b) : fail(new Error("no png"))), "image/png"));

export interface LogoCleanup {
  /** Ready-to-store PNGs; null where there is no such copy. */
  clean: Blob | null; white: Blob | null; dark: Blob | null;
  /** The drawn colour of the logo that will be used as the main one, #rrggbb. */
  ink: string | null;
  /** The upload fills its whole box (its own backing) and the drawn colour of the upload itself. */
  original: { hasBackground: boolean; ink: string | null };
  /** What the upload's background was. */
  background: CleanedLogo["background"];
  /** The server redrew it (a busy background). */
  redrawn: boolean;
  /** Set when the clean-up could not be done; the upload is used as it is. */
  problem: string | null;
}

export const CLEANUP_FAILED = "We couldn't clean up this logo automatically, so it's used exactly as you uploaded it.";

/** An inline picture as a file, decoded here rather than fetched (a page is not always allowed to fetch inline data). */
function blobOfDataUrl(dataUrl: string): Blob {
  const at = dataUrl.indexOf(",");
  const type = /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? "image/png";
  const bin = atob(dataUrl.slice(at + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Asks the server to redraw a logo that sits on a busy background; null with the reason when it could not. */
async function redrawOnNothing(p: Pixels): Promise<{ pixels: Pixels | null; problem: string | null }> {
  try {
    const image = canvasOf(p).toDataURL("image/jpeg", 0.9);
    const { data, error } = await supabase.functions.invoke("logo-cleanup", { body: { image } });
    if (error || !data?.ok || typeof data.image !== "string") return { pixels: null, problem: (data?.message as string) || CLEANUP_FAILED };
    return { pixels: await pixelsOf(blobOfDataUrl(data.image)), problem: null };
  } catch (err) {
    console.warn("Logo clean-up: the redraw could not be used", err);
    return { pixels: null, problem: CLEANUP_FAILED };
  }
}

/** Measures the upload only: enough to pick a readable copy later, with no clean-up (the Free plan). */
export async function measureLogo(file: Blob): Promise<{ hasBackground: boolean; ink: string | null }> {
  try {
    const p = await pixelsOf(file, 256);
    const ink = inkOf(p);
    return { hasBackground: hasOwnBacking(p), ink: ink ? hexOf(ink) : null };
  } catch {
    return { hasBackground: true, ink: null };
  }
}

/** The whole clean-up for one uploaded logo. Never throws. */
export async function cleanLogo(file: Blob): Promise<LogoCleanup> {
  const none = (problem: string | null, original = { hasBackground: true, ink: null as string | null }, background: CleanedLogo["background"] = "busy", redrawn = false): LogoCleanup =>
    ({ clean: null, white: null, dark: null, ink: original.ink, original, background, redrawn, problem });
  let source: Pixels;
  try { source = await pixelsOf(file); } catch { return none(CLEANUP_FAILED); }
  const ownInk = inkOf(source);
  const original = { hasBackground: hasOwnBacking(source), ink: ownInk ? hexOf(ownInk) : null };
  try {
    let result = cleanLogoPixels(source, WHITE, DARK);
    let redrawn = false;
    if (result.background === "busy") {
      const redo = await redrawOnNothing(source);
      if (!redo.pixels) return none(redo.problem, original, "busy");
      result = cleanLogoPixels(redo.pixels, WHITE, DARK, { redrawn: true });
      redrawn = true;
      // The redraw must really have left the logo on nothing; otherwise it is not used.
      if (!result.clean) return none(CLEANUP_FAILED, original, "busy", true);
    }
    if (!result.white || !result.dark) return none(result.background === "busy" ? CLEANUP_FAILED : null, original, result.background, redrawn);
    return {
      clean: result.clean ? await pngOf(result.clean) : null,
      white: await pngOf(result.white), dark: await pngOf(result.dark),
      ink: result.ink ?? original.ink, original, background: redrawn ? "busy" : result.background, redrawn, problem: null,
    };
  } catch (err) {
    console.warn("Logo clean-up failed", err);
    return none(CLEANUP_FAILED, original);
  }
}

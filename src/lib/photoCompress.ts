import { PHOTO_QUOTE_LIMITS, fitWithin } from "@/lib/photoQuote";

/**
 * Shrinks a customer's photo in the browser before it is sent: longest side 1600px, saved as JPEG.
 * Redrawing the picture also drops everything hidden inside the file (where and when it was taken).
 */
export async function compressPhoto(file: Blob, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  try {
    const size = fitWithin(bitmap.width, bitmap.height, PHOTO_QUOTE_LIMITS.maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    // A see-through picture gets a white backing, since JPEG has no see-through.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (!blob) throw new Error("no picture");
    return blob;
  } finally {
    bitmap.close?.();
  }
}

/** Shrinks every photo, and shrinks harder if they are still over the total limit together. */
export async function compressPhotos(files: Blob[]): Promise<Blob[]> {
  for (const quality of [0.82, 0.68, 0.5]) {
    const out = await Promise.all(files.map((f) => compressPhoto(f, quality)));
    if (out.reduce((n, b) => n + b.size, 0) <= PHOTO_QUOTE_LIMITS.maxTotalBytes) return out;
  }
  throw new Error("too_big");
}

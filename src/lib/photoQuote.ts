// Photo quote: the shared rules for the "Send a photo, get a quote" part of a card.
// Mirrored byte-for-byte in supabase/functions/photo-quote/shared.ts (parity test), so the browser
// and the server never disagree on a limit or on what counts as a clean picture.

/** Hard limits, enforced on the server and shown in the browser. */
export const PHOTO_QUOTE_LIMITS = {
  maxPhotos: 5,
  /** All photos of one request together. */
  maxTotalBytes: 10 * 1024 * 1024,
  /** Longest side after the browser shrinks a photo. */
  maxSide: 1600,
  nameChars: 120,
  serviceChars: 120,
  descriptionChars: 1000,
  headingChars: 60,
  noteChars: 200,
  summaryChars: 1500,
  /** Photo quotes one visitor can send in an hour, across every card. */
  visitorPerHour: 5,
} as const;

/** The lowest plan that includes photo quotes. Free never has it. */
export const PHOTO_QUOTE_MIN_TIER = "pro" as const;
export const PHOTO_QUOTE_HEADING = "Send a photo, get a quote";
export const PHOTO_QUOTE_BUTTON = "Snap the problem";
export const PHOTO_QUOTE_NOTE = "Take or upload up to 5 photos. Only this business sees them.";
/** Lead source and note type the server files a photo quote under. */
export const PHOTO_QUOTE_SOURCE = "photo_quote";
export const PHOTO_QUOTE_ACTIVITY = "photo_quote_lead";

export interface PhotoQuoteSettings { enabled: boolean; heading: string; note: string }

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The card's saved photo quote settings (theme_json.photo_quote). Nothing saved means off. */
export function photoQuoteSettingsOf(themeJson: unknown): PhotoQuoteSettings {
  const raw = themeJson && typeof themeJson === "object" ? (themeJson as Record<string, unknown>).photo_quote : null;
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { enabled: r.enabled === true, heading: text(r.heading, PHOTO_QUOTE_LIMITS.headingChars), note: text(r.note, PHOTO_QUOTE_LIMITS.noteChars) };
}

/** The settings to save back on the card after a change. */
export function withPhotoQuoteSettings(themeJson: unknown, patch: Partial<PhotoQuoteSettings>): PhotoQuoteSettings {
  const next = { ...photoQuoteSettingsOf(themeJson), ...patch };
  return { enabled: next.enabled === true, heading: text(next.heading, PHOTO_QUOTE_LIMITS.headingChars), note: text(next.note, PHOTO_QUOTE_LIMITS.noteChars) };
}

/** The size a photo is shrunk to: the longest side at most `max`, never enlarged. */
export function fitWithin(width: number, height: number, max: number = PHOTO_QUOTE_LIMITS.maxSide): { width: number; height: number } {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
  const k = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/** What the pro reads in the lead's timeline. */
export function photoQuoteDescription(input: { service?: string | null; description?: string | null; count: number }): string {
  const service = text(input.service, PHOTO_QUOTE_LIMITS.serviceChars);
  const details = text(input.description, PHOTO_QUOTE_LIMITS.descriptionChars);
  return [service && `Service: ${service}`, details && `Details: ${details}`, `${input.count} photo${input.count === 1 ? "" : "s"} attached`].filter(Boolean).join("\n");
}

/** "jpeg" or "webp" from the file's first bytes, whatever its name says. Anything else is refused. */
export function imageKind(bytes: Uint8Array): "jpeg" | "webp" | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  const tag = (at: number) => String.fromCharCode(bytes[at] ?? 0, bytes[at + 1] ?? 0, bytes[at + 2] ?? 0, bytes[at + 3] ?? 0);
  if (bytes.length > 15 && tag(0) === "RIFF" && tag(8) === "WEBP") return "webp";
  return null;
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** JPEG: drops the blocks that can carry where and when a photo was taken (Exif, XMP, IPTC, comments). */
function cleanJpeg(bytes: Uint8Array): { bytes: Uint8Array; removed: number } {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let at = 2, removed = 0;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) break;
    const marker = bytes[at + 1];
    if (marker === 0xff) { at += 1; continue; }
    // Start of the picture itself: everything from here is kept as it is.
    if (marker === 0xda || marker === 0xd9) break;
    const size = (bytes[at + 2] << 8) | bytes[at + 3];
    if (size < 2 || at + 2 + size > bytes.length) break;
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (drop) removed += 1; else parts.push(bytes.subarray(at, at + 2 + size));
    at += 2 + size;
  }
  parts.push(bytes.subarray(at));
  return { bytes: removed ? join(parts) : bytes, removed };
}

/** WebP: drops the EXIF and XMP chunks and clears their flags. */
function cleanWebp(bytes: Uint8Array): { bytes: Uint8Array; removed: number } {
  const tag = (at: number) => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
  const parts: Uint8Array[] = [];
  let at = 12, removed = 0;
  while (at + 8 <= bytes.length) {
    const name = tag(at);
    const size = bytes[at + 4] | (bytes[at + 5] << 8) | (bytes[at + 6] << 16) | (bytes[at + 7] << 24);
    const end = Math.min(bytes.length, at + 8 + size + (size % 2));
    if (size < 0) break;
    if (name === "EXIF" || name === "XMP ") removed += 1;
    else if (name === "VP8X") { const chunk = bytes.slice(at, end); chunk[8] = chunk[8] & ~0x0c; parts.push(chunk); }
    else parts.push(bytes.subarray(at, end));
    at = end;
  }
  if (!removed) return { bytes, removed };
  const body = join(parts);
  const out = new Uint8Array(12 + body.length);
  out.set(bytes.subarray(0, 12), 0);
  out.set(body, 12);
  const total = out.length - 8;
  out[4] = total & 0xff; out[5] = (total >> 8) & 0xff; out[6] = (total >> 16) & 0xff; out[7] = (total >> 24) & 0xff;
  return { bytes: out, removed };
}

/**
 * A copy of the picture with its hidden details removed (location, camera, date). The browser already
 * redraws every photo, which drops them; the server runs this on what actually arrived, so a photo
 * sent around the app's own form is cleaned too. Null when the file is not a JPEG or WebP picture.
 */
export function stripImageMetadata(bytes: Uint8Array): { bytes: Uint8Array; kind: "jpeg" | "webp"; removed: number } | null {
  const kind = imageKind(bytes);
  if (!kind) return null;
  const done = kind === "jpeg" ? cleanJpeg(bytes) : cleanWebp(bytes);
  return { ...done, kind };
}

/** True when the picture still carries an Exif block (where a phone writes the location). */
export function hasExif(bytes: Uint8Array): boolean {
  const done = stripImageMetadata(bytes);
  return !!done && done.removed > 0;
}

/** The AI's draft is a job summary only: any sentence that names an amount of money is dropped. */
export function withoutPrices(summary: string): string {
  const money = /[$€£]\s?\d|\d[\d,.]*\s?(dollars?|bucks|cad|usd|eur|gbp)\b/i;
  return summary.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s && !money.test(s)).join(" ").slice(0, PHOTO_QUOTE_LIMITS.summaryChars);
}

/** How long photos from a request that was started but never sent are kept. */
export const UNSENT_UPLOAD_HOURS = 24;

/**
 * Which stored photos to delete: uploads older than a day whose request was never sent.
 * A photo of a sent request is never picked, whatever its age; nor is anything outside the
 * owner/request/file layout, or a file with no readable date.
 */
export function unsentUploadPaths(objects: { name: string; created_at: string | null }[], sentRequestIds: Iterable<string>, now: number): string[] {
  const sent = new Set(Array.from(sentRequestIds, (id) => id.toLowerCase()));
  const cutoff = now - UNSENT_UPLOAD_HOURS * 60 * 60 * 1000;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  return objects.filter((o) => {
    const parts = (o.name || "").toLowerCase().split("/");
    if (parts.length !== 3 || !uuid.test(parts[0]) || !uuid.test(parts[1]) || !/^\d\.jpg$/.test(parts[2])) return false;
    const made = o.created_at ? new Date(o.created_at).getTime() : NaN;
    if (!Number.isFinite(made) || made >= cutoff) return false;
    return !sent.has(parts[1]);
  }).map((o) => o.name);
}

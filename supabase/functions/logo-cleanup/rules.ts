/** What the server accepts for a logo clean-up and what it asks for. No imports, so the app's tests can read it. */
export const MAX_LOGO_BYTES = 4 * 1024 * 1024;

export const LOGO_CLEANUP_PROMPT = [
  'This picture shows a company logo with something behind it (a photo, a sign, a wall, a coloured box or a pattern).',
  'Return only the logo on a fully transparent background.',
  'Keep the logo exactly as it is: the same shapes, letters, spelling, colours and proportions.',
  'Do not redraw it in another style, do not add anything, do not leave out any part of it, and do not add a shadow, border or backing.',
  'Remove everything that is not part of the logo.',
].join(' ');

const TYPES: Record<string, string> = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', webp: 'image/webp' };

/** An inline picture (data URL) as bytes; null unless it is a PNG, JPG or WebP within the size limit. */
export function decodeLogoImage(dataUrl: string): { bytes: ArrayBuffer; type: string } | null {
  const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) return null;
  let bin: string;
  try { bin = atob(m[2]); } catch { return null; }
  if (!bin.length || bin.length > MAX_LOGO_BYTES) return null;
  const buffer = new ArrayBuffer(bin.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  // The bytes must really be that kind of picture, whatever the label says.
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const webp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  const type = png ? 'png' : jpg ? 'jpeg' : webp ? 'webp' : null;
  return type ? { bytes: buffer, type: TYPES[type] } : null;
}

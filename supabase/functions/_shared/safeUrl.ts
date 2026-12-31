/** URL checks for anything the server (or a paid service on its behalf) is asked to fetch. */

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (!h || !h.includes(".") || h.includes(":") || h.startsWith("[")) return true; // bare names and IPv6 literals
  if (h === "localhost" || /\.(localhost|local|internal|lan|home|corp|test|invalid|onion)$/.test(h)) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 192 && b === 0) return true;
  } else if (/^[\d.]+$/.test(h) || /^0x/i.test(h)) {
    return true; // odd numeric forms
  }
  return false;
}

/** Returns a normalised public web address, or null when it must not be fetched. */
export function publicHttpUrl(input: unknown, opts: { httpsOnly?: boolean } = {}): string | null {
  if (typeof input !== "string") return null;
  let raw = input.trim();
  if (!raw || raw.length > 2000 || /[\s\\]/.test(raw)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" && (opts.httpsOnly || u.protocol !== "http:")) return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== "443" && u.port !== "80") return null;
  if (isPrivateHost(u.hostname)) return null;
  return u.toString();
}

/** True for images the app itself holds: this project's storage, or an inline image. */
export function isOwnImageUrl(input: unknown): input is string {
  if (typeof input !== "string" || !input) return false;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(input)) return input.length <= 12_000_000;
  try {
    const u = new URL(input);
    const own = new URL((globalThis as any).Deno?.env.get("SUPABASE_URL") ?? "");
    return u.protocol === "https:" && u.host === own.host && u.pathname.startsWith("/storage/v1/object/");
  } catch { return false; }
}

/** True for an IP address that is loopback, private, link-local (cloud metadata lives there) or otherwise not public. */
export function isPrivateIp(ip: string): boolean {
  const v = ip.trim().toLowerCase();
  const v4 = v.match(/^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b, c] = [Number(v4[1]), Number(v4[2]), Number(v4[3])];
    if ([a, b, c, Number(v4[4])].some((n) => n > 255)) return true;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if ((a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) return true;
    return false;
  }
  if (!v.includes(":")) return true; // not an address at all
  if (v === "::" || v === "::1") return true;
  const mapped = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mapped) {
    const hi = parseInt(mapped[1], 16), lo = parseInt(mapped[2], 16);
    return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  const first = parseInt(v.split(":")[0] || "0", 16);
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((first & 0xff00) === 0xff00) return true; // multicast
  if (first === 0x2001 && /^2001:(0?db8|0{1,4}):/.test(v)) return true; // documentation, Teredo
  if (first === 0x64 && v.startsWith("64:ff9b:")) return true; // NAT64 can wrap a private IPv4
  return false;
}

type Resolver = (host: string, type: "A" | "AAAA") => Promise<string[]>;

/**
 * True only when the name resolves, and every address it resolves to is public.
 * A public-looking name that points at an internal address is refused. Fails closed.
 */
export async function hostResolvesPublic(host: string, resolve?: Resolver): Promise<boolean> {
  const lookup: Resolver | undefined = resolve ?? (globalThis as any).Deno?.resolveDns?.bind((globalThis as any).Deno);
  if (!lookup) return false;
  let found = 0;
  for (const type of ["A", "AAAA"] as const) {
    let ips: string[] = [];
    try { ips = await lookup(host, type); } catch { continue; } // no record of this type
    for (const ip of ips) {
      if (isPrivateIp(ip)) return false;
      found++;
    }
  }
  return found > 0;
}

/** GET that re-checks every redirect hop: allowed address, then where its name really points. */
export async function fetchPublic(url: string, init: RequestInit = {}, maxRedirects = 3, resolve?: Resolver): Promise<Response> {
  let current = publicHttpUrl(url, { httpsOnly: true });
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!current) throw new Error("That address is not allowed");
    if (!(await hostResolvesPublic(new URL(current).hostname, resolve))) throw new Error("That address is not allowed");
    const res = await fetch(current, { ...init, redirect: "manual" });
    if (res.status < 300 || res.status >= 400) return res;
    const next = res.headers.get("location");
    await res.body?.cancel();
    if (!next) throw new Error("Bad redirect");
    current = publicHttpUrl(new URL(next, current).toString(), { httpsOnly: true });
  }
  throw new Error("Too many redirects");
}

/** Picture formats the app accepts from another website. SVG is left out: it can carry scripts. */
export const FETCHABLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"] as const;

export function fetchableImageType(header: string | null): string | null {
  const type = (header ?? "").split(";")[0].trim().toLowerCase();
  return (FETCHABLE_IMAGE_TYPES as readonly string[]).includes(type) ? type : null;
}

/**
 * Downloads one picture from a public website: https only, internal addresses refused on every hop,
 * a picture content type only, and hard limits on size and on total time (redirects and body included).
 */
export async function fetchPublicImage(
  url: string,
  opts: { maxBytes?: number; timeoutMs?: number; resolve?: Resolver } = {},
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const maxBytes = opts.maxBytes ?? 8 * 1024 * 1024;
  // One clock for the whole download: redirects and body included.
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), opts.timeoutMs ?? 15_000);
  try {
    return await downloadImage(url, maxBytes, stop.signal, opts.resolve);
  } finally {
    clearTimeout(timer);
  }
}

async function downloadImage(
  url: string, maxBytes: number, signal: AbortSignal, resolve?: Resolver,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const res = await fetchPublic(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; guzzl.pro/1.0)", Accept: "image/*" },
    signal,
  }, 3, resolve);
  if (!res.ok) { await res.body?.cancel(); throw new Error(`Failed to download image (${res.status})`); }
  const contentType = fetchableImageType(res.headers.get("content-type"));
  if (!contentType) { await res.body?.cancel(); throw new Error("URL did not return an image"); }
  if (Number(res.headers.get("content-length") || 0) > maxBytes) { await res.body?.cancel(); throw new Error("Image is too large"); }
  if (!res.body) throw new Error("Empty image");
  // Read in pieces and stop at the limit, whatever the server said about the length.
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) { await reader.cancel(); throw new Error("Image is too large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.byteLength; }
  return { bytes, contentType };
}

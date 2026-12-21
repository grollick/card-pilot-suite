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

/** GET that re-checks every redirect hop against publicHttpUrl. */
export async function fetchPublic(url: string, init: RequestInit = {}, maxRedirects = 3): Promise<Response> {
  let current = publicHttpUrl(url, { httpsOnly: true });
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!current) throw new Error("That address is not allowed");
    const res = await fetch(current, { ...init, redirect: "manual" });
    if (res.status < 300 || res.status >= 400) return res;
    const next = res.headers.get("location");
    await res.body?.cancel();
    if (!next) throw new Error("Bad redirect");
    current = publicHttpUrl(new URL(next, current).toString(), { httpsOnly: true });
  }
  throw new Error("Too many redirects");
}

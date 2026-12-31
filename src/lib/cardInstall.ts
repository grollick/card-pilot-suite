// A customer can keep one pro's card on their home screen. The card page points the browser at that
// card's own app details (name, photo, opening address) instead of the guzzl.pro app's.

const STORAGE_MARKER = "/storage/v1/object/public/";

/** A stored photo cut square by the file service; any other picture cannot be used as an icon. */
export function squareIconUrl(photo: unknown, size: number): string | null {
  const value = typeof photo === "string" ? photo.trim() : "";
  const at = value.indexOf(STORAGE_MARKER);
  if (!/^https:\/\//i.test(value) || at === -1) return null;
  const [path, query = ""] = value.slice(at + STORAGE_MARKER.length).split("?");
  const params = new URLSearchParams({ width: String(size), height: String(size), resize: "cover", quality: "80" });
  const version = new URLSearchParams(query).get("t");
  if (version) params.set("t", version);
  return `${value.slice(0, at)}/storage/v1/render/image/public/${path}?${params.toString()}`;
}

const PATH_PART = /^[a-z0-9][a-z0-9_-]{0,62}$/i;

/** Where the browser reads this card's app details, or null when the address is not a plain card address. */
export function cardManifestUrl(base: string, handle: unknown, slug: unknown, origin: string): string | null {
  if (typeof handle !== "string" || !PATH_PART.test(handle)) return null;
  if (slug != null && slug !== "" && (typeof slug !== "string" || !PATH_PART.test(slug))) return null;
  const params = new URLSearchParams({ handle: handle.toLowerCase(), origin });
  if (slug) params.set("slug", String(slug).toLowerCase());
  return `${base.replace(/\/+$/, "")}/functions/v1/card-manifest?${params.toString()}`;
}

/** The label under the icon: the pro's name, else the business name, kept short. */
export function cardIconLabel(name: unknown, company: unknown): string {
  const pick = [name, company].map((v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "")).find(Boolean) || "guzzl.pro";
  return pick.slice(0, 30);
}

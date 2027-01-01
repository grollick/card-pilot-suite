/**
 * The picture work behind automatic logo clean-up, on plain pixels so it runs (and is tested) without a
 * browser canvas: tell what kind of background a logo has, remove a solid one, trim the empty edges,
 * make one-colour copies and measure the logo's own colour.
 */
export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export type Rgb = [number, number, number];
export type LogoBackground = { kind: "transparent" } | { kind: "solid"; colour: Rgb } | { kind: "busy" };

const dist = (d: Uint8ClampedArray, i: number, c: Rgb) => Math.max(Math.abs(d[i] - c[0]), Math.abs(d[i + 1] - c[1]), Math.abs(d[i + 2] - c[2]));
const copy = (p: Pixels): Pixels => ({ data: new Uint8ClampedArray(p.data), width: p.width, height: p.height });
export const hexOf = (c: Rgb): string => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

function borderIndexes(p: Pixels): number[] {
  const { width: w, height: h } = p, out: number[] = [];
  for (let x = 0; x < w; x++) { out.push(x * 4, ((h - 1) * w + x) * 4); }
  for (let y = 1; y < h - 1; y++) { out.push(y * w * 4, (y * w + w - 1) * 4); }
  return out;
}

/** How closely two colours must match to count as the same flat background, and where the soft edge ends. */
export const SOLID_TOLERANCE = 18;
const EDGE_TOLERANCE = 56;

/**
 * What is behind the logo: already see-through, one flat colour, or something busy (a photo, a gradient).
 * Read from the outer edge of the picture, where a logo file has its background.
 */
export function logoBackground(p: Pixels): LogoBackground {
  const edge = borderIndexes(p);
  if (!edge.length) return { kind: "busy" };
  const clear = edge.filter((i) => p.data[i + 3] < 16).length;
  if (clear / edge.length > 0.5) return { kind: "transparent" };
  // The most common edge colour, in coarse steps so JPEG noise lands in one bucket.
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (const i of edge) {
    if (p.data[i + 3] < 16) continue;
    const key = ((p.data[i] >> 4) << 8) | ((p.data[i + 1] >> 4) << 4) | (p.data[i + 2] >> 4);
    const b = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += p.data[i]; b.g += p.data[i + 1]; b.b += p.data[i + 2];
    buckets.set(key, b);
  }
  const top = [...buckets.values()].sort((a, b) => b.n - a.n)[0];
  if (!top) return { kind: "transparent" };
  const colour: Rgb = [top.r / top.n, top.g / top.n, top.b / top.n];
  const same = edge.filter((i) => p.data[i + 3] >= 16 && dist(p.data, i, colour) <= SOLID_TOLERANCE * 1.5).length;
  return same / edge.length >= 0.9 ? { kind: "solid", colour } : { kind: "busy" };
}

/**
 * Removes a flat background. Every part of the picture in the background's colour becomes see-through,
 * including the parts the logo closes in (the middle of a ring, the hole in an A or an O): left filled in,
 * those would show as blocks on a dark card and turn a one-colour copy into a blob. Where the logo's edge
 * blends into the background the pixel is kept only as much as it differs from it, so no pale fringe is
 * left. Pale parts of the logo that do not touch the background are not thinned out.
 */
export function removeSolidBackground(source: Pixels, colour: Rgb): Pixels {
  const p = copy(source), { width: w, height: h, data: d } = p;
  const count = w * h;
  const far = new Float32Array(count);
  const gone = new Uint8Array(count);
  for (let n = 0; n < count; n++) {
    far[n] = d[n * 4 + 3] < 16 ? 0 : dist(d, n * 4, colour);
    if (far[n] <= SOLID_TOLERANCE) gone[n] = 1;
  }
  const touchesBackground = (n: number) => {
    const x = n % w, y = (n - x) / w;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && gone[ny * w + nx]) return true;
    }
    return false;
  };
  for (let n = 0; n < count; n++) {
    const i = n * 4;
    if (gone[n]) { d[i + 3] = 0; continue; }
    if (far[n] > EDGE_TOLERANCE || !touchesBackground(n)) continue;
    // A blended edge pixel: keep as much of it as it differs from the background, and take the background's tint out of it.
    const keep = (far[n] - SOLID_TOLERANCE) / (EDGE_TOLERANCE - SOLID_TOLERANCE);
    d[i + 3] = Math.round(d[i + 3] * keep);
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, Math.round((d[i + k] - colour[k] * (1 - keep)) / Math.max(keep, 0.05))));
  }
  return p;
}

/** Cuts away the empty edges, leaving a small margin. Null when nothing is left to show. */
export function trimTransparent(p: Pixels, margin = 0.04): Pixels | null {
  const { width: w, height: h, data: d } = p;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0 || y1 < y0) return null;
  const pad = Math.round(Math.max(x1 - x0 + 1, y1 - y0 + 1) * margin);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) out.set(d.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + nw) * 4), y * nw * 4);
  return { data: out, width: nw, height: nh };
}

const lum = (d: Uint8ClampedArray, i: number) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;

/** How much of the logo's box is filled in, 0 to 1. A filled badge is near 1; lettering is far lower. */
export function coverage(p: Pixels): number {
  let on = 0;
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i] > 128) on++;
  return on / Math.max(1, p.width * p.height);
}

/**
 * A one-colour copy. Lettering and line marks become a flat shape in that colour. A filled badge would turn
 * into a blank block, so there the detail inside it (whatever differs most from the badge's main tone) is cut
 * out instead, the way a one-colour stamp of a badge is made.
 */
export function oneColour(source: Pixels, colour: Rgb): Pixels {
  const p = copy(source), d = p.data;
  const badge = coverage(source) > 0.6;
  let base = 0;
  if (badge) {
    const tones: number[] = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) tones.push(lum(d, i));
    tones.sort((a, b) => a - b);
    base = tones[Math.floor(tones.length / 2)] ?? 0;
  }
  for (let i = 0; i < d.length; i += 4) {
    if (badge && d[i + 3] > 0) {
      const away = Math.min(1, Math.abs(lum(d, i) - base) / 0.35);
      d[i + 3] = Math.round(d[i + 3] * (1 - away));
    }
    d[i] = colour[0]; d[i + 1] = colour[1]; d[i + 2] = colour[2];
  }
  return p;
}

/** The logo's own average drawn colour (see-through parts do not count); null when nothing is drawn. */
export function inkOf(p: Pixels): Rgb | null {
  let r = 0, g = 0, b = 0, a = 0;
  for (let i = 0; i < p.data.length; i += 4) { const al = p.data[i + 3] / 255; r += p.data[i] * al; g += p.data[i + 1] * al; b += p.data[i + 2] * al; a += al; }
  return a > 0 ? [r / a, g / a, b / a] : null;
}

/** The picture fills its whole box with no see-through edge: it carries its own backing. */
export function hasOwnBacking(p: Pixels): boolean {
  const edge = borderIndexes(p);
  return edge.length > 0 && edge.filter((i) => p.data[i + 3] > 240).length / edge.length > 0.9;
}

export interface CleanedLogo {
  /** Background removed and trimmed; null when there was nothing to remove or nothing left. */
  clean: Pixels | null; white: Pixels | null; dark: Pixels | null;
  /** The drawn colour of the cleaned logo, or of the upload when it was already see-through. */
  ink: string | null;
  /** What the upload's background was. */
  background: LogoBackground["kind"];
}

/**
 * The whole clean-up for a logo whose background is see-through or one flat colour. A busy background needs
 * the picture redrawn without it first (done on the server), after which the result comes back through here.
 */
export function cleanLogoPixels(source: Pixels, white: Rgb, dark: Rgb, opts: { /** The picture is a redraw of a busy logo: its see-through result is the cleaned copy. */ redrawn?: boolean } = {}): CleanedLogo {
  const bg = logoBackground(source);
  if (bg.kind === "busy") return { clean: null, white: null, dark: null, ink: null, background: "busy" };
  const cut = bg.kind === "solid" ? removeSolidBackground(source, bg.colour) : source;
  const trimmed = trimTransparent(cut);
  // A logo that was one flat colour edge to edge, or nearly all background, has nothing to clean.
  if (!trimmed || coverage(trimmed) < 0.005) return { clean: null, white: null, dark: null, ink: null, background: bg.kind };
  const ink = inkOf(trimmed);
  return {
    clean: bg.kind === "solid" || opts.redrawn ? trimmed : null,
    white: oneColour(trimmed, white), dark: oneColour(trimmed, dark),
    ink: ink ? hexOf(ink) : null, background: bg.kind,
  };
}

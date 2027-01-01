export type MediaFit = "cover" | "contain";
export const mediaFitOf = (value: unknown): MediaFit => value === "contain" ? "contain" : "cover";

/** The complete source inside a destination box, centred without stretching. */
export function wholeMediaRect(w: number, h: number, boxW: number, boxH: number) {
  const scale = Math.min(boxW / w, boxH / h);
  const width = w * scale, height = h * scale;
  return { x: (boxW - width) / 2, y: (boxH - height) / 2, width, height };
}
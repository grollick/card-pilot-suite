import {
  CARD_TEMPLATES_V2, COVER_VIDEO_LIMITS, MODERN_PHOTO_BOXES, ORIGINAL_PHOTO_BOXES, PROJECT_COMPARE_BOX, WHOLE_CARD_TEMPLATES, getWholeTemplate,
  type PhotoBox, type TemplatePhotoBoxes,
} from "./cardTemplates";

/**
 * Picture size advice for every place a pro uploads a picture. The numbers are worked out from
 * the box each template really draws on a 390 px wide phone (kept beside each template's
 * definition in cardTemplates.ts): at least twice that box, in a familiar shape and round numbers.
 * The check after an upload is advice only and never stops an upload.
 */

export type PhotoSpot = "avatar" | "cover" | "gallery" | "compare" | "logo" | "coverVideo";

interface Shape { label: string; ratio: number; sizes: PhotoBox[] }
const tall = (label: string, s: Shape): Shape => ({ label, ratio: 1 / s.ratio, sizes: s.sizes.map(([w, h]) => [h, w] as PhotoBox) });
const WIDE_4_3: Shape = { label: "wide 4:3", ratio: 4 / 3, sizes: [[800, 600], [1200, 900], [1600, 1200], [2000, 1500]] };
const WIDE_3_2: Shape = { label: "wide 3:2", ratio: 3 / 2, sizes: [[900, 600], [1200, 800], [1500, 1000], [1800, 1200]] };
const WIDE_16_9: Shape = { label: "wide 16:9", ratio: 16 / 9, sizes: [[800, 450], [1280, 720], [1600, 900], [1920, 1080]] };
const WIDE_5_4: Shape = { label: "wide 5:4", ratio: 5 / 4, sizes: [[500, 400], [1000, 800], [1500, 1200], [2000, 1600]] };
const SQUARE: Shape = { label: "square", ratio: 1, sizes: [[400, 400], [600, 600], [800, 800], [1000, 1000], [1200, 1200], [1600, 1600], [2000, 2000]] };
const PHOTO_SHAPES: Shape[] = [
  SQUARE, WIDE_4_3, WIDE_3_2, WIDE_16_9,
  { label: "wide 2:1", ratio: 2, sizes: [[800, 400], [1200, 600], [1600, 800], [2000, 1000]] },
  { label: "very wide 3:1", ratio: 3, sizes: [[900, 300], [1200, 400], [1500, 500], [1800, 600]] },
  tall("tall 3:4", WIDE_4_3), tall("tall 4:5", WIDE_5_4), tall("tall 2:3", WIDE_3_2), tall("tall 9:16", WIDE_16_9),
];
/** What a phone or camera records. */
const VIDEO_SHAPES: Shape[] = [
  { label: "tall 9:16", ratio: 9 / 16, sizes: [[720, 1280], [1080, 1920]] },
  { label: "wide 16:9", ratio: 16 / 9, sizes: [[1280, 720], [1920, 1080]] },
  { label: "square", ratio: 1, sizes: [[720, 720], [1080, 1080]] },
];

/** The shortest long side worth uploading, whatever the box: gallery and before/after pictures also open full width. */
const MIN_LONG: Record<Exclude<PhotoSpot, "logo">, number> = { avatar: 400, cover: 800, gallery: 1200, compare: 1200, coverVideo: 1280 };
/** A picture that opens full width on a phone needs this many px on its long side to stay sharp. */
const FULL_WIDTH_NEED = 780;
export const LOGO_MIN_PX = 400;
/** How far a picture's shape can be from its box before the crop is worth a warning. */
const CROP_FACTOR = 1.5;
/** Gallery tiles this wide or wider show the picture large, so a crop is worth mentioning; small tiles open the whole picture on tap. */
const LARGE_TILE = 200;

export interface PhotoAdvice {
  spot: PhotoSpot;
  /** The recommended size in px. */
  w: number; h: number;
  /** "square", "wide 16:9", "tall 4:5" ... */
  shape: string;
  /** Width divided by height of that shape. */
  ratio: number;
  /** The box the picture fills on a 390 px wide phone. */
  box: PhotoBox;
  /** False when the card's current template does not draw this picture. */
  shown: boolean;
  /** Whether a different shape is cropped in a way worth warning about. */
  crops: boolean;
}

/** The boxes a card draws: a template's own, the full-width layout's, or the original layouts' when it wears no template. */
export function photoBoxesFor(templateId: string | null | undefined): TemplatePhotoBoxes {
  if (templateId === "modern") return MODERN_PHOTO_BOXES;
  return (templateId && getWholeTemplate(templateId)?.photo) || ORIGINAL_PHOTO_BOXES;
}

/** Which template's boxes a saved card uses: a template's id, "modern" for the full-width layout, or null for the original layouts. */
export function photoTemplateIdOf(themeJson: Record<string, any> | null | undefined): string | null {
  const t = themeJson ?? {};
  if (t.cardLayout === "modern") return "modern";
  const layout = t.tokens?.header?.layout;
  if (typeof layout !== "string") return null;
  if (layout.startsWith("v2_")) return CARD_TEMPLATES_V2.find((x) => x.id === layout.slice(3))?.id ?? null;
  return WHOLE_CARD_TEMPLATES.find((x) => x.tokens.header.layout === layout)?.id ?? null;
}

function fit(box: PhotoBox, shapes: Shape[], minLong: number): { w: number; h: number; shape: string; ratio: number } {
  const r = box[0] / box[1];
  const shape = shapes.reduce((a, b) => (Math.abs(Math.log(b.ratio / r)) < Math.abs(Math.log(a.ratio / r)) ? b : a));
  const size = shape.sizes.find(([w, h]) => w >= box[0] * 2 && h >= box[1] * 2 && Math.max(w, h) >= minLong) ?? shape.sizes[shape.sizes.length - 1];
  return { w: size[0], h: size[1], shape: shape.label, ratio: shape.ratio };
}

/** The best size for a picture in one spot, for the template the card wears (null or undefined: no template). */
export function photoAdvice(spot: PhotoSpot, templateId?: string | null): PhotoAdvice {
  if (spot === "logo") return { spot, w: LOGO_MIN_PX, h: LOGO_MIN_PX, shape: "square or wide", ratio: 1, box: [LOGO_MIN_PX / 2, LOGO_MIN_PX / 2], shown: true, crops: false };
  const boxes = photoBoxesFor(templateId);
  if (spot === "coverVideo") {
    const box = boxes.video ?? boxes.cover ?? ORIGINAL_PHOTO_BOXES.cover!;
    return { spot, ...fit(box, VIDEO_SHAPES, MIN_LONG.coverVideo), box, shown: !!(boxes.video ?? boxes.cover), crops: true };
  }
  if (spot === "compare") {
    // The slider on the project's own page, or the template's own slider when that is bigger.
    const own = boxes.compare;
    const box = own && own[0] * own[1] > PROJECT_COMPARE_BOX[0] * PROJECT_COMPARE_BOX[1] ? own : PROJECT_COMPARE_BOX;
    return { spot, ...fit(box, PHOTO_SHAPES, MIN_LONG.compare), box, shown: true, crops: true };
  }
  const own = boxes[spot];
  const box = own ?? FALLBACK_BOX[spot];
  return { spot, ...fit(box, PHOTO_SHAPES, MIN_LONG[spot]), box, shown: !!own, crops: spot !== "gallery" || box[0] >= LARGE_TILE };
}

/** What to suggest for a picture the current template does not draw: a shape that suits most templates. */
const FALLBACK_BOX: Record<"avatar" | "cover" | "gallery", PhotoBox> = { avatar: [100, 100], cover: [358, 201], gallery: [151, 120] };

const NOT_SHOWN: Partial<Record<PhotoSpot, string>> = {
  avatar: "Your current template does not show a profile photo on the card.",
  cover: "Your current template does not show a cover photo.",
};

/** The short line under an upload button. */
export function photoHintText(advice: PhotoAdvice): string {
  if (advice.spot === "logo") return `Square or wide logo, PNG or SVG with a transparent background works best, at least ${LOGO_MIN_PX} px.`;
  const size = `${advice.w} × ${advice.h} px (${advice.shape})`;
  if (advice.spot === "coverVideo") {
    return `Best: ${size}, MP4 or WebM, up to ${COVER_VIDEO_LIMITS.maxSeconds} seconds and ${Math.round(COVER_VIDEO_LIMITS.maxBytes / 1024 / 1024)} MB.`;
  }
  const line = `Best: ${size}, JPG or PNG, under 5 MB.`;
  return advice.shown ? line : `${line} ${NOT_SHOWN[advice.spot] ?? ""}`.trim();
}

export interface PhotoCheck { small: boolean; crop: boolean }

/** How an uploaded picture compares with the advice. `vector` is an SVG, which is sharp at any size. */
export function photoCheck(advice: PhotoAdvice, size: { w: number; h: number } | null | undefined, vector = false): PhotoCheck {
  if (!size || !(size.w > 0) || !(size.h > 0)) return { small: false, crop: false };
  if (advice.spot === "logo") return { small: !vector && Math.max(size.w, size.h) < LOGO_MIN_PX, crop: false };
  const fullWidth = advice.spot === "gallery" || advice.spot === "compare";
  // Small: stretched past twice its box once it is fitted, or under a full phone width where it opens that wide.
  const small = !vector && (size.w < advice.box[0] * 2 || size.h < advice.box[1] * 2 || (fullWidth && Math.max(size.w, size.h) < FULL_WIDTH_NEED));
  const r = size.w / size.h;
  const boxR = advice.box[0] / advice.box[1];
  const crop = advice.crops && Math.max(r / boxR, boxR / r) > CROP_FACTOR;
  return { small, crop };
}

export const smallPhotoText = (advice: PhotoAdvice): string =>
  advice.spot === "logo"
    ? `This logo is a bit small and may look blurry. Best is at least ${LOGO_MIN_PX} px.`
    : `This ${advice.spot === "coverVideo" ? "video" : "picture"} is a bit small and may look blurry. Best is at least ${advice.w} × ${advice.h} px.`;
export const CROP_TEXT = "This picture will be cropped to fit.";
export const cropText = (spot: PhotoSpot): string => (spot === "coverVideo" ? "This video will be cropped to fit." : CROP_TEXT);
export const CROP_REPOSITION_TEXT = "Use Reposition to choose what shows.";

/** A picked or cropped picture's size in px, or null when this browser cannot read it (the upload still goes ahead). */
export async function imageSizeOf(source: Blob): Promise<{ w: number; h: number } | null> {
  try {
    if (typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(source);
      const out = { w: bmp.width, h: bmp.height };
      bmp.close?.();
      if (out.w > 0 && out.h > 0) return out;
    }
  } catch { /* fall through to an <img> */ }
  if (typeof Image === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return null;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(source);
    const img = new Image();
    const done = (v: { w: number; h: number } | null) => { URL.revokeObjectURL(url); resolve(v); };
    img.onload = () => done(img.naturalWidth > 0 && img.naturalHeight > 0 ? { w: img.naturalWidth, h: img.naturalHeight } : null);
    img.onerror = () => done(null);
    img.src = url;
  });
}

/** A video's frame size in px, or null when it cannot be read. */
export function videoSizeOf(source: Blob): Promise<{ w: number; h: number } | null> {
  if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(source);
    const el = document.createElement("video");
    const done = (v: { w: number; h: number } | null) => { URL.revokeObjectURL(url); resolve(v); };
    el.preload = "metadata";
    el.onloadedmetadata = () => done(el.videoWidth > 0 && el.videoHeight > 0 ? { w: el.videoWidth, h: el.videoHeight } : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}

// The only visitor details a public card view may save. Anything else a caller sends is dropped,
// so nobody can write their own fields into a pro's visitor records.
const TEXT_LIMITS: Record<string, number> = {
  utm_source: 100,
  utm_medium: 100,
  utm_campaign: 100,
  user_agent: 400,
  language: 35,
};

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  return cleaned || null;
};

export function cleanVisitorMeta(meta: unknown): Record<string, string | null> {
  const source = meta && typeof meta === "object" && !Array.isArray(meta) ? (meta as Record<string, unknown>) : {};
  const out: Record<string, string | null> = {};
  for (const [key, max] of Object.entries(TEXT_LIMITS)) out[key] = text(source[key], max);
  const referrer = text(source.referrer, 500);
  out.referrer = referrer && /^https?:\/\//i.test(referrer) ? referrer : null;
  const screen = text(source.screen, 20);
  out.screen = screen && /^\d{1,5}x\d{1,5}$/.test(screen) ? screen : null;
  return out;
}

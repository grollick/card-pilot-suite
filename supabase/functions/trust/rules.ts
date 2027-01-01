/**
 * Trust panel rules shared by the app and the server: who may use it, what a saved licence or
 * insurance record must hold, and where its private document may live. Pure, so both sides test it.
 */
export const TRUST_BUCKET = "trust-documents";
export const TRUST_KINDS = ["licence", "insurance"] as const;
export type TrustKind = (typeof TRUST_KINDS)[number];
export const TRUST_MAX_BYTES = 10 * 1024 * 1024;
export const TRUST_REGISTRY_MAX = 2000;
export const TRUST_DOC_EXTS = ["jpg", "jpeg", "png", "webp", "pdf"];
export const TRUST_PLAN_CODE = "trust_plan_required";
export const TRUST_PLAN_MESSAGE = "The Trust panel is part of Pro, Ultra and Agency.";
/** A card shows a review score from this many real customer reviews, and a jobs count from this many confirmed bookings. */
export const TRUST_MIN_REVIEWS = 3;
export const TRUST_MIN_JOBS = 5;

/** Paid plans only. `tier` is the displayed tier (free, pro, ultra, agency), worked out on the server. */
export const trustPlanAllowed = (tier: string | null | undefined): boolean => tier === "pro" || tier === "ultra" || tier === "agency";

/** A document belongs to its pro: their own folder, a name the app made, a type the bucket takes. */
export function documentPathOk(userId: string, kind: string, path: unknown): path is string {
  if (typeof path !== "string" || !TRUST_KINDS.includes(kind as TrustKind)) return false;
  const m = /^([0-9a-f-]{36})\/(licence|insurance)-[0-9a-f-]{36}\.([a-z0-9]+)$/.exec(path);
  return !!m && m[1] === userId && m[2] === kind && TRUST_DOC_EXTS.includes(m[3]);
}

/** The separate, server-created approved copy. It must remain in the same pro's private folder. */
export function approvedDocumentPathOk(userId: string, kind: string, path: unknown): path is string {
  if (typeof path !== "string" || !TRUST_KINDS.includes(kind as TrustKind)) return false;
  const m = /^([0-9a-f-]{36})\/(licence|insurance)-approved-[0-9a-f-]{36}\.([a-z0-9]+)$/.exec(path);
  return !!m && m[1] === userId && m[2] === kind && TRUST_DOC_EXTS.includes(m[3]);
}

/** A full public http(s) registry address, never a browser-supplied javascript or data URL. */
export function cleanRegistryUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > TRUST_REGISTRY_MAX || /\s/.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface TrustFields { reference_number: string | null; issuer: string; region: string | null; policy_type: string | null; expires_on: string | null }
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Checks what the pro typed. `today` is YYYY-MM-DD. Returns the fields to save, or what to fix. */
export function cleanTrustFields(kind: TrustKind, input: Record<string, unknown> | null | undefined, today: string): { ok: true; fields: TrustFields } | { ok: false; error: string } {
  const i = input ?? {};
  const issuer = text(i.issuer, 80), expires = text(i.expires_on, 10);
  if (expires && (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || Number.isNaN(Date.parse(expires + "T00:00:00Z")))) return { ok: false, error: "Pick the expiry date again." };
  if (expires && expires <= today) return { ok: false, error: "That expiry date has already passed. Add the current document." };
  if (kind === "licence") {
    const number = text(i.reference_number, 40), region = text(i.region, 60);
    if (number.length < 2) return { ok: false, error: "Add your licence number." };
    if (issuer.length < 2) return { ok: false, error: "Add who issued the licence." };
    if (region.length < 2) return { ok: false, error: "Add the province or state." };
    return { ok: true, fields: { reference_number: number, issuer, region, policy_type: null, expires_on: expires || null } };
  }
  const policy = text(i.policy_type, 60);
  if (issuer.length < 2) return { ok: false, error: "Add your insurance provider." };
  if (policy.length < 2) return { ok: false, error: "Add the policy type, for example liability." };
  if (!expires) return { ok: false, error: "Add the date the policy expires." };
  return { ok: true, fields: { reference_number: null, issuer, region: null, policy_type: policy, expires_on: expires } };
}

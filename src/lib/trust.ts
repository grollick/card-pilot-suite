import { TRUST_MIN_JOBS, TRUST_MIN_REVIEWS, type TrustKind } from "../../supabase/functions/trust/rules";
import { tierOf } from "@/lib/planTiers";

/**
 * The Trust panel (paid plans): a pro's checked licence and insurance, their real customer rating
 * and the jobs customers booked through guzzl.pro. This file is the one place the app reads what
 * a saved record's status is and what a card may show; the server decides the same things itself
 * in the `trust` function and the `get_card_trust` database function.
 */
export { TRUST_BUCKET, TRUST_KINDS, TRUST_MAX_BYTES, TRUST_MIN_JOBS, TRUST_MIN_REVIEWS, TRUST_PLAN_CODE, TRUST_PLAN_MESSAGE, TRUST_REGISTRY_MAX, approvedDocumentPathOk, cleanRegistryUrl, cleanTrustFields, documentPathOk, trustPlanAllowed } from "../../supabase/functions/trust/rules";
export type { TrustKind, TrustFields } from "../../supabase/functions/trust/rules";

export const TRUST_SETTINGS_PATH = "/app/settings?tab=trust";
export const TRUST_UPGRADE_TEXT = "Show customers your licence and insurance are checked. Part of Pro, Ultra and Agency.";

/** Whether a saved plan key (aliases included) has the Trust panel. */
export const planHasTrust = (planKey?: string | null): boolean => tierOf(planKey) !== "free";

export interface TrustItem {
  id: string; user_id: string; kind: TrustKind; status: "waiting" | "checked" | "needs_changes";
  reference_number: string | null; issuer: string; region: string | null; policy_type: string | null;
  expires_on: string | null; document_path: string; approved_document_path?: string | null; share_document?: boolean; show_last3: boolean; review_reason: string | null; submitted_at: string;
}
export type TrustStatus = "none" | "waiting" | "checked" | "needs_changes" | "expired";
export const TRUST_STATUS_LABEL: Record<TrustStatus, string> = {
  none: "Not added", waiting: "Waiting for review", checked: "Checked", needs_changes: "Needs changes", expired: "Expired",
};
export const TRUST_KIND_LABEL: Record<TrustKind, string> = { licence: "Licence", insurance: "Insurance" };

/** Today's date (YYYY-MM-DD) where the business is run, the day an expiry is judged against. */
export const trustToday = (now = new Date()): string => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(now);

/** A record is expired from the day on its document, whatever an admin decided before. */
export function trustStatus(item: Pick<TrustItem, "status" | "expires_on"> | null | undefined, today = trustToday()): TrustStatus {
  if (!item) return "none";
  if (item.expires_on && item.expires_on <= today) return "expired";
  return item.status;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2027-03-15" → "March 2027". */
export function monthYear(date: string): string {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(date);
  return m && MONTHS[Number(m[2]) - 1] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
}

/** What the server says a card may show. Every key is present only when it is true today. */
export interface CardTrust {
  licence?: { issuer: string; region?: string | null; last3?: string | null; valid_through?: string | null; checked_on?: string | null; document_shared?: boolean };
  insurance?: { valid_through: string; issuer?: string | null; region?: string | null; policy_type?: string | null; last3?: string | null; checked_on?: string | null; document_shared?: boolean };
  reviews?: { count: number; average: number };
  jobs?: number;
}
/** What the details sheet lists for a checked licence or insurance. Each row only when the server sent it. */
export interface TrustDetails { issuer?: string; region?: string; policyType?: string; last3?: string; /** "March 2028". */ validUntil?: string; /** "January 1, 2027". */ checkedOn?: string }
export interface TrustTile { id: "licence" | "insurance" | "reviews" | "jobs"; /** Explicit consent to open an approved copy, never a private path. */ documentShared?: boolean; /** A figure shown large. */ value?: string; title: string; lines: string[]; details?: TrustDetails }

export const TRUST_CHECKED_NOTE = "What checked means: a guzzl.pro reviewer compared the pro's document with these details and confirmed it was current on the date above.";
export const TRUST_JOBS_NOTE = "Jobs customers booked and confirmed through guzzl.pro.";
export const TRUST_SHARE_NUDGE = "Let customers view your approved document";

/** "2027-01-01" → "January 1, 2027". */
export function longDate(date: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  return m && MONTHS[Number(m[2]) - 1] ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "";
}
const text = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const detailsOf = (d: { issuer?: string | null; region?: string | null; policy_type?: string | null; last3?: string | null; valid_through?: string | null; checked_on?: string | null }): TrustDetails => {
  const out: TrustDetails = {
    issuer: text(d.issuer), region: text(d.region), policyType: text(d.policy_type),
    last3: typeof d.last3 === "string" && d.last3.length === 3 ? d.last3 : undefined,
    validUntil: d.valid_through ? monthYear(d.valid_through) || undefined : undefined,
    checkedOn: longDate(d.checked_on) || undefined,
  };
  (Object.keys(out) as Array<keyof TrustDetails>).forEach((k) => out[k] === undefined && delete out[k]);
  return out;
};

/**
 * The tiles of a card's Trust panel. Each appears only when true: a checked, unexpired licence or
 * insurance, a rating from three or more real customer reviews, and five or more confirmed bookings.
 * An empty list hides the whole panel.
 */
export function trustTiles(data: CardTrust | null | undefined, today = trustToday()): TrustTile[] {
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const out: TrustTile[] = [];
  const lic = data.licence;
  if (lic?.issuer) {
    const last3 = typeof lic.last3 === "string" && lic.last3.length === 3 ? lic.last3 : "";
    out.push({ id: "licence", documentShared: lic.document_shared === true, title: "Licence checked", lines: [[lic.issuer, lic.region].filter(Boolean).join(", "), ...(last3 ? [`Licence ending ${last3}`] : []), "Verified by guzzl.pro"], details: detailsOf(lic) });
  }
  const ins = data.insurance;
  if (ins?.valid_through && ins.valid_through > today && monthYear(ins.valid_through)) {
    out.push({ id: "insurance", documentShared: ins.document_shared === true, title: "Insured", lines: [`Valid through ${monthYear(ins.valid_through)}`], details: detailsOf(ins) });
  }
  const rev = data.reviews;
  if (rev && rev.count >= TRUST_MIN_REVIEWS && rev.average > 0) {
    out.push({ id: "reviews", value: Number(rev.average).toFixed(1), title: "out of 5", lines: [`${rev.count} customer reviews`] });
  }
  if (typeof data.jobs === "number" && data.jobs >= TRUST_MIN_JOBS) {
    out.push({ id: "jobs", value: String(data.jobs), title: "jobs booked", lines: ["Through guzzl.pro"] });
  }
  return out;
}

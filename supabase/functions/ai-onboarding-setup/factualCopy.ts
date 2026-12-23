// Card text written for a new pro may only state facts we were given:
// the trade, the services and the area. Promises the pro never made
// (timing, pricing, guarantees, licences, experience, ratings) are replaced.
// Mirrored byte-for-byte in supabase/functions/ai-onboarding-setup/factualCopy.ts.

export const UNSUPPORTED_CLAIM_PATTERNS: RegExp[] = [
  /\bguarantee\w*/i,
  /\bwarrant(y|ies|ied)\b/i,
  /\bsatisfaction\b/i,
  /\bon[- ]time\b/i,
  /\bpunctual\w*/i,
  /\bsame[- ]day\b/i,
  /\b24\s?\/\s?7\b/i,
  /\bup[- ]?front\b/i,
  /\bno hidden\b/i,
  /\b(transparent|honest|fair|flat[- ]rate|affordable|competitive|best|lowest)\s+(pricing|prices?|rates?|quotes?)\b/i,
  /\bfree\s+(quotes?|estimates?|consult\w*)\b/i,
  /\blicen[sc]ed?\b/i,
  /\binsured\b/i,
  /\bbonded\b/i,
  /\bcertified\b/i,
  /\baccredited\b/i,
  /\b\d+\s*\+?\s*(years?|yrs?)\b/i,
  /\byears? of\b/i,
  /\bdecades?\b/i,
  /\bsince\s+(19|20)\d{2}\b/i,
  /\b(top|best|highest|five|5)[- ]?(rated|stars?)\b/i,
  /#\s?1\b/i,
  /\bnumber one\b/i,
  /\baward/i,
  /\btrusted\b/i,
  /\bwhere others\b/i,
  /\bright the first time\b/i,
];

export function hasUnsupportedClaim(text: string | null | undefined): boolean {
  if (!text) return false;
  return UNSUPPORTED_CLAIM_PATTERNS.some((pattern) => pattern.test(text));
}

export interface FactualFacts {
  profession: string;
  company?: string | null;
  city?: string | null;
  services?: string[];
}

const clean = (value?: string | null) => (value ?? "").trim();

export function factualTagline(facts: FactualFacts): string {
  const profession = clean(facts.profession) || "Local pro";
  const city = clean(facts.city);
  return city ? `${profession} in ${city}` : `${profession} services`;
}

export function factualAbout(facts: FactualFacts): string {
  const profession = (clean(facts.profession) || "local").toLowerCase();
  const company = clean(facts.company);
  const city = clean(facts.city);
  const services = (facts.services ?? []).map(clean).filter(Boolean).slice(0, 3);
  const who = company ? `${company} offers` : "We offer";
  const where = city ? ` in ${city}` : "";
  const what = services.length > 0 ? `, including ${services.join(", ")}` : "";
  return `${who} ${profession} services${where}${what}. Get in touch to ask about your job.`;
}

/** Keeps the text when it states no unsupported promise; otherwise returns the fallback. */
export function keepFactual(text: string | null | undefined, fallback: string): string {
  const value = clean(text);
  if (!value || hasUnsupportedClaim(value)) return fallback;
  return value;
}

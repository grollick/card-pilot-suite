// Pure rules for customer estimate sharing. No runtime-specific imports so tests can load it.

import { discountFromStoredTotals } from "../_shared/estimateDiscount.ts";

export type EstimateStatus = "draft" | "sent" | "viewed" | "approved" | "declined" | "expired";

export const SITE_URL = "https://guzzl.pro";
export const shareUrl = (token: string) => `${SITE_URL}/estimate/${token}`;

export function formatMoney(n: unknown): string {
  const v = Number(n ?? 0);
  return `$${(Number.isFinite(v) ? v : 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const firstName = (name?: string | null) => (name || "").trim().split(/\s+/)[0] || "";

/** True when the expiry date (YYYY-MM-DD, valid through the end of that day) has passed. */
export function isExpired(expiryDate: string | null | undefined, now = new Date()): boolean {
  if (!expiryDate) return false;
  const end = new Date(`${expiryDate}T23:59:59`);
  return !isNaN(end.getTime()) && now.getTime() > end.getTime();
}

/** True when the customer link should show this estimate as expired: it ran out before any answer. */
export function isExpiredForCustomer(est: { status: EstimateStatus; expiry_date?: string | null }, now = new Date()): boolean {
  return est.status === "expired" || ((est.status === "sent" || est.status === "viewed") && isExpired(est.expiry_date, now));
}

/** Status after the pro sends: only a draft moves to sent; never move backwards. */
export function statusAfterSend(status: EstimateStatus): EstimateStatus {
  return status === "draft" ? "sent" : status;
}

/** Status after the customer opens the link: sent becomes viewed once. */
export function statusAfterView(status: EstimateStatus): EstimateStatus {
  return status === "sent" ? "viewed" : status;
}

/** Returns an error message when the customer cannot respond, otherwise null. */
export function respondError(
  est: { status: EstimateStatus; expiry_date?: string | null },
  decision: "approved" | "declined",
  name: string | null | undefined,
  now = new Date(),
): string | null {
  if (est.status === "approved" || est.status === "declined") return "This estimate already has a response.";
  if (est.status === "draft") return "This estimate link isn't valid.";
  if (est.status === "expired" || isExpired(est.expiry_date, now)) return "This estimate has expired.";
  if (decision === "approved" && !(name || "").trim()) return "Please type your full name to approve.";
  return null;
}

const num = (v: unknown) => Number(v ?? 0) || 0;

/** Builds the only data a customer may see. Whitelist only — never spread estimate rows. */
export function buildCustomerPayload(
  est: Record<string, any>,
  sections: Array<Record<string, any>>,
  items: Array<Record<string, any>>,
  business: { company?: string | null; name?: string | null; handle?: string | null; phone?: string | null; avatar_url?: string | null; logo_url?: string | null; logo_plate?: string | null },
  customerName: string | null | undefined,
) {
  const subtotal = num(est.subtotal);
  const tax = num(est.tax_total);
  const grand = num(est.grand_total);
  const discount = discountFromStoredTotals(subtotal, tax, grand);
  const deposit = num(est.deposit_amount) > 0 ? num(est.deposit_amount)
    : num(est.deposit_percent) > 0 ? Math.round(grand * num(est.deposit_percent)) / 100 : 0;
  const mapItem = (li: Record<string, any>) => ({
    title: String(li.title ?? ""),
    description: li.description ?? null,
    quantity: num(li.quantity),
    unit: li.unit ?? null,
    amount: lineAmountBeforeTax(li.line_total, li.tax_percent),
    is_optional: !!li.is_optional,
  });
  const sorted = [...items].sort((a, b) => num(a.sort_order) - num(b.sort_order));
  const outSections = [...sections].sort((a, b) => num(a.sort_order) - num(b.sort_order)).map((s) => ({
    title: String(s.name ?? ""),
    items: sorted.filter((li) => li.section_id === s.id).map(mapItem),
  }));
  const loose = sorted.filter((li) => !li.section_id || !sections.some((s) => s.id === li.section_id));
  if (loose.length) outSections.push({ title: "", items: loose.map(mapItem) });

  const businessOut = {
    name: business.company || business.name || "",
    handle: business.handle ?? null,
    phone: business.phone ?? null,
    avatar_url: business.avatar_url ?? null,
    // The pro's brand logo (the copy that reads on a white page); the page falls back to their photo.
    logo_url: business.logo_url ?? null,
    // The backing the logo reads on: white, or dark for a pale logo with no dark copy.
    logo_plate: business.logo_url ? business.logo_plate ?? null : null,
  };
  // An expired estimate keeps its number, dates and who to call. Prices, lines, address and notes are left out.
  if (isExpiredForCustomer(est as any)) {
    return {
      estimate_number: String(est.estimate_number ?? ""),
      status: "expired" as EstimateStatus,
      issue_date: est.issue_date ?? null,
      expiry_date: est.expiry_date ?? null,
      responded_at: null,
      approved_by_customer: false,
      job_address: null, job_type: null, scope_of_work: null, notes: null, terms_conditions: null,
      subtotal: 0, discount: 0, tax_total: 0, grand_total: 0, deposit: null,
      sections: [] as Array<{ title: string; items: ReturnType<typeof mapItem>[] }>,
      customer_first_name: firstName(customerName),
      business: businessOut,
    };
  }
  const status: EstimateStatus = est.status;
  return {
    estimate_number: String(est.estimate_number ?? ""),
    status,
    issue_date: est.issue_date ?? null,
    expiry_date: est.expiry_date ?? null,
    responded_at: est.approved_at ?? est.declined_at ?? null,
    // Only the customer's own link saves a typed name, so this tells a customer approval from one the business recorded.
    approved_by_customer: est.status === "approved" && !!String(est.response_name ?? "").trim(),
    job_address: est.job_address ?? null,
    job_type: est.job_type ?? null,
    scope_of_work: est.scope_of_work ?? null,
    notes: est.notes ?? null,
    terms_conditions: est.terms_conditions ?? null,
    subtotal, discount, tax_total: tax, grand_total: grand,
    deposit: deposit > 0 ? deposit : null,
    sections: outSections,
    customer_first_name: firstName(customerName),
    business: businessOut,
  };
}

/** Pre-tax amount for a line: line_total includes the line's tax percent. */
export function lineAmountBeforeTax(lineTotal: unknown, taxPercent: unknown): number {
  const t = num(lineTotal);
  const pct = num(taxPercent);
  return Math.round((pct > 0 ? t / (1 + pct / 100) : t) * 100) / 100;
}

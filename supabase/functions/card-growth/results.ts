// "Your card's results": the numbers and the money traced back to the card.
// Mirrored byte-for-byte in supabase/functions/card-growth/results.ts (parity test): the server
// works the numbers out from the pro's saved records and the page only shows them.
//
// Only real numbers. Money counts when the paid invoice can be followed back to a contact or a
// booking that came through guzzl.pro. A paid invoice with no contact, estimate, job or booking on
// it cannot be followed either way, so when one exists the totals are shown as "at least".

export const CARD_SOURCES = ["card_form", "ai_assistant", "photo_quote", "booking", "marketplace"] as const;
export const RESULT_SOURCES = ["card_form", "ai_assistant", "photo_quote", "booking", "referral", "reminder", "marketplace"] as const;
export type ResultSource = (typeof RESULT_SOURCES)[number];
export const RESULT_SOURCE_LABEL: Record<ResultSource, string> = {
  card_form: "Card form", ai_assistant: "AI assistant", photo_quote: "Photo quote", booking: "Booking page",
  referral: "Customer referral", reminder: "Reminder", marketplace: "Marketplace",
};
export const TAP_KINDS = ["call", "text", "email", "book", "save"] as const;
export type TapKind = (typeof TAP_KINDS)[number];
export const TAP_LABEL: Record<TapKind, string> = { call: "Call", text: "Text", email: "Email", book: "Book", save: "Save contact" };

export interface Pair { month: number; all: number }
export interface ResultsRows {
  leads: { id: string; source: string | null; created_at: string; from_customer: boolean | null }[];
  /** Contacts who came through a customer's share link. */
  referredLeadIds: string[];
  bookings: { id: string; lead_id: string | null; created_at: string; from_customer: boolean | null; reminder_followup_id: string | null; deposit_invoice_id: string | null }[];
  estimates: { id: string; lead_id: string | null; booking_id: string | null; sent_at: string | null; approved_at: string | null }[];
  jobs: { id: string; lead_id: string | null }[];
  invoices: { id: string; lead_id: string | null; estimate_id: string | null; job_id: string | null; amount_paid: number | string | null; paid_at: string | null; updated_at: string | null }[];
  payments: { invoice_id: string; amount: number | string | null; paid_at: string | null }[];
  views: Pair;
  taps: Record<TapKind, Pair>;
  remindersSent: Pair;
}

export interface CardResults {
  locked: false;
  /** Money from paid invoices that started on the card. */
  money: Pair;
  /** True when a paid invoice exists that cannot be followed back to any contact or booking. */
  atLeast: boolean;
  weeks: { label: string; amount: number }[];
  views: Pair;
  taps: Record<TapKind, Pair>;
  tapsTotal: Pair;
  leads: Pair;
  leadsBySource: Record<ResultSource, Pair>;
  bookings: Pair;
  estimatesSent: Pair;
  estimatesAccepted: Pair;
  invoicesPaid: Pair;
  remindersSent: Pair;
  bookingsFromReminders: Pair;
  /** No customer has come through the card yet. */
  empty: boolean;
}
/** What the Free plan gets: the top two numbers and nothing else. */
export interface CardResultsTeaser { locked: true; money: Pair; atLeast: boolean; views: Pair; empty: boolean }

const cents = (v: unknown) => { const n = Math.round(Number(v) * 100); return Number.isFinite(n) ? n : 0; };
const pair = (): Pair => ({ month: 0, all: 0 });
const ms = (v: string | null | undefined) => { const t = v ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : null; };

/** A contact who came through the card: marked so by the server, or saved from a card source before that mark existed. */
export function cameFromCard(lead: { source: string | null; from_customer: boolean | null } | undefined | null): boolean {
  if (!lead) return false;
  if (lead.from_customer === true) return true;
  return lead.from_customer == null && (CARD_SOURCES as readonly string[]).includes(lead.source || "");
}

/** The start of the current month in the pro's time zone, as UTC milliseconds. offsetMin is minutes ahead of UTC. */
export function monthStart(now: number, offsetMin: number): number {
  const local = new Date(now + offsetMin * 60_000);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - offsetMin * 60_000;
}
export const WEEK_LABELS = ["1-7", "8-14", "15-21", "22-28", "29+"] as const;
/** Which bar a payment falls in: days 1-7, 8-14, 15-21, 22-28, 29 and later. */
export function weekOfMonth(at: number, offsetMin: number): number {
  return Math.min(4, Math.floor((new Date(at + offsetMin * 60_000).getUTCDate() - 1) / 7));
}

export type InvoiceTrace = "card" | "not_card" | "unknown";
/** Follows one invoice back: its contact, else its estimate's contact, else its job's contact, and any booking it belongs to. */
export function traceInvoice(invoice: ResultsRows["invoices"][number], rows: Pick<ResultsRows, "leads" | "bookings" | "estimates" | "jobs">, index?: ReturnType<typeof indexRows>): InvoiceTrace {
  const ix = index ?? indexRows(rows);
  const estimate = invoice.estimate_id ? ix.estimates.get(invoice.estimate_id) : undefined;
  const job = invoice.job_id ? ix.jobs.get(invoice.job_id) : undefined;
  const booking = ix.depositBooking.get(invoice.id) ?? (estimate?.booking_id ? ix.bookings.get(estimate.booking_id) : undefined);
  if (booking?.from_customer === true) return "card";
  const leadId = invoice.lead_id ?? estimate?.lead_id ?? job?.lead_id ?? booking?.lead_id ?? null;
  if (!leadId) return booking ? "not_card" : "unknown";
  return cameFromCard(ix.leads.get(leadId)) ? "card" : "not_card";
}

export function indexRows(rows: Pick<ResultsRows, "leads" | "bookings" | "estimates" | "jobs">) {
  return {
    leads: new Map(rows.leads.map((l) => [l.id, l])),
    bookings: new Map(rows.bookings.map((b) => [b.id, b])),
    estimates: new Map(rows.estimates.map((e) => [e.id, e])),
    jobs: new Map(rows.jobs.map((j) => [j.id, j])),
    depositBooking: new Map(rows.bookings.filter((b) => b.deposit_invoice_id).map((b) => [b.deposit_invoice_id as string, b])),
  };
}

/** Works out every number on the page. Amounts are dollars, added up in cents. */
export function cardResults(rows: ResultsRows, now: number, offsetMin = 0): CardResults {
  const start = monthStart(now, offsetMin);
  const inMonth = (at: number | null) => at != null && at >= start && at <= now;
  const ix = indexRows(rows);
  const referred = new Set(rows.referredLeadIds);

  const leads = pair();
  const leadsBySource = Object.fromEntries(RESULT_SOURCES.map((s) => [s, pair()])) as Record<ResultSource, Pair>;
  for (const lead of rows.leads) {
    if (!cameFromCard(lead)) continue;
    const month = inMonth(ms(lead.created_at));
    leads.all++; if (month) leads.month++;
    const key: ResultSource = referred.has(lead.id) ? "referral" : ((CARD_SOURCES as readonly string[]).includes(lead.source || "") ? (lead.source as ResultSource) : "card_form");
    leadsBySource[key].all++; if (month) leadsBySource[key].month++;
  }

  const bookings = pair(), bookingsFromReminders = pair();
  for (const b of rows.bookings) {
    if (b.from_customer !== true) continue;
    const month = inMonth(ms(b.created_at));
    bookings.all++; if (month) bookings.month++;
    if (b.reminder_followup_id) { bookingsFromReminders.all++; if (month) bookingsFromReminders.month++; }
  }
  leadsBySource.reminder = { ...bookingsFromReminders };

  const estimatesSent = pair(), estimatesAccepted = pair();
  for (const e of rows.estimates) {
    const booking = e.booking_id ? ix.bookings.get(e.booking_id) : undefined;
    if (!(booking?.from_customer === true || cameFromCard(e.lead_id ? ix.leads.get(e.lead_id) : null))) continue;
    const sent = ms(e.sent_at), ok = ms(e.approved_at);
    if (sent != null) { estimatesSent.all++; if (inMonth(sent)) estimatesSent.month++; }
    if (ok != null) { estimatesAccepted.all++; if (inMonth(ok)) estimatesAccepted.month++; }
  }

  const byInvoice = new Map<string, { at: number | null; cents: number }[]>();
  for (const p of rows.payments) {
    const list = byInvoice.get(p.invoice_id) ?? [];
    list.push({ at: ms(p.paid_at), cents: cents(p.amount) });
    byInvoice.set(p.invoice_id, list);
  }
  let monthCents = 0, allCents = 0, atLeast = false;
  const weekCents = [0, 0, 0, 0, 0];
  const invoicesPaid = pair();
  for (const inv of rows.invoices) {
    const events = [...(byInvoice.get(inv.id) ?? [])];
    const recorded = events.reduce((s, e) => s + e.cents, 0);
    // Money marked as paid on the invoice with no payment line behind it still counts, dated when it was marked.
    const extra = cents(inv.amount_paid) - recorded;
    if (extra > 0) events.push({ at: ms(inv.paid_at) ?? ms(inv.updated_at), cents: extra });
    const total = events.reduce((s, e) => s + e.cents, 0);
    if (total <= 0) continue;
    const trace = traceInvoice(inv, rows, ix);
    if (trace === "unknown") { atLeast = true; continue; }
    if (trace !== "card") continue;
    allCents += total;
    invoicesPaid.all++;
    let paidThisMonth = false;
    for (const e of events) {
      if (!inMonth(e.at)) continue;
      monthCents += e.cents;
      weekCents[weekOfMonth(e.at as number, offsetMin)] += e.cents;
      paidThisMonth = true;
    }
    if (paidThisMonth) invoicesPaid.month++;
  }

  const tapsTotal = pair();
  for (const k of TAP_KINDS) { tapsTotal.month += rows.taps[k]?.month ?? 0; tapsTotal.all += rows.taps[k]?.all ?? 0; }
  return {
    locked: false,
    money: { month: monthCents / 100, all: allCents / 100 },
    atLeast,
    weeks: WEEK_LABELS.map((label, i) => ({ label, amount: weekCents[i] / 100 })),
    views: rows.views, taps: rows.taps, tapsTotal,
    leads, leadsBySource, bookings, estimatesSent, estimatesAccepted, invoicesPaid,
    remindersSent: rows.remindersSent, bookingsFromReminders,
    empty: leads.all === 0 && bookings.all === 0,
  };
}

/** The Free plan's copy: the headline and card views only. Nothing else leaves the server. */
export function teaserOf(results: CardResults): CardResultsTeaser {
  return { locked: true, money: results.money, atLeast: results.atLeast, views: results.views, empty: results.empty };
}

export const formatMoney = (amount: number) =>
  `$${amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;

// Booking deposits: the shared rules. Mirrored byte-for-byte in supabase/functions/_shared/deposits.ts
// (parity test), so the amount a customer is shown is the amount the server saves.
// The money goes straight to the pro through their own payment link. guzzl.pro never holds it.

export const DEPOSIT_LIMITS = {
  textChars: 240,
  policyChars: 600,
  /** Largest deposit a setting can ask for. */
  maxAmount: 10000,
  defaultReminderHours: 24,
  minReminderHours: 1,
  maxReminderHours: 168,
} as const;

/** The lowest plan that includes deposits. Free never has them. */
export const DEPOSIT_MIN_TIER = "pro" as const;
export const DEPOSIT_NEEDS_LINK = "Add your payment link first";

export type DepositMode = "fixed" | "percent";
export interface DepositSettings {
  enabled: boolean;
  mode: DepositMode;
  /** Dollars for "fixed", percent of the service price for "percent". */
  value: number;
  /** The pro's own line shown to customers. Empty means the standard line. */
  text: string;
  /** The pro's own cancellation and refund policy, shown before paying. */
  policy: string;
  reminderHours: number;
  /** Off unless the pro turns it on: cancel a booking whose deposit was not marked received in time. */
  autoCancel: boolean;
}
export interface DepositService { price?: number | string | null; deposit_mode?: string | null; deposit_value?: number | string | null }

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => { const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN; return Number.isFinite(n) ? n : 0; };
const cents = (n: number) => Math.round(n * 100) / 100;

/** The pro's saved deposit settings (profiles.deposit_settings). Nothing saved means off. */
export function depositSettingsOf(raw: unknown): DepositSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const mode: DepositMode = r.mode === "percent" ? "percent" : "fixed";
  const value = Math.max(0, num(r.value));
  const hours = Math.round(num(r.reminderHours)) || DEPOSIT_LIMITS.defaultReminderHours;
  return {
    enabled: r.enabled === true,
    mode,
    value: mode === "percent" ? Math.min(100, value) : Math.min(DEPOSIT_LIMITS.maxAmount, cents(value)),
    text: text(r.text, DEPOSIT_LIMITS.textChars),
    policy: text(r.policy, DEPOSIT_LIMITS.policyChars),
    reminderHours: Math.min(DEPOSIT_LIMITS.maxReminderHours, Math.max(DEPOSIT_LIMITS.minReminderHours, hours)),
    autoCancel: r.autoCancel === true,
  };
}

/**
 * The deposit for one booking, in dollars. 0 means no deposit is asked for.
 * A service's own choice wins over the pro's default. A percent needs a service price; without one
 * there is nothing to take a percent of, so no deposit is asked. A deposit is never more than the price.
 */
export function depositFor(settings: DepositSettings, service?: DepositService | null): number {
  if (!settings.enabled) return 0;
  const own = service?.deposit_mode;
  if (own === "none") return 0;
  const mode: DepositMode = own === "fixed" || own === "percent" ? own : settings.mode;
  const value = own === "fixed" || own === "percent" ? num(service?.deposit_value) : settings.value;
  const price = Math.max(0, num(service?.price));
  if (value <= 0) return 0;
  let amount: number;
  if (mode === "percent") {
    if (price <= 0) return 0;
    amount = (price * Math.min(100, value)) / 100;
  } else {
    amount = value;
  }
  if (price > 0) amount = Math.min(amount, price);
  amount = cents(Math.min(amount, DEPOSIT_LIMITS.maxAmount));
  return amount > 0 ? amount : 0;
}

/** "$50" or "$37.50". */
export function formatDeposit(amount: number): string {
  const n = cents(num(amount));
  return `$${Number.isInteger(n) ? n.toFixed(0) : n.toFixed(2)}`;
}

/** The line a customer reads. The pro's own wording wins; the amount is always stated. */
export function depositLine(amount: number, settings?: Pick<DepositSettings, "text"> | null): string {
  const own = text(settings?.text, DEPOSIT_LIMITS.textChars);
  const standard = `A ${formatDeposit(amount)} deposit holds this time.`;
  if (!own) return standard;
  return own.includes(formatDeposit(amount)) ? own : `${own} Deposit: ${formatDeposit(amount)}.`;
}

export type DepositState = "none" | "pending" | "received";
/** Where a booking's deposit stands. */
export function depositState(booking: { deposit_amount?: number | string | null; deposit_status?: string | null } | null | undefined): DepositState {
  if (!booking || num(booking.deposit_amount) <= 0) return "none";
  return booking.deposit_status === "received" ? "received" : booking.deposit_status === "pending" ? "pending" : "none";
}

/**
 * What the hourly check does with a booking whose deposit is still pending.
 * A reminder goes to the pro once. The booking is cancelled only when the pro switched that on.
 */
export function depositFollowUp(
  booking: { status?: string | null; deposit_amount?: number | string | null; deposit_status?: string | null; created_at: string; deposit_reminded_at?: string | null },
  settings: Pick<DepositSettings, "reminderHours" | "autoCancel">,
  nowMs: number,
): "none" | "remind" | "cancel" {
  if (depositState(booking) !== "pending") return "none";
  if (booking.status !== "requested" && booking.status !== "pending") return "none";
  const waited = (nowMs - new Date(booking.created_at).getTime()) / 3600000;
  if (!(waited >= settings.reminderHours)) return "none";
  if (settings.autoCancel) return "cancel";
  return booking.deposit_reminded_at ? "none" : "remind";
}

/** An invoice after a received deposit is applied to it: the deposit counts as already paid. */
export function applyDeposit(invoice: { grand_total?: number | string | null; amount_paid?: number | string | null }, deposit: number): { amount_paid: number; balance: number; paid: boolean } {
  const total = Math.max(0, num(invoice.grand_total));
  const paid = cents(Math.max(0, num(invoice.amount_paid)) + Math.max(0, num(deposit)));
  return { amount_paid: paid, balance: cents(Math.max(0, total - paid)), paid: total > 0 && paid >= total };
}

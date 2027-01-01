import { depositFor, depositLine, depositSettingsOf, DEPOSIT_MIN_TIER, type DepositSettings } from "../_shared/deposits.ts";
import { normalizePaypalMe, normalizeStripeLink } from "../_shared/paymentLinks.ts";
import { tierAtLeast } from "../_shared/planTiers.ts";

// Deposits at booking. The customer pays the pro directly through the pro's own PayPal.Me or Stripe
// Payment Link; guzzl.pro never holds the money and never says a payment arrived. Everything here is
// read on the server from the pro's own records, never from the booking request.

type Db = { from: (table: string) => any; rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: any }> };

export interface DepositOffer {
  settings: DepositSettings;
  paypal: string | null;
  stripe: string | null;
  /** True when the plan includes deposits, they are switched on and a payment link is saved. */
  on: boolean;
}

export async function loadDepositOffer(client: Db, userId: string): Promise<DepositOffer> {
  const [{ data: pro }, { data: plan }] = await Promise.all([
    client.from("profiles").select("deposit_settings,paypal_me_url,stripe_payment_link").eq("id", userId).maybeSingle(),
    client.rpc("get_effective_plan", { p_user_id: userId }),
  ]);
  const settings = depositSettingsOf(pro?.deposit_settings);
  const paypal = pro?.paypal_me_url ? normalizePaypalMe(pro.paypal_me_url) : null;
  const stripe = pro?.stripe_payment_link ? normalizeStripeLink(pro.stripe_payment_link) : null;
  const paidPlan = tierAtLeast(typeof plan?.plan === "string" ? plan.plan : null, DEPOSIT_MIN_TIER);
  return { settings, paypal, stripe, on: paidPlan && settings.enabled && !!(paypal || stripe) };
}

/** What the customer is shown for one amount. PayPal.Me takes the amount in the link; a Stripe link is fixed by the pro. */
export function depositForCustomer(offer: DepositOffer, amount: number) {
  return {
    amount,
    line: depositLine(amount, offer.settings),
    policy: offer.settings.policy,
    paypal_url: offer.paypal ? `${offer.paypal}/${amount.toFixed(2)}` : null,
    stripe_url: offer.stripe,
  };
}

/** The booking page's deposit amounts: one per service, plus one for a booking with no service picked. */
export async function depositInfo(client: Db, userId: string) {
  const offer = await loadDepositOffer(client, userId);
  if (!offer.on) return { on: false as const };
  const { data: services } = await client.from("booking_services").select("id,price,deposit_mode,deposit_value").eq("user_id", userId).eq("active", true).limit(200);
  const amounts: Record<string, number> = {};
  for (const s of services ?? []) { const a = depositFor(offer.settings, s); if (a > 0) amounts[s.id] = a; }
  return {
    on: true as const, amounts, noService: depositFor(offer.settings, null), text: offer.settings.text, policy: offer.settings.policy,
    paypal: !!offer.paypal, stripe: !!offer.stripe,
  };
}

/** The deposit for a new booking, worked out from the saved service. 0 means none. */
export async function depositForBooking(client: Db, userId: string, serviceId: string | null): Promise<{ offer: DepositOffer; amount: number }> {
  const offer = await loadDepositOffer(client, userId);
  if (!offer.on) return { offer, amount: 0 };
  const { data: service } = serviceId
    ? await client.from("booking_services").select("price,deposit_mode,deposit_value").eq("id", serviceId).eq("user_id", userId).maybeSingle()
    : { data: null };
  return { offer, amount: depositFor(offer.settings, service) };
}

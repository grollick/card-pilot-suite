export interface WaitlistInput { email: string; trade: string; area: string }

const tidy = (v: string) => v.trim().replace(/\s+/g, " ");

/** Cleans a waitlist sign-up and says what is missing. Mirrors the checks the database makes. */
export function checkWaitlistInput(raw: WaitlistInput): { ok: true; value: WaitlistInput } | { ok: false; error: string } {
  const email = raw.email.trim().toLowerCase();
  const trade = tidy(raw.trade);
  const area = tidy(raw.area);
  if (email.length > 255 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Enter a valid email address" };
  if (trade.length < 2 || trade.length > 80) return { ok: false, error: "Tell us the trade you need" };
  if (area.length < 2 || area.length > 80) return { ok: false, error: "Tell us your city, ZIP or postal code" };
  return { ok: true, value: { email, trade, area } };
}

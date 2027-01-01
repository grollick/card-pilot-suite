import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  PHOTO_QUOTE_LIMITS, fitWithin, hasExif, imageKind, photoQuoteDescription, photoQuoteSettingsOf, stripImageMetadata, withPhotoQuoteSettings, withoutPrices,
} from "@/lib/photoQuote";
import {
  applyDeposit, depositFollowUp, depositFor, depositLine, depositSettingsOf, depositState, formatDeposit, type DepositSettings,
} from "@/lib/deposits";

const read = (p: string) => readFileSync(p, "utf8");
const migration = read("drizzle/migrations/0068_photo_quote_and_booking_deposits.sql");

// A tiny JPEG: start, a JFIF block, an Exif block (where a phone writes the location), a comment, then the picture data.
const seg = (marker: number, body: number[]) => [0xff, marker, ((body.length + 2) >> 8) & 0xff, (body.length + 2) & 0xff, ...body];
const exifBody = [0x45, 0x78, 0x69, 0x66, 0, 0, ...Array.from("GPS 48.38,-89.24").map((c) => c.charCodeAt(0))];
const jpeg = (withExif: boolean) => new Uint8Array([
  0xff, 0xd8, ...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]), ...(withExif ? seg(0xe1, exifBody) : []), ...(withExif ? seg(0xfe, [1, 2, 3]) : []),
  0xff, 0xda, 0, 2, 9, 9, 9, 0xff, 0xd9,
]);
const chunk = (name: string, body: number[]) => [...Array.from(name).map((c) => c.charCodeAt(0)), body.length, 0, 0, 0, ...body, ...(body.length % 2 ? [0] : [])];
const webp = (withExif: boolean) => {
  const body = [...chunk("VP8X", [withExif ? 0x08 : 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...chunk("VP8 ", [1, 2, 3, 4]), ...(withExif ? chunk("EXIF", exifBody) : [])];
  const size = body.length + 4;
  return new Uint8Array([0x52, 0x49, 0x46, 0x46, size & 0xff, (size >> 8) & 0xff, 0, 0, 0x57, 0x45, 0x42, 0x50, ...body]);
};
const textOf = (b: Uint8Array) => Array.from(b).map((c) => String.fromCharCode(c)).join("");

describe("photo quote: the shared rules", () => {
  it("keeps the browser and the server on the same rules", () => {
    expect(read("supabase/functions/photo-quote/shared.ts")).toBe(read("src/lib/photoQuote.ts"));
  });
  it("is off until the pro switches it on, and trims the wording", () => {
    expect(photoQuoteSettingsOf(null).enabled).toBe(false);
    expect(photoQuoteSettingsOf({ photo_quote: { enabled: "yes" } }).enabled).toBe(false);
    expect(withPhotoQuoteSettings({}, { enabled: true, heading: "x".repeat(200) }).heading).toHaveLength(PHOTO_QUOTE_LIMITS.headingChars);
  });
  it("allows 1 to 5 photos, 10 MB together, 1600px on the longest side", () => {
    expect(PHOTO_QUOTE_LIMITS.maxPhotos).toBe(5);
    expect(PHOTO_QUOTE_LIMITS.maxTotalBytes).toBe(10 * 1024 * 1024);
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it("tells the pro what was sent", () => {
    expect(photoQuoteDescription({ service: "Drain clear", description: "Kitchen sink backs up", count: 3 })).toBe("Service: Drain clear\nDetails: Kitchen sink backs up\n3 photos attached");
    expect(photoQuoteDescription({ count: 1 })).toBe("1 photo attached");
  });
});

describe("photo quote: what the server does with a file that arrived", () => {
  it("accepts only a real JPEG or WebP, whatever the file is called", () => {
    expect(imageKind(jpeg(false))).toBe("jpeg");
    expect(imageKind(webp(false))).toBe("webp");
    expect(imageKind(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(imageKind(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toBeNull();
    expect(stripImageMetadata(new TextEncoder().encode("GIF89a not a photo"))).toBeNull();
  });
  it("removes the location block from a JPEG and keeps the picture", () => {
    expect(hasExif(jpeg(true))).toBe(true);
    const clean = stripImageMetadata(jpeg(true))!;
    expect(clean.removed).toBe(2);
    expect(textOf(clean.bytes)).not.toContain("GPS");
    expect(Array.from(clean.bytes)).toEqual(Array.from(jpeg(false)));
    expect(hasExif(clean.bytes)).toBe(false);
  });
  it("removes the location block from a WebP, clears its flag and fixes the size", () => {
    const clean = stripImageMetadata(webp(true))!;
    expect(clean.kind).toBe("webp");
    expect(textOf(clean.bytes)).not.toContain("GPS");
    expect(Array.from(clean.bytes)).toEqual(Array.from(webp(false)));
  });
  it("leaves a photo with nothing hidden in it untouched", () => {
    const clean = stripImageMetadata(jpeg(false))!;
    expect(clean.removed).toBe(0);
    expect(clean.bytes).toBe(clean.bytes);
    expect(Array.from(clean.bytes)).toEqual(Array.from(jpeg(false)));
  });
  it("never lets a price into the AI's draft summary", () => {
    const draft = "The faucet is leaking at the base. This should cost about $150 to fix. Check the shut-off valve on site. Budget 200 dollars for parts.";
    expect(withoutPrices(draft)).toBe("The faucet is leaking at the base. Check the shut-off valve on site.");
  });
});

describe("photo quote: who can do what (server and database)", () => {
  const fn = read("supabase/functions/photo-quote/index.ts");
  it("refuses Free on the server, for the customer's form and for the AI helper", () => {
    expect(fn).toContain("tierAtLeast(KEY_FOR_TIER[await effectiveTier(owner.id)], PHOTO_QUOTE_MIN_TIER)");
    expect(fn).toContain("if (!loaded.on) return json({ error: PLAN_MESSAGE, code: 'PLAN_REQUIRED' }, 403);");
    expect(fn.match(/code: 'PLAN_REQUIRED'/g)?.length).toBe(2);
    expect(fn).toContain("checkAiAccess(user.id, { minTier: PHOTO_QUOTE_MIN_TIER })");
  });
  it("loads the card and its owner on the server and checks every file that arrived", () => {
    expect(fn).toContain("if (!card || card.status !== 'published') return null;");
    expect(fn).toContain("const clean = stripImageMetadata(bytes);");
    expect(fn).toContain("total > PHOTO_QUOTE_LIMITS.maxTotalBytes");
    expect(fn).toContain("if (isRobot(input)) return json({ ok: true });");
    expect(fn).toContain("overVisitorLimit(client, req, loaded.card.id)");
    // The AI helper reads only the signed-in pro's own folder.
    expect(fn).toContain("if (!path.startsWith(`${user.id}/`)) continue;");
    expect(fn).toContain("quote.user_id !== user.id");
  });
  it("keeps photos private: only the pro they were sent to can read or delete them, and no browser can upload", () => {
    expect(migration).toContain(`CREATE POLICY "Quote photos: the pro reads their own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'quote-photos' AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text);`);
    expect(migration).toContain(`CREATE POLICY "Quote photos: the pro deletes their own" ON storage.objects FOR DELETE TO authenticated`);
    expect(migration).not.toMatch(/quote-photos[\s\S]{0,200}FOR (INSERT|UPDATE|ALL)/);
    expect(migration).not.toMatch(/Quote photos[^\n]*TO (anon|public)/);
  });
  it("lets only the server file a photo quote, and alerts the pro", () => {
    expect(migration).toContain("NEW.kind := 'form';");
    expect(migration).toContain("NEW.photo_urls := OLD.photo_urls;");
    expect(migration).toContain("'New photo quote from '");
    expect(migration).toContain("IN ('card_form', 'booking', 'marketplace', 'ai_assistant', 'photo_quote')");
  });
  it("shows the block on every layout, and a locked panel on Free", () => {
    const card = read("src/modules/public/pages/PublicCard.tsx");
    expect(card).toContain("photoQuote={photoQuoteFor(theme, false)}");
    expect(card).toContain("photoQuote={photoQuoteFor(embedTheme, true)}");
    expect(card).toContain('data-card-section="photo_quote">{photoQuoteFor(theme, false)}</div>}\n\n          <CardSlot id="contact">');
    expect(read("src/modules/card/components/PhotoQuote.tsx")).toContain('capture="environment"');
    expect(read("src/modules/card/components/PhotoQuotePanel.tsx")).toContain('data-testid="photo-quote-locked"');
  });
});

describe("deposits: the amount", () => {
  const on = (patch: Partial<DepositSettings> = {}): DepositSettings => ({ ...depositSettingsOf({ enabled: true, mode: "fixed", value: 50 }), ...patch });
  it("keeps the browser and the server on the same rules", () => {
    expect(read("supabase/functions/_shared/deposits.ts")).toBe(read("src/lib/deposits.ts"));
  });
  it("asks for nothing when deposits are off", () => {
    expect(depositFor(depositSettingsOf({ enabled: false, mode: "fixed", value: 50 }), { price: 200 })).toBe(0);
    expect(depositFor(depositSettingsOf(null), { price: 200 })).toBe(0);
  });
  it("takes a fixed amount, never more than the service price", () => {
    expect(depositFor(on(), { price: 200 })).toBe(50);
    expect(depositFor(on(), { price: 30 })).toBe(30);
    expect(depositFor(on(), { price: null })).toBe(50);
    expect(depositFor(on(), null)).toBe(50);
  });
  it("takes a percent of the service price, to the cent", () => {
    const pct = on({ mode: "percent", value: 25 });
    expect(depositFor(pct, { price: 200 })).toBe(50);
    expect(depositFor(pct, { price: 149.99 })).toBe(37.5);
    expect(depositFor(pct, { price: 33.33 })).toBe(8.33);
    // Nothing to take a percent of: no deposit is asked.
    expect(depositFor(pct, { price: null })).toBe(0);
    expect(depositFor(pct, null)).toBe(0);
    expect(depositFor(on({ mode: "percent", value: 250 }), { price: 80 })).toBe(80);
  });
  it("lets a service have its own deposit, or none", () => {
    expect(depositFor(on(), { price: 200, deposit_mode: "none" })).toBe(0);
    expect(depositFor(on(), { price: 200, deposit_mode: "fixed", deposit_value: 75 })).toBe(75);
    expect(depositFor(on(), { price: 200, deposit_mode: "percent", deposit_value: 10 })).toBe(20);
    expect(depositFor(on({ mode: "percent", value: 25 }), { price: 200, deposit_mode: "fixed", deposit_value: "40" })).toBe(40);
    expect(depositFor(on(), { price: 200, deposit_mode: "fixed", deposit_value: 0 })).toBe(0);
  });
  it("cleans what is saved", () => {
    expect(depositSettingsOf({ enabled: true, mode: "percent", value: 400 }).value).toBe(100);
    expect(depositSettingsOf({ enabled: true, value: -5 }).value).toBe(0);
    expect(depositSettingsOf({}).reminderHours).toBe(24);
    expect(depositSettingsOf({ reminderHours: 9999 }).reminderHours).toBe(168);
    expect(depositSettingsOf({}).autoCancel).toBe(false);
  });
  it("always states the amount to the customer", () => {
    expect(formatDeposit(50)).toBe("$50");
    expect(formatDeposit(37.5)).toBe("$37.50");
    expect(depositLine(50)).toBe("A $50 deposit holds this time.");
    expect(depositLine(50, { text: "Deposits go toward your final bill." })).toBe("Deposits go toward your final bill. Deposit: $50.");
    expect(depositLine(50, { text: "A $50 deposit books your spot." })).toBe("A $50 deposit books your spot.");
  });
});

describe("deposits: pending and received", () => {
  const hour = 3600000;
  const now = Date.parse("2027-01-10T12:00:00Z");
  const booking = (patch: Record<string, unknown> = {}) => ({
    status: "requested", deposit_amount: 50, deposit_status: "pending", created_at: new Date(now - 30 * hour).toISOString(), deposit_reminded_at: null, ...patch,
  });
  it("reads a booking's deposit state", () => {
    expect(depositState(booking())).toBe("pending");
    expect(depositState(booking({ deposit_status: "received" }))).toBe("received");
    expect(depositState(booking({ deposit_amount: null, deposit_status: null }))).toBe("none");
    expect(depositState(null)).toBe("none");
  });
  it("reminds the pro once after the set time and never cancels on its own", () => {
    const s = { reminderHours: 24, autoCancel: false };
    expect(depositFollowUp(booking(), s, now)).toBe("remind");
    expect(depositFollowUp(booking({ deposit_reminded_at: new Date(now - hour).toISOString() }), s, now)).toBe("none");
    expect(depositFollowUp(booking({ created_at: new Date(now - 2 * hour).toISOString() }), s, now)).toBe("none");
    expect(depositFollowUp(booking({ deposit_status: "received" }), s, now)).toBe("none");
    expect(depositFollowUp(booking({ status: "cancelled" }), s, now)).toBe("none");
    expect(depositFollowUp(booking({ status: "confirmed" }), s, now)).toBe("none");
  });
  it("cancels only for a pro who switched that on", () => {
    expect(depositFollowUp(booking(), { reminderHours: 24, autoCancel: true }, now)).toBe("cancel");
    expect(depositFollowUp(booking({ created_at: new Date(now - 2 * hour).toISOString() }), { reminderHours: 24, autoCancel: true }, now)).toBe("none");
  });
  it("shows a deposit applied to an invoice as already paid", () => {
    expect(applyDeposit({ grand_total: 400, amount_paid: 0 }, 50)).toEqual({ amount_paid: 50, balance: 350, paid: false });
    expect(applyDeposit({ grand_total: 50, amount_paid: 0 }, 50)).toEqual({ amount_paid: 50, balance: 0, paid: true });
    expect(applyDeposit({ grand_total: 400, amount_paid: 100 }, 37.5)).toEqual({ amount_paid: 137.5, balance: 262.5, paid: false });
  });
  it("works out the deposit and the pay links on the server, and only the pro marks it received", () => {
    const fn = read("supabase/functions/create-booking/index.ts");
    const dep = read("supabase/functions/create-booking/deposit.ts");
    expect(fn).toContain("await depositForBooking(supabase, userId, service_id || null)");
    expect(fn).toContain('deposit_status: deposit.amount > 0 ? "pending" : null,');
    expect(fn).toContain('const markReceived = depositReceived === true && booking.deposit_status === "pending";');
    expect(fn).toContain("if (!booking || booking.user_id !== user.id)");
    expect(fn).toContain("if (!bearer || bearer !== serviceKey) return json({ error: \"Not allowed\" }, 401);");
    // Free is refused on the server, and a deposit needs the pro's own payment link.
    expect(dep).toContain("tierAtLeast(typeof plan?.plan === \"string\" ? plan.plan : null, DEPOSIT_MIN_TIER)");
    expect(dep).toContain("on: paidPlan && settings.enabled && !!(paypal || stripe)");
    expect(dep).toContain("paypal_url: offer.paypal ? `${offer.paypal}/${amount.toFixed(2)}` : null");
    // The booking page is told amounts only; the links arrive with the booking.
    expect(dep).toMatch(/depositInfo[\s\S]*paypal: !!offer\.paypal, stripe: !!offer\.stripe/);
  });
  it("records what each booking asked for, and never promises a refund", () => {
    expect(migration).toContain("CHECK (deposit_status IS NULL OR deposit_status IN ('pending', 'received'))");
    expect(migration).toContain("deposit_invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL");
    const page = read("src/modules/public/pages/PublicBooking.tsx");
    expect(page).toContain("You pay them directly, not guzzl.pro.");
    expect(page).not.toMatch(/guzzl\.pro (will|can) refund|money[- ]back/i);
    expect(read("src/modules/booking/components/DepositSettingsCard.tsx")).toContain("guzzl.pro does not handle refunds");
  });
});

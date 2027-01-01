import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";

export const DEFAULT_TIMEZONE = "America/Toronto";

/** Returns the zone if the runtime recognises it, otherwise null. */
export function validTimezone(tz: unknown): string | null {
  if (typeof tz !== "string" || !tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

export function formatBookingTimes(start: string | Date, end: string | Date, tz?: string | null) {
  const timeZone = validTimezone(tz) || DEFAULT_TIMEZONE;
  const s = new Date(start);
  const e = new Date(end);
  const date = s.toLocaleDateString("en-US", { timeZone, weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const shortDate = s.toLocaleDateString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric" });
  const t = (d: Date) => d.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
  const dayKey = (d: Date) => d.toLocaleDateString("en-US", { timeZone });
  if (dayKey(s) !== dayKey(e)) {
    // Multi-day job: show both days instead of a same-day time range.
    const long = (d: Date) => d.toLocaleDateString("en-US", { timeZone, weekday: "long", month: "long", day: "numeric" });
    const endShort = e.toLocaleDateString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric" });
    const year = e.toLocaleDateString("en-US", { timeZone, year: "numeric" });
    return {
      date: `${long(s)} – ${long(e)}, ${year}`,
      shortDate: `${shortDate} – ${endShort}`,
      time: `Starts ${long(s)} at ${t(s)}, through ${long(e)} at ${t(e)}`,
    };
  }
  return { date, shortDate, time: `${t(s)} – ${t(e)}` };
}

/** Sends a customer email. The response field keeps its original name for app compatibility. */
export async function queueCustomerEmail(
  client: SupabaseClient,
  bookingId: string,
  templateName: string,
  recipientEmail: string,
  idempotencyKey: string,
  templateData: Record<string, unknown>,
): Promise<boolean> {
  // The pro the booking is with, read from the booking itself, so their logo heads the email.
  const { data: owner } = await client.from("bookings").select("user_id").eq("id", bookingId).maybeSingle();
  const outcome = await sendManagedTemplateEmail(client, templateName, recipientEmail, idempotencyKey, templateData, { proUserId: (owner as { user_id?: string } | null)?.user_id ?? null });
  if (outcome.status === "failed") {
    console.error("Booking email failed", { bookingId, templateName, error: outcome.error });
    return false;
  }
  return true;
}

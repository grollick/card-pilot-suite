import { useMemo } from "react";
import { usePublicBookingData } from "@/hooks/useBookings";
import { daySlots, isLongJob } from "@/lib/longJobBooking";
import type { BookingPick } from "@/lib/cardSkins";

const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const pad = (n: number) => String(n).padStart(2, "0");

/** The next open days and their first open times, worked out from hours and bookings exactly as the booking page does. */
export function bookingPicks(
  data: { availability?: any[]; existingBookings?: any[]; services?: any[] } | null | undefined,
  days = 5, timesPerDay = 3, now: Date = new Date(),
): BookingPick[] | null {
  const rules = (data?.availability ?? []) as any[];
  if (!data || rules.length === 0) return null;
  const durations = ((data.services ?? []) as any[]).map((s) => s.duration_min).filter((d) => typeof d === "number" && !isLongJob(d, rules));
  const duration = durations.length ? Math.min(...durations) : 30;
  const out: BookingPick[] = [];
  for (let i = 0; i < 21 && out.length < days; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const times = daySlots(day, rules, (data.existingBookings ?? []) as any[], duration, now).slice(0, timesPerDay);
    if (times.length) out.push({ iso: `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`, dow: DOW[day.getDay()], day: day.getDate(), today: i === 0, times });
  }
  return out;
}

/**
 * The booking picker on a Premium card: real open days and times only. Null when the pro has set no hours.
 * `ownRules` is the editor's copy of the pro's hours, used while their booking page is not public yet.
 */
export function useBookingPicks(handle: string | undefined | null, enabled: boolean, ownRules?: any[] | null, days = 5): BookingPick[] | null {
  const { data: publicData } = usePublicBookingData(enabled && handle ? handle : undefined);
  return useMemo(() => {
    if (!enabled) return null;
    const data = publicData?.availability?.length ? publicData : ownRules?.length ? { availability: ownRules, existingBookings: [], services: [] } : null;
    return bookingPicks(data, days);
  }, [publicData, ownRules, enabled, days]);
}

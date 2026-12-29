import { useMemo } from "react";
import { usePublicBookingData } from "@/hooks/useBookings";
import { daySlots, isLongJob } from "@/lib/longJobBooking";

/**
 * The next few open times on a pro's booking page, worked out from the same hours and
 * busy times the booking page itself uses. Returns null when the pro has set no hours.
 */
export function useNextBookingSlots(
  handle: string | undefined | null,
  enabled: boolean,
  /** Editor only: the pro's own hours, used while their booking page is not public yet. */
  ownRules?: any[] | null,
  count = 3,
): string[] | null {
  const { data: publicData } = usePublicBookingData(enabled && handle ? handle : undefined);
  return useMemo(() => {
    const data = publicData?.availability?.length
      ? publicData
      : enabled && ownRules?.length ? { availability: ownRules, existingBookings: [], services: [] } : null;
    const rules = (data?.availability ?? []) as any[];
    if (!data || rules.length === 0) return null;
    const durations = ((data.services ?? []) as any[]).map((s) => s.duration_min).filter((d) => typeof d === "number" && !isLongJob(d, rules));
    const duration = durations.length ? Math.min(...durations) : 30;
    const now = new Date();
    const out: string[] = [];
    for (let i = 0; i < 21 && out.length < count; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
      for (const time of daySlots(day, rules, (data.existingBookings ?? []) as any[], duration, now)) {
        out.push(`${label}, ${time}`);
        if (out.length >= count) break;
      }
    }
    return out;
  }, [publicData, ownRules, enabled, count]);
}

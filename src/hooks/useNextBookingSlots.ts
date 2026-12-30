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
  /** One time per day (the first open one), for templates that show the next few days side by side. */
  perDay = false,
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
      const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : day.toLocaleDateString(undefined, perDay ? { weekday: "short" } : { weekday: "short", month: "short", day: "numeric" });
      for (const time of daySlots(day, rules, (data.existingBookings ?? []) as any[], duration, now)) {
        out.push(`${label}, ${time}`);
        if (out.length >= count || perDay) break;
      }
    }
    return out;
  }, [publicData, ownRules, enabled, count, perDay]);
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};

/** The pro's opening hours in one line ("Mon to Sat, 7 am to 6 pm"), or null when none are set. */
export function summariseHours(rules: Array<{ day_of_week: number; start_time: string; end_time: string }> | null | undefined): string | null {
  if (!rules?.length) return null;
  // Monday first, Sunday last, the way people say it.
  const order = (d: number) => (d + 6) % 7;
  const days = [...new Set(rules.map((r) => r.day_of_week))].sort((a, b) => order(a) - order(b));
  const run = days.every((d, i) => i === 0 || order(d) === order(days[i - 1]) + 1);
  const dayText = days.length === 7 ? "Every day"
    : days.length === 1 ? DAY_NAMES[days[0]]
    : run ? `${DAY_NAMES[days[0]]} to ${DAY_NAMES[days[days.length - 1]]}`
    : days.map((d) => DAY_NAMES[d]).join(", ");
  const same = rules.every((r) => r.start_time === rules[0].start_time && r.end_time === rules[0].end_time);
  return same ? `${dayText}, ${clock(rules[0].start_time)} to ${clock(rules[0].end_time)}` : dayText;
}

/** Opening hours for a template that shows them, from the same public booking data as the open times. */
export function useTemplateHours(handle: string | undefined | null, enabled: boolean, ownRules?: any[] | null): string | null {
  const { data: publicData } = usePublicBookingData(enabled && handle ? handle : undefined);
  return useMemo(() => {
    if (!enabled) return null;
    const rules = publicData?.availability?.length ? publicData.availability : ownRules;
    return summariseHours(rules as any);
  }, [publicData, ownRules, enabled]);
}

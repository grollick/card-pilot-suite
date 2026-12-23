import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_BOOKINGS, WEEK_DAYS } from "../data";
import { DemoPageHeader } from "../components/DemoParts";
import { useDemoAction } from "../useDemoAction";

export default function DemoBookings() {
  const demoAction = useDemoAction();
  return (
    <>
      <DemoPageHeader
        title="Bookings"
        subtitle={`${DEMO_BOOKINGS.length} bookings this week`}
        actions={<Button className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><Plus className="h-4 w-4" /> New booking</Button>}
      />

      <div className="grid gap-3 md:grid-cols-5">
        {WEEK_DAYS.map((day) => {
          const bookings = DEMO_BOOKINGS.filter((b) => b.day === day);
          const isToday = day === "Wed";
          return (
            <section key={day} aria-label={day} className={`rounded-2xl border p-3 md:min-h-[22rem] ${isToday ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
              <h2 className="flex items-center justify-between text-sm font-semibold text-foreground">
                {day}
                {isToday && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">Today</span>}
              </h2>
              {bookings.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">No bookings</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {bookings.map((booking) => (
                    <li key={booking.id} className="rounded-xl border-l-4 border-primary bg-card p-3 shadow-sm">
                      <p className="text-xs font-semibold tabular-nums text-primary">{booking.time}</p>
                      <p className="text-sm font-semibold text-foreground">{booking.title}</p>
                      <p className="text-xs text-muted-foreground">{booking.customer}</p>
                      <Button variant="outline" size="sm" className="mt-2 h-11 md:h-8 w-full text-xs" aria-label={`Reschedule ${booking.title}`} onClick={demoAction}>Reschedule</Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

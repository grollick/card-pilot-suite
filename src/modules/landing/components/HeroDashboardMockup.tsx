import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import {
  Calendar, CheckCircle2, ChevronRight, DollarSign, FileText, Home, Mail, UserPlus, Users, Briefcase,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ESTIMATE_EXAMPLE, type HeroMoment } from "@/modules/landing/components/HeroPhoneAnimation";

/* ── Example data. Every name and number here is illustrative, not a real customer. ── */
const COLUMNS = ["New", "Quoted", "Booked", "Won"] as const;
type Column = (typeof COLUMNS)[number];

interface Chip { name: string; tag?: string; fresh?: boolean }
interface Booking { time: string; title: string; fresh?: boolean }
interface Activity { kind: "lead" | "estimate" | "invoice" | "followup"; text: string; fresh?: boolean }

export interface DashboardView {
  business: string;
  stats: { leads: number; jobs: number; estimatesOut: number; paid: number };
  pipeline: Record<Column, Chip[]>;
  today: Booking[];
  activity: Activity[];
}

interface Example {
  base: DashboardView;
  /** The phone stage that lands in the dashboard, and what it changes. */
  resultStage: string;
  land: (view: DashboardView) => DashboardView;
}

const FOLLOW_UP: Activity = { kind: "followup", text: "Follow-up email sent automatically" };

const addLead = (name: string) => (v: DashboardView): DashboardView => ({
  ...v,
  stats: { ...v.stats, leads: v.stats.leads + 1 },
  pipeline: { ...v.pipeline, New: [{ name, tag: "From your card", fresh: true }, ...v.pipeline.New] },
  activity: [{ kind: "lead", text: "New lead from your card", fresh: true }, ...v.activity],
});

const addBooking = (booking: Booking) => (v: DashboardView): DashboardView => ({
  ...v,
  stats: { ...v.stats, jobs: v.stats.jobs + 1 },
  today: [...v.today, { ...booking, fresh: true }].sort((a, b) => minutes(a.time) - minutes(b.time)),
});

function minutes(time: string) {
  const [, h, m, half] = time.match(/^(\d+):(\d+) (AM|PM)$/) ?? [];
  return ((Number(h) % 12) + (half === "PM" ? 12 : 0)) * 60 + Number(m);
}

const EXAMPLES: Example[] = [
  {
    base: {
      business: "Reynolds Construction",
      stats: { leads: 4, jobs: 3, estimatesOut: 23000, paid: 18400 },
      pipeline: { New: [{ name: "Dana P." }], Quoted: [{ name: "Tom R.", tag: "$15,000" }], Booked: [{ name: "Priya S." }], Won: [{ name: "Luis M." }] },
      today: [{ time: "8:00 AM", title: "Deck build · Priya S." }, { time: "1:30 PM", title: "Kitchen walk-through" }],
      activity: [{ kind: "estimate", text: "Estimate approved · $8,000" }, { kind: "invoice", text: "Invoice paid · $5,000" }, FOLLOW_UP],
    },
    resultStage: "crm",
    land: addLead("Sarah W."),
  },
  {
    base: {
      business: "Fresh Cuts Studio",
      stats: { leads: 6, jobs: 14, estimatesOut: 180, paid: 2310 },
      pipeline: { New: [{ name: "Omar H." }], Quoted: [{ name: "Ben C.", tag: "$180" }], Booked: [{ name: "Leo F." }, { name: "Raj K." }], Won: [{ name: "Tim D." }] },
      today: [{ time: "9:00 AM", title: "Classic Haircut · Leo F." }, { time: "2:00 PM", title: "Beard Trim · Raj K." }],
      activity: [{ kind: "estimate", text: "Estimate approved · $180" }, { kind: "invoice", text: "Invoice paid · $45" }, FOLLOW_UP],
    },
    resultStage: "booked",
    land: addBooking({ time: "10:30 AM", title: "Skin Fade · new booking" }),
  },
  {
    base: {
      business: "Chen Realty Group",
      stats: { leads: 5, jobs: 4, estimatesOut: 4350, paid: 6200 },
      pipeline: { New: [{ name: "Maya J." }], Quoted: [{ name: "Kim L.", tag: ESTIMATE_EXAMPLE.amount }, { name: "Noah B." }], Booked: [{ name: "Ivy T." }], Won: [{ name: "Cole A." }] },
      today: [{ time: "10:00 AM", title: "Home valuation · Ivy T." }, { time: "3:00 PM", title: "Buyer consultation" }],
      activity: [{ kind: "invoice", text: "Invoice paid · $950" }, FOLLOW_UP, { kind: "lead", text: "New lead from your card" }],
    },
    resultStage: "estimate-approved",
    land: (v) => ({
      ...v,
      stats: { ...v.stats, estimatesOut: v.stats.estimatesOut - 1850 },
      pipeline: {
        ...v.pipeline,
        Quoted: v.pipeline.Quoted.filter((c) => c.name !== "Kim L."),
        Won: [{ name: "Kim L.", tag: "Approved", fresh: true }, ...v.pipeline.Won],
      },
      activity: [{ kind: "estimate", text: `Estimate approved · ${ESTIMATE_EXAMPLE.amount}`, fresh: true }, ...v.activity],
    }),
  },
  {
    base: {
      business: "FitLife Coaching",
      stats: { leads: 7, jobs: 11, estimatesOut: 600, paid: 3940 },
      pipeline: { New: [{ name: "Jo M." }], Quoted: [{ name: "Sam T.", tag: "$600" }], Booked: [{ name: "Erin K." }], Won: [{ name: "Nia R." }] },
      today: [{ time: "7:00 AM", title: "1-on-1 Training · Erin K." }, { time: "6:00 PM", title: "Group Fitness Class" }],
      activity: [{ kind: "estimate", text: "Estimate approved · $200" }, { kind: "invoice", text: "Invoice paid · $85" }, FOLLOW_UP],
    },
    resultStage: "crm",
    land: addLead("Alex T."),
  },
  {
    base: {
      business: "Glow Hair Studio",
      stats: { leads: 5, jobs: 12, estimatesOut: 240, paid: 2140 },
      pipeline: { New: [{ name: "Zoe W." }], Quoted: [{ name: "Ana G.", tag: "$240" }], Booked: [{ name: "Mia S." }], Won: [{ name: "Faye L." }] },
      today: [{ time: "11:00 AM", title: "Cut & Style · Mia S." }, { time: "2:30 PM", title: "Color & Highlights" }],
      activity: [{ kind: "estimate", text: "Estimate approved · $120" }, FOLLOW_UP, { kind: "lead", text: "New lead from your card" }],
    },
    resultStage: "paid",
    land: (v) => ({
      ...v,
      stats: { ...v.stats, paid: v.stats.paid + 65 },
      activity: [{ kind: "invoice", text: "Invoice paid · $65", fresh: true }, ...v.activity],
    }),
  },
  {
    base: {
      business: "Nguyen Landscaping",
      stats: { leads: 6, jobs: 5, estimatesOut: 5750, paid: 4300 },
      pipeline: { New: [{ name: "Gus V." }], Quoted: [{ name: "Hana O." }], Booked: [{ name: "Pete N." }], Won: [{ name: "Ruth E." }] },
      today: [{ time: "8:30 AM", title: "Lawn care · Pete N." }, { time: "1:00 PM", title: "Seasonal cleanup" }],
      activity: [{ kind: "estimate", text: "Estimate approved · $2,500" }, { kind: "invoice", text: "Invoice paid · $250" }, FOLLOW_UP],
    },
    resultStage: "job-accepted",
    land: (v) => ({
      ...v,
      pipeline: { ...v.pipeline, Quoted: [{ name: "Jordan B.", tag: "Marketplace", fresh: true }, ...v.pipeline.Quoted] },
    }),
  },
  {
    base: {
      business: "Carter Auto Group",
      stats: { leads: 9, jobs: 6, estimatesOut: 43000, paid: 31500 },
      pipeline: { New: [{ name: "Wes D." }], Quoted: [{ name: "Lena P.", tag: "$28,000" }], Booked: [{ name: "Marc Y." }], Won: [{ name: "Tess H." }] },
      today: [{ time: "11:00 AM", title: "Trade-in appraisal · Marc Y." }, { time: "4:00 PM", title: "Vehicle pick-up" }],
      activity: [{ kind: "estimate", text: "Estimate approved · $15,000" }, { kind: "invoice", text: "Invoice paid · $1,500" }, FOLLOW_UP],
    },
    resultStage: "test-drive-booked",
    land: addBooking({ time: "2:00 PM", title: "Test drive · new booking" }),
  },
];

/** Which phone stage lands in each example's dashboard, in the phone's persona order. */
export const DASHBOARD_EXAMPLES = EXAMPLES.map(({ base, resultStage }) => ({ business: base.business, resultStage }));

/** The dashboard for the business the phone is showing; changed once the phone reaches its result. */
export function dashboardFor(moment: HeroMoment | null): DashboardView {
  const example = EXAMPLES[moment?.personaIndex ?? 0] ?? EXAMPLES[0];
  return moment && moment.stage === example.resultStage ? example.land(example.base) : example.base;
}

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/* ── Small pieces ── */
function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduceMotion || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const controls = animate(from.current, value, { duration: 0.4, ease: "easeOut", onUpdate: setShown });
    from.current = value;
    return () => controls.stop();
  }, [value, reduceMotion]);
  return <>{format(shown)}</>;
}

const ACTIVITY_ICONS = { lead: UserPlus, estimate: CheckCircle2, invoice: DollarSign, followup: Mail };

/** New rows slide in; with reduced motion they simply appear. */
function Fresh({ fresh, children, className }: { fresh?: boolean; children: React.ReactNode; className: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={fresh && !reduceMotion ? { opacity: 0, y: -8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={`${className} ${fresh ? "border-primary/40 bg-primary/10" : ""}`}
    >
      {children}
    </motion.div>
  );
}

/* ── Component ── */
export default function HeroDashboardMockup({ moment }: { moment: HeroMoment | null }) {
  const reduceMotion = useReducedMotion();
  const personaIndex = moment?.personaIndex ?? 0;
  const view = dashboardFor(moment);
  const landed = view !== EXAMPLES[personaIndex]?.base;

  const tiles = [
    { label: "New leads", value: view.stats.leads, format: (n: number) => String(Math.round(n)) },
    { label: "Jobs booked this week", value: view.stats.jobs, format: (n: number) => String(Math.round(n)) },
    { label: "Estimates out", value: view.stats.estimatesOut, format: money },
    { label: "Paid this month", value: view.stats.paid, format: money },
  ];

  return (
    <div data-testid="hero-dashboard" data-persona={personaIndex} data-landed={landed} className="w-[470px] min-[1440px]:w-[520px]">
      <div className="flex justify-center mb-2">
        <Badge variant="outline" className="text-2xs uppercase tracking-wider">Example dashboard</Badge>
      </div>

      {/* Tablet frame */}
      <div className="rounded-[2rem] border-2 border-border bg-card shadow-2xl overflow-hidden relative">
        {/* Camera */}
        <div className="flex justify-center pt-2 pb-1.5 bg-card">
          <div className="w-2 h-2 bg-foreground/10 rounded-full" />
        </div>

        {/* Screen */}
        <div className="bg-background h-[320px] flex overflow-hidden">
          {/* Side menu */}
          <div className="w-14 shrink-0 border-r border-border bg-card flex flex-col items-center gap-2.5 py-3">
            {[Home, Users, Briefcase, FileText, Calendar].map((Icon, i) => (
              <span key={i} className={`h-6 w-6 rounded-lg flex items-center justify-center ${i === 0 ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}>
                <Icon className="h-3 w-3" />
              </span>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={personaIndex}
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-1 min-w-0 p-2.5 flex flex-col gap-2"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 leading-tight">
                  <p className="text-[9px] text-muted-foreground">Good morning</p>
                  <p className="text-xs font-bold text-foreground truncate">{view.business}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/60 bg-background/85 px-2 py-1 shadow-lg">
                  <span className="relative flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                  </span>
                  <span className="text-[10px] font-bold text-foreground leading-none">On Duty</span>
                </span>
              </div>

              {/* Stat tiles */}
              <div className="grid grid-cols-4 gap-1.5">
                {tiles.map(({ label, value, format }) => (
                  <div key={label} className="rounded-lg border border-border bg-card px-2 py-1.5">
                    <p className="text-xs font-bold text-foreground leading-tight"><CountUp value={value} format={format} /></p>
                    <p className="text-[9px] text-muted-foreground leading-tight">{label}</p>
                  </div>
                ))}
              </div>

              {/* Pipeline */}
              <div className="rounded-lg border border-border bg-card p-1.5 grid grid-cols-4 gap-1.5">
                {COLUMNS.map((column, i) => (
                  <div key={column} className="min-w-0">
                    <p className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      {column}
                      {i < COLUMNS.length - 1 && <ChevronRight className="h-2.5 w-2.5" />}
                    </p>
                    <div className="h-[62px] space-y-1 overflow-hidden">
                      {view.pipeline[column].slice(0, 2).map((chip) => (
                        <Fresh key={chip.name} fresh={chip.fresh} className="rounded-md border border-border bg-background px-1.5 py-0.5 leading-tight">
                          <p className="text-[9px] font-semibold text-foreground truncate">{chip.name}</p>
                          {chip.tag && <p className="text-[9px] font-medium text-primary truncate">{chip.tag}</p>}
                        </Fresh>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Today + recent activity */}
              <div className="grid grid-cols-2 gap-1.5 flex-1 min-h-0">
                <div className="rounded-lg border border-border bg-card p-1.5 min-w-0 overflow-hidden">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Today</p>
                  <div className="space-y-1">
                    {view.today.slice(0, 3).map((b) => (
                      <Fresh key={b.title} fresh={b.fresh} className="flex items-center gap-1.5 rounded-md border border-transparent px-1 text-[9px] leading-[1.6]">
                        <span className="shrink-0 font-semibold text-primary w-[2.9rem]">{b.time}</span>
                        <span className="text-foreground truncate">{b.title}</span>
                      </Fresh>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-card p-1.5 min-w-0 overflow-hidden">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Recent activity</p>
                  <div className="space-y-1">
                    {view.activity.slice(0, 3).map((a) => {
                      const Icon = ACTIVITY_ICONS[a.kind];
                      return (
                        <Fresh key={a.text} fresh={a.fresh} className="flex items-center gap-1.5 rounded-md border border-transparent px-1 text-[9px] leading-[1.6]">
                          <Icon className="h-2.5 w-2.5 shrink-0 text-primary" />
                          <span className="text-foreground truncate">{a.text}</span>
                        </Fresh>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Home indicator */}
        <div className="flex justify-center py-2 bg-card">
          <div className="w-28 h-1 bg-foreground/15 rounded-full" />
        </div>
      </div>
    </div>
  );
}

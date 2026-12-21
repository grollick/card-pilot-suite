import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import {
  Calendar, Check, CheckCircle2, ChevronRight, Clock, DollarSign, FileText, Home, Mail, MapPin, Receipt, UserPlus, Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ESTIMATE_EXAMPLE, INVOICE_EXAMPLE, MARKETPLACE_EXAMPLE, type HeroMoment } from "@/modules/landing/components/HeroPhoneAnimation";

/* ── Example data. Every name and number here is illustrative, not a real customer. ── */
const COLUMNS = ["New", "Quoted", "Booked", "Won"] as const;
type Column = (typeof COLUMNS)[number];

interface Chip { name: string; tag?: string; fresh?: boolean }
interface Booking { time: string; title: string; /** Shorter title for the narrow calendar columns. */ short?: string; fresh?: boolean }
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
      today: [{ time: "9:00 AM", title: "Classic Haircut · Leo F.", short: "Haircut" }, { time: "2:00 PM", title: "Beard Trim · Raj K." }],
      activity: [{ kind: "estimate", text: "Estimate approved · $180" }, { kind: "invoice", text: "Invoice paid · $45" }, FOLLOW_UP],
    },
    resultStage: "booked",
    land: addBooking({ time: "10:30 AM", title: "Skin Fade · new booking" }),
  },
  {
    base: {
      business: "Chen Realty Group",
      stats: { leads: 5, jobs: 4, estimatesOut: 4350, paid: 6200 },
      pipeline: { New: [{ name: "Maya J." }], Quoted: [{ name: ESTIMATE_EXAMPLE.customer, tag: ESTIMATE_EXAMPLE.amount }, { name: "Noah B." }], Booked: [{ name: "Ivy T." }], Won: [{ name: "Cole A." }] },
      today: [{ time: "10:00 AM", title: "Home valuation · Ivy T." }, { time: "3:00 PM", title: "Buyer consultation" }],
      activity: [{ kind: "invoice", text: "Invoice paid · $950" }, FOLLOW_UP, { kind: "lead", text: "New lead from your card" }],
    },
    resultStage: "estimate-approved",
    land: (v) => ({
      ...v,
      stats: { ...v.stats, estimatesOut: v.stats.estimatesOut - ESTIMATE_EXAMPLE.total },
      pipeline: {
        ...v.pipeline,
        Quoted: v.pipeline.Quoted.filter((c) => c.name !== ESTIMATE_EXAMPLE.customer),
        Won: [{ name: ESTIMATE_EXAMPLE.customer, tag: "Approved", fresh: true }, ...v.pipeline.Won],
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
      stats: { ...v.stats, paid: v.stats.paid + INVOICE_EXAMPLE.total },
      activity: [{ kind: "invoice", text: `Invoice paid · ${INVOICE_EXAMPLE.amount}`, fresh: true }, ...v.activity],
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
      pipeline: { ...v.pipeline, Quoted: [{ name: MARKETPLACE_EXAMPLE.customer, tag: "Marketplace", fresh: true }, ...v.pipeline.Quoted] },
    }),
  },
  {
    base: {
      business: "Carter Auto Group",
      stats: { leads: 9, jobs: 6, estimatesOut: 43000, paid: 31500 },
      pipeline: { New: [{ name: "Wes D." }], Quoted: [{ name: "Lena P.", tag: "$28,000" }], Booked: [{ name: "Marc Y." }], Won: [{ name: "Tess H." }] },
      today: [{ time: "11:00 AM", title: "Trade-in appraisal · Marc Y.", short: "Trade-in" }, { time: "4:00 PM", title: "Vehicle pick-up", short: "Pick-up" }],
      activity: [{ kind: "estimate", text: "Estimate approved · $15,000" }, { kind: "invoice", text: "Invoice paid · $1,500" }, FOLLOW_UP],
    },
    resultStage: "test-drive-booked",
    land: addBooking({ time: "2:00 PM", title: "Test drive · new booking" }),
  },
];

/** Which phone stage lands in each example's dashboard, in the phone's persona order. */
export const DASHBOARD_EXAMPLES = EXAMPLES.map(({ base, resultStage }) => ({ business: base.business, resultStage }));

/* ── Which screen the tablet shows ── */
export type Screen = "overview" | "calendar" | "marketplace" | "estimate" | "invoice";

const SCREEN_FOR_STAGE: Record<string, Screen> = {
  booking: "calendar",
  booked: "calendar",
  "test-drive-form": "calendar",
  "test-drive-booked": "calendar",
  "job-request": "marketplace",
  "job-accepted": "marketplace",
  estimate: "estimate",
  "estimate-approved": "estimate",
  invoice: "invoice",
  paid: "invoice",
};

/** The app screen that matches what the phone is doing; the overview for new leads and in between. */
export function screenFor(moment: HeroMoment | null): Screen {
  return (moment && SCREEN_FOR_STAGE[moment.stage]) || "overview";
}

/* ── Calendar week, built so its job count always equals the "Jobs booked this week" tile ── */
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const TODAY_INDEX = 2;
const SLOT_TIMES = ["9:00 AM", "1:00 PM"];

export function weekFor(view: DashboardView) {
  const elsewhere = Math.max(0, view.stats.jobs - view.today.length);
  const otherDays = DAYS.length - 1;
  const short = (b: Booking) => b.short ?? b.title.split(" · ")[0];
  const titles = view.today.filter((b) => !b.fresh).map(short);
  let seen = 0;
  return DAYS.map((day, i) => {
    if (i === TODAY_INDEX) {
      return { day: "Today", isToday: true, count: view.today.length, blocks: view.today.map((b) => ({ ...b, title: short(b) })), more: 0 };
    }
    const slot = seen++;
    const count = Math.floor(elsewhere / otherDays) + (slot < elsewhere % otherDays ? 1 : 0);
    const shown = Math.min(count, SLOT_TIMES.length);
    const blocks: Booking[] = Array.from({ length: shown }, (_, j) => ({ time: SLOT_TIMES[j], title: titles[(slot + j) % titles.length] ?? "Booked job" }));
    return { day, isToday: false, count, blocks, more: count - shown };
  });
}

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

/* ── Screens ── */
const NAV: { screen: Screen; label: string; icon: typeof Home }[] = [
  { screen: "overview", label: "Overview", icon: Home },
  { screen: "calendar", label: "Calendar", icon: Calendar },
  { screen: "marketplace", label: "Marketplace", icon: MapPin },
  { screen: "estimate", label: "Estimates", icon: FileText },
  { screen: "invoice", label: "Invoices", icon: Receipt },
];

const HEADING = "text-[9px] font-semibold uppercase tracking-wider text-muted-foreground";
const PANEL = "rounded-lg border border-border bg-card";

function StatusPill({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <span data-testid="hero-dashboard-status" className={`shrink-0 text-[9px] font-semibold px-2 py-0.5 rounded-full ${done ? "bg-primary text-primary-foreground" : "bg-warning/10 text-warning"}`}>
      {children}
    </span>
  );
}

/** A short checklist beside a document: which steps have happened so far. */
function Steps({ steps }: { steps: { label: string; done: boolean }[] }) {
  return (
    <div className={`${PANEL} w-[36%] shrink-0 p-2`}>
      <p className={`${HEADING} mb-1.5`}>Progress</p>
      <div className="space-y-1.5">
        {steps.map(({ label, done }) => (
          <div key={label} className="flex items-center gap-1.5 text-[9px] leading-tight">
            <span className={`h-3.5 w-3.5 shrink-0 rounded-full flex items-center justify-center border ${done ? "bg-primary border-primary text-primary-foreground" : "border-border text-transparent"}`}>
              <Check className="h-2 w-2" />
            </span>
            <span className={done ? "font-semibold text-foreground" : "text-muted-foreground"}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DocumentScreen({ kind, doc, done, pill, steps }: {
  kind: string;
  doc: typeof ESTIMATE_EXAMPLE | typeof INVOICE_EXAMPLE;
  done: boolean;
  pill: string;
  steps: { label: string; done: boolean }[];
}) {
  return (
    <div className="flex gap-1.5 flex-1 min-h-0">
      <div className={`${PANEL} flex-1 min-w-0 p-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-foreground truncate">{kind} {doc.number}</p>
          <StatusPill done={done}>{pill}</StatusPill>
        </div>
        <p className="text-[9px] text-muted-foreground mb-2">For {doc.customer}</p>
        <div className="space-y-1 text-[10px]">
          {doc.items.map((item) => (
            <div key={item.name} className="flex items-center justify-between">
              <span className="text-foreground">{item.name}</span>
              <span className="text-muted-foreground font-medium">{money(item.price)}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 pt-1.5 border-t border-border space-y-0.5 text-[10px]">
          {doc.taxPercent > 0 && (
            <>
              <div className="flex items-center justify-between text-muted-foreground"><span>Subtotal</span><span>{money(doc.subtotal)}</span></div>
              <div className="flex items-center justify-between text-muted-foreground"><span>Tax ({doc.taxPercent}%)</span><span>{money(doc.tax)}</span></div>
            </>
          )}
          <div className="flex items-center justify-between text-xs font-bold text-foreground"><span>Total</span><span>{doc.amount}</span></div>
        </div>
      </div>
      <Steps steps={steps} />
    </div>
  );
}

function CalendarScreen({ view }: { view: DashboardView }) {
  const week = weekFor(view);
  return (
    <div className={`${PANEL} flex-1 min-h-0 p-2 flex flex-col`}>
      <div className="flex items-center justify-between mb-1.5">
        <p className={HEADING}>This week</p>
        <p className="text-[9px] font-semibold text-foreground">
          <CountUp value={view.stats.jobs} format={(n) => String(Math.round(n))} /> jobs booked
        </p>
      </div>
      <div className="grid grid-cols-5 gap-1 flex-1 min-h-0">
        {week.map(({ day, isToday, blocks, more }) => (
          <div key={day} className={`min-w-0 rounded-md p-1 ${isToday ? "bg-primary/5 border border-primary/20" : "bg-background border border-border/60"}`}>
            <p className={`text-[9px] font-semibold mb-1 ${isToday ? "text-primary" : "text-muted-foreground"}`}>{day}</p>
            <div className="space-y-1">
              {blocks.map((b) => (
                <Fresh key={`${b.time}-${b.title}`} fresh={b.fresh} className="rounded border border-border bg-card px-1 py-0.5 leading-tight">
                  <p className="text-[9px] font-semibold text-primary">{b.time}</p>
                  <p className="text-[9px] text-foreground truncate">{b.title}</p>
                </Fresh>
              ))}
              {more > 0 && <p className="text-[9px] text-muted-foreground">+{more} more</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MarketplaceScreen({ view, accepted }: { view: DashboardView; accepted: boolean }) {
  return (
    <div className="flex gap-1.5 flex-1 min-h-0">
      <div className={`${PANEL} flex-1 min-w-0 p-2.5`}>
        {accepted ? (
          <Fresh fresh className="h-full rounded-md border border-transparent flex flex-col items-center justify-center text-center gap-1">
            <span className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4 text-primary" />
            </span>
            <p className="text-xs font-bold text-foreground">Accepted, added to Quoted</p>
            <p className="text-[10px] text-muted-foreground">{MARKETPLACE_EXAMPLE.title} · Est. {MARKETPLACE_EXAMPLE.quote}</p>
          </Fresh>
        ) : (
          <>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-[9px] font-semibold text-primary">
              <Zap className="h-2.5 w-2.5" /> New job near you
            </span>
            <p className="text-xs font-bold text-foreground mt-1.5">{MARKETPLACE_EXAMPLE.title}</p>
            <p className="text-[9px] text-muted-foreground flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" /> {MARKETPLACE_EXAMPLE.distance} · Just now</p>
            <p className="text-[9px] text-muted-foreground leading-relaxed mt-1.5">"{MARKETPLACE_EXAMPLE.note}"</p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-primary/10 text-primary flex items-center gap-0.5"><Clock className="h-2 w-2" /> ASAP</span>
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{MARKETPLACE_EXAMPLE.budget}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-2.5">
              <div className="rounded-lg py-1.5 text-[10px] font-semibold text-center border border-border text-muted-foreground">Pass</div>
              <div className="rounded-lg py-1.5 text-[10px] font-semibold text-center bg-primary text-primary-foreground">Accept & quote</div>
            </div>
          </>
        )}
      </div>
      <div className={`${PANEL} w-[32%] shrink-0 p-2`}>
        <p className={`${HEADING} mb-1.5`}>Quoted</p>
        <div className="space-y-1">
          {view.pipeline.Quoted.slice(0, 3).map((chip) => (
            <Fresh key={chip.name} fresh={chip.fresh} className="rounded-md border border-border bg-background px-1.5 py-0.5 leading-tight">
              <p className="text-[9px] font-semibold text-foreground truncate">{chip.name}</p>
              {chip.tag && <p className="text-[9px] font-medium text-primary truncate">{chip.tag}</p>}
            </Fresh>
          ))}
        </div>
      </div>
    </div>
  );
}

function OverviewScreen({ view }: { view: DashboardView }) {
  const tiles = [
    { label: "New leads", value: view.stats.leads, format: (n: number) => String(Math.round(n)) },
    { label: "Jobs booked this week", value: view.stats.jobs, format: (n: number) => String(Math.round(n)) },
    { label: "Estimates out", value: view.stats.estimatesOut, format: money },
    { label: "Paid this month", value: view.stats.paid, format: money },
  ];
  return (
    <>
      {/* Stat tiles */}
      <div className="grid grid-cols-4 gap-1.5">
        {tiles.map(({ label, value, format }) => (
          <div key={label} className={`${PANEL} px-2 py-1.5`}>
            <p className="text-xs font-bold text-foreground leading-tight"><CountUp value={value} format={format} /></p>
            <p className="text-[9px] text-muted-foreground leading-tight">{label}</p>
          </div>
        ))}
      </div>

      {/* Pipeline */}
      <div className={`${PANEL} p-1.5 grid grid-cols-4 gap-1.5`}>
        {COLUMNS.map((column, i) => (
          <div key={column} className="min-w-0">
            <p className={`flex items-center justify-between ${HEADING} mb-1`}>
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
        <div className={`${PANEL} p-1.5 min-w-0 overflow-hidden`}>
          <p className={`${HEADING} mb-1`}>Today</p>
          <div className="space-y-1">
            {view.today.slice(0, 3).map((b) => (
              <Fresh key={b.title} fresh={b.fresh} className="flex items-center gap-1.5 rounded-md border border-transparent px-1 text-[9px] leading-[1.6]">
                <span className="shrink-0 font-semibold text-primary w-[2.9rem]">{b.time}</span>
                <span className="text-foreground truncate">{b.title}</span>
              </Fresh>
            ))}
          </div>
        </div>
        <div className={`${PANEL} p-1.5 min-w-0 overflow-hidden`}>
          <p className={`${HEADING} mb-1`}>Recent activity</p>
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
    </>
  );
}

/* ── Component ── */
export default function HeroDashboardMockup({ moment }: { moment: HeroMoment | null }) {
  const reduceMotion = useReducedMotion();
  const personaIndex = moment?.personaIndex ?? 0;
  const view = dashboardFor(moment);
  const landed = view !== EXAMPLES[personaIndex]?.base;
  const screen = screenFor(moment);
  const title = NAV.find((n) => n.screen === screen)?.label;

  return (
    <div data-testid="hero-dashboard" data-persona={personaIndex} data-landed={landed} data-screen={screen} className="w-[470px] min-[1440px]:w-[520px]">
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
          {/* Side menu. Its left part sits behind the phone, so the icons hug the right edge. */}
          <div className="w-[5.5rem] shrink-0 border-r border-border bg-card flex flex-col items-end gap-2 py-3 pr-1.5">
            {NAV.map(({ screen: s, label, icon: Icon }) => (
              <span
                key={s}
                title={label}
                data-nav={s}
                data-active={s === screen}
                className={`h-6 w-6 rounded-lg flex items-center justify-center transition-colors duration-200 ${s === screen ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                <Icon className="h-3 w-3" />
              </span>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${personaIndex}-${screen}`}
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex-1 min-w-0 p-2.5 flex flex-col gap-2"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 leading-tight">
                  <p className="text-[9px] text-muted-foreground truncate">{screen === "overview" ? "Good morning" : view.business}</p>
                  <p className="text-xs font-bold text-foreground truncate">{screen === "overview" ? view.business : title}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/60 bg-background/85 px-2 py-1 shadow-lg">
                  <span className="relative flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                  </span>
                  <span className="text-[10px] font-bold text-foreground leading-none">On Duty</span>
                </span>
              </div>

              {screen === "overview" && <OverviewScreen view={view} />}
              {screen === "calendar" && <CalendarScreen view={view} />}
              {screen === "marketplace" && <MarketplaceScreen view={view} accepted={landed} />}
              {screen === "estimate" && (
                <DocumentScreen
                  kind="Estimate"
                  doc={ESTIMATE_EXAMPLE}
                  done={landed}
                  pill={landed ? "Approved" : "Sent"}
                  steps={[{ label: "Sent to customer", done: true }, { label: "Approved by customer", done: landed }]}
                />
              )}
              {screen === "invoice" && (
                <DocumentScreen
                  kind="Invoice"
                  doc={INVOICE_EXAMPLE}
                  done={landed}
                  pill={landed ? "Paid" : "Sent"}
                  steps={[{ label: "Sent to customer", done: true }, { label: "Customer says paid", done: landed }, { label: "Paid", done: landed }]}
                />
              )}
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

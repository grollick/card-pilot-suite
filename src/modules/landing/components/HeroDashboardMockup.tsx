import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import {
  Calendar, CalendarCheck, Check, CheckCircle2, Clock, DollarSign, FileText, LayoutDashboard, Mail, MapPin, MessageSquare, Send, UserPlus, Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ESTIMATE_EXAMPLE, HERO_PERSONAS, INVOICE_EXAMPLE, MARKETPLACE_EXAMPLE, type HeroMoment } from "@/modules/landing/components/HeroPhoneAnimation";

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
  /** Other kinds of job this business does, so the week shows more than two services. Short names. */
  otherJobs: string[];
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
      otherJobs: ["Bathroom reno", "Site visit"],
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
      otherJobs: ["Skin Fade", "Kids Cut"],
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
      otherJobs: ["Listing photos", "Open house"],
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
      otherJobs: ["Nutrition", "Assessment"],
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
      otherJobs: ["Blowout", "Color"],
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
      otherJobs: ["Patio build", "Design visit"],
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
      otherJobs: ["Test drive", "Service"],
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
  const titles = [...view.today.filter((b) => !b.fresh).map(short), ...view.otherJobs];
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

/** The example business's own colour, the same one its card uses on the phone. */
export function accentFor(personaIndex: number): string {
  return (HERO_PERSONAS[personaIndex] ?? HERO_PERSONAS[0]).accentHsl;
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

/* ── Colour ──
   Four soft tints from the theme, plus the example business's own accent (--biz), set on the tablet. */
const TINT = {
  blue: { soft: "bg-[hsl(var(--tint-blue)/0.12)] border-[hsl(var(--tint-blue)/0.25)]", ink: "text-[hsl(var(--tint-blue))]", solid: "bg-[hsl(var(--tint-blue))]" },
  violet: { soft: "bg-[hsl(var(--tint-violet)/0.12)] border-[hsl(var(--tint-violet)/0.25)]", ink: "text-[hsl(var(--tint-violet))]", solid: "bg-[hsl(var(--tint-violet))]" },
  amber: { soft: "bg-[hsl(var(--tint-amber)/0.14)] border-[hsl(var(--tint-amber)/0.3)]", ink: "text-[hsl(var(--tint-amber))]", solid: "bg-[hsl(var(--tint-amber))]" },
  rose: { soft: "bg-[hsl(var(--tint-rose)/0.12)] border-[hsl(var(--tint-rose)/0.25)]", ink: "text-[hsl(var(--tint-rose))]", solid: "bg-[hsl(var(--tint-rose))]" },
};
type Tint = keyof typeof TINT;
const SERVICE_TINTS: Tint[] = ["violet", "amber", "rose", "blue"];

const BIZ_SOLID = "bg-[hsl(var(--biz))] text-primary-foreground";
const BIZ_SOFT = "bg-[hsla(var(--biz),0.1)] border-[hsla(var(--biz),0.35)]";

const initialsOf = (business: string) => business.split(" ").slice(0, 2).map((w) => w[0]).join("");

function LogoTile({ business, inverse, className = "h-6 w-6" }: { business: string; inverse?: boolean; className?: string }) {
  return (
    <span className={`${className} shrink-0 rounded-md flex items-center justify-center text-[9px] font-bold tracking-tight ${inverse ? "bg-primary-foreground/20 text-primary-foreground" : BIZ_SOLID}`}>
      {initialsOf(business)}
    </span>
  );
}

/* ── Screens ── Icons and names are the real app's sidebar items. */
const NAV: { screen: Screen; label: string; icon: typeof Calendar }[] = [
  { screen: "overview", label: "Dashboard", icon: LayoutDashboard },
  { screen: "calendar", label: "Bookings", icon: Calendar },
  { screen: "marketplace", label: "Marketplace", icon: MapPin },
  { screen: "estimate", label: "Estimates", icon: FileText },
  { screen: "invoice", label: "Invoices", icon: DollarSign },
];

const HEADING = "text-[9px] font-semibold uppercase tracking-wider text-muted-foreground";
const PANEL = "rounded-lg border border-border bg-card";

/** Same shape as the app's document status badge. */
const BADGE_TONE = {
  /** Sent, as in the app: light blue. */
  soft: "bg-primary/10 text-primary border-primary/20",
  /** Approved and Paid, as in the app: solid blue. */
  done: "bg-primary text-primary-foreground border-primary",
  amber: `${TINT.amber.soft} ${TINT.amber.ink}`,
};

function StatusBadge({ tone, icon: Icon, children }: { tone: keyof typeof BADGE_TONE; icon: typeof Send; children: React.ReactNode }) {
  return (
    <span
      data-testid="hero-dashboard-status"
      className={`shrink-0 inline-flex items-center gap-1 h-5 px-1.5 rounded-full border text-[10px] font-medium ${BADGE_TONE[tone]}`}
    >
      <Icon className="h-2.5 w-2.5" />
      {children}
    </span>
  );
}

/** A short checklist beside a document: which steps have happened so far. */
function Steps({ steps }: { steps: { label: string; done: boolean }[] }) {
  return (
    <div className={`${PANEL} w-[34%] shrink-0 p-2`}>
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

function LineItems({ doc }: { doc: typeof ESTIMATE_EXAMPLE | typeof INVOICE_EXAMPLE }) {
  return (
    <div className="text-[10px]">
      <div className={`flex items-center justify-between ${HEADING} pb-1 border-b border-border`}><span>Item</span><span>Price</span></div>
      {doc.items.map((item) => (
        <div key={item.name} className="flex items-center justify-between py-1 border-b border-border/60">
          <span className="text-foreground">{item.name}</span>
          <span className="text-foreground font-medium">{money(item.price)}</span>
        </div>
      ))}
    </div>
  );
}

function EstimateScreen({ view, approved }: { view: DashboardView; approved: boolean }) {
  const reduceMotion = useReducedMotion();
  const doc = ESTIMATE_EXAMPLE;
  return (
    <div className="flex gap-1.5 flex-1 min-h-0">
      <div className="flex-1 min-w-0 rounded-lg border border-border bg-background shadow-sm overflow-hidden flex flex-col">
        {/* Letterhead in the business's colour */}
        <div className={`${BIZ_SOLID} flex items-center justify-between gap-2 px-2.5 py-1.5`}>
          <div className="flex items-center gap-1.5 min-w-0">
            <LogoTile business={view.business} inverse className="h-5 w-5" />
            <p className="text-[10px] font-bold truncate">{view.business}</p>
          </div>
          <p className="shrink-0 text-[9px] font-semibold uppercase tracking-wider">Estimate {doc.number}</p>
        </div>
        <div className="flex-1 min-h-0 px-2.5 py-2 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <p className="text-[10px] text-muted-foreground truncate">For <span className="font-semibold text-foreground">{doc.customer}</span> · {doc.title}</p>
            {approved
              ? <StatusBadge tone="done" icon={CheckCircle2}>Approved</StatusBadge>
              : <StatusBadge tone="soft" icon={Send}>Sent</StatusBadge>}
          </div>
          <LineItems doc={doc} />
          <div className="mt-1.5 flex items-end justify-between gap-2">
            <div className="h-9 flex items-center">
              {approved && (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, scale: 1.7, rotate: -8 }}
                  animate={{ opacity: 1, scale: 1, rotate: -8 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="inline-flex items-center gap-1 rounded-md border-2 border-primary px-1.5 py-0.5 text-primary text-[10px] font-extrabold uppercase tracking-widest"
                >
                  <Check className="h-3 w-3" strokeWidth={3} /> Approved
                </motion.div>
              )}
            </div>
            <div className="w-[46%] space-y-0.5 text-[10px]">
              <div className="flex items-center justify-between text-muted-foreground"><span>Subtotal</span><span>{money(doc.subtotal)}</span></div>
              <div className="flex items-center justify-between text-muted-foreground"><span>Tax ({doc.taxPercent}%)</span><span>{money(doc.tax)}</span></div>
              <div className="flex items-center justify-between text-xs font-bold text-foreground pt-0.5 border-t border-border"><span>Total</span><span>{doc.amount}</span></div>
            </div>
          </div>
        </div>
      </div>
      <Steps steps={[{ label: "Sent to customer", done: true }, { label: "Approved by customer", done: approved }]} />
    </div>
  );
}

function InvoiceScreen({ view, paid }: { view: DashboardView; paid: boolean }) {
  const reduceMotion = useReducedMotion();
  const doc = INVOICE_EXAMPLE;
  return (
    <div className="flex gap-1.5 flex-1 min-h-0">
      {/* Accent rule down the left edge instead of a letterhead band */}
      <div className="relative flex-1 min-w-0 rounded-lg border border-border border-l-4 border-l-[hsl(var(--biz))] bg-background shadow-sm overflow-hidden px-2.5 py-2 flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <LogoTile business={view.business} />
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-bold text-foreground truncate">Invoice <span className="font-mono">{doc.number}</span></p>
              <p className="text-[9px] text-muted-foreground truncate">For {doc.customer}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {paid
              ? <span className="mr-9"><StatusBadge tone="done" icon={CheckCircle2}>Paid</StatusBadge></span>
              : <><StatusBadge tone="soft" icon={Send}>Sent</StatusBadge><StatusBadge tone="amber" icon={Clock}>Due</StatusBadge></>}
          </div>
        </div>
        {paid && (
          <motion.div
            data-testid="hero-dashboard-status"
            initial={reduceMotion ? false : { opacity: 0, scale: 1.4, rotate: 45 }}
            animate={{ opacity: 1, scale: 1, rotate: 45 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="absolute top-2 -right-9 w-28 bg-primary text-primary-foreground text-center text-[10px] font-extrabold uppercase tracking-widest py-0.5 shadow-md"
          >
            Paid
          </motion.div>
        )}
        <LineItems doc={doc} />
        <div className={`mt-2 flex items-center justify-between rounded-md border px-2 py-1.5 ${paid ? "bg-primary/10 border-primary/25" : `${TINT.amber.soft}`}`}>
          <span className={`text-[10px] font-semibold ${paid ? "text-primary" : TINT.amber.ink}`}>{paid ? "Total paid" : "Total due"}</span>
          <span className="text-sm font-bold text-foreground">{doc.amount}</span>
        </div>
        <p className="mt-auto text-[9px] text-muted-foreground leading-snug">
          {paid ? "Customer says paid. Invoice marked Paid." : "Your customer taps \u201CI've sent payment\u201D on their invoice page."}
        </p>
      </div>
      <Steps steps={[{ label: "Sent to customer", done: true }, { label: "Customer says paid", done: paid }, { label: "Paid", done: paid }]} />
    </div>
  );
}

function CalendarScreen({ view }: { view: DashboardView }) {
  const reduceMotion = useReducedMotion();
  const week = weekFor(view);
  // One tint per kind of job, so the same service is the same colour all week.
  const kinds = [...new Set(week.flatMap((d) => d.blocks.filter((b) => !b.fresh).map((b) => b.title)))];
  const tintOf = (title: string) => TINT[SERVICE_TINTS[Math.max(0, kinds.indexOf(title)) % SERVICE_TINTS.length]];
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
          <div key={day} className={`min-w-0 rounded-md border p-1 ${isToday ? BIZ_SOFT : "bg-background border-border/60"}`}>
            <p className={`text-[9px] font-semibold mb-1 ${isToday ? `${BIZ_SOLID} inline-block rounded-full px-1.5` : "text-muted-foreground px-0.5"}`}>{day}</p>
            <div className="space-y-1">
              {blocks.map((b) => {
                const tint = tintOf(b.title);
                return b.fresh ? (
                  /* The new booking: in the business's colour, pulsing once as it lands */
                  <motion.div
                    key={`${b.time}-${b.title}`}
                    data-new-booking
                    initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 1 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: [1, 1.1, 1] }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    className={`${BIZ_SOLID} rounded px-1 py-0.5 leading-tight shadow-md`}
                  >
                    <p className="text-[9px] font-bold">{b.time}</p>
                    <p className="text-[9px] truncate">{b.title}</p>
                  </motion.div>
                ) : (
                  <div key={`${b.time}-${b.title}`} className={`rounded border border-l-2 px-1 py-0.5 leading-tight ${tint.soft}`}>
                    <p className={`text-[9px] font-semibold ${tint.ink}`}>{b.time}</p>
                    <p className="text-[9px] text-foreground truncate">{b.title}</p>
                  </div>
                );
              })}
              {more > 0 && <p className="text-[9px] text-muted-foreground px-0.5">+{more} more</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A drawn map, not a real place: soft blue ground, pale streets, the job's pin and the pro's dot. */
function MiniMap({ accepted }: { accepted: boolean }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="relative w-[40%] shrink-0 rounded-lg border border-border overflow-hidden bg-[hsl(var(--primary)/0.07)]">
      <svg viewBox="0 0 160 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M-10 190 C 30 170, 60 215, 100 200 S 150 170, 175 190 L 175 250 L -10 250 Z" style={{ fill: "hsl(var(--primary) / 0.22)" }} />
        <g style={{ stroke: "hsl(var(--background))" }} strokeWidth="9" strokeLinecap="round" fill="none">
          <path d="M-10 60 L 170 40" /><path d="M-10 130 L 170 118" /><path d="M40 -10 L 52 180" /><path d="M112 -10 L 120 185" /><path d="M-10 20 L 80 110 L 170 150" />
        </g>
        <g style={{ stroke: "hsl(var(--muted-foreground) / 0.3)" }} strokeWidth="0.75" fill="none">
          <path d="M-10 60 L 170 40" /><path d="M-10 130 L 170 118" /><path d="M40 -10 L 52 180" /><path d="M112 -10 L 120 185" /><path d="M-10 20 L 80 110 L 170 150" />
        </g>
        {/* Route from the pro to the job */}
        <path d="M48 150 L 46 126 L 116 121 L 113 62" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={accepted ? undefined : "1 6"} style={{ stroke: "hsl(var(--biz))" }} />
      </svg>
      {/* The pro */}
      <span className="absolute left-[30%] top-[62.5%] -translate-x-1/2 -translate-y-1/2 flex h-3.5 w-3.5 items-center justify-center">
        {!reduceMotion && <span className="absolute inset-0 rounded-full bg-primary/40 animate-ping" />}
        <span className="relative h-2.5 w-2.5 rounded-full bg-primary border-2 border-background shadow" />
      </span>
      {/* The job */}
      <span className={`absolute left-[70.5%] top-[26%] -translate-x-1/2 -translate-y-full h-5 w-5 rounded-full rounded-bl-none -rotate-45 ${BIZ_SOLID} shadow-md flex items-center justify-center`}>
        <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
      </span>
      <span className="absolute left-1.5 top-1.5 rounded-full bg-background/90 border border-border px-1.5 py-0.5 text-[9px] font-semibold text-foreground shadow-sm">
        {MARKETPLACE_EXAMPLE.distance}
      </span>
      <span className="absolute left-1.5 bottom-1.5 rounded bg-background/90 px-1 text-[9px] text-muted-foreground">Example map</span>
    </div>
  );
}

function MarketplaceScreen({ accepted }: { accepted: boolean }) {
  return (
    <div className="flex gap-1.5 flex-1 min-h-0">
      <div className={`${PANEL} flex-1 min-w-0 p-2.5 flex flex-col`}>
        {accepted ? (
          <Fresh fresh className="flex-1 rounded-md border flex flex-col items-center justify-center text-center gap-1 px-2">
            <span className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            <p className="text-xs font-bold text-foreground">Accepted, added to Quoted</p>
            <p className="text-[10px] text-muted-foreground">{MARKETPLACE_EXAMPLE.title} · Est. {MARKETPLACE_EXAMPLE.quote}</p>
            <span className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold ${TINT.amber.soft} ${TINT.amber.ink}`}>
              <span>{MARKETPLACE_EXAMPLE.customer}</span>·<span>Marketplace</span>
            </span>
          </Fresh>
        ) : (
          <>
            <span className={`self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold ${BIZ_SOLID}`}>
              <Zap className="h-2.5 w-2.5" /> New job near you
            </span>
            <p className="text-xs font-bold text-foreground mt-1.5 flex items-center gap-1.5">
              <span>{MARKETPLACE_EXAMPLE.title}</span>
              <span className={`rounded-full px-1.5 py-px text-[9px] font-semibold ${TINT.amber.soft} ${TINT.amber.ink}`}>New</span>
            </p>
            <p className="text-[9px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
              <span className="flex items-center gap-0.5"><MessageSquare className="h-2.5 w-2.5" /> {MARKETPLACE_EXAMPLE.customer}</span>
              <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" /> {MARKETPLACE_EXAMPLE.distance}</span>
              <span>Just now</span>
            </p>
            <p className="text-[9px] text-muted-foreground leading-relaxed mt-1.5">"{MARKETPLACE_EXAMPLE.note}"</p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border flex items-center gap-0.5 ${TINT.rose.soft} ${TINT.rose.ink}`}><Clock className="h-2.5 w-2.5" /> ASAP</span>
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border flex items-center gap-0.5 ${TINT.amber.soft} ${TINT.amber.ink}`}><DollarSign className="h-2.5 w-2.5" />{MARKETPLACE_EXAMPLE.budget.replace("$", "")}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-auto">
              <div className="rounded-lg py-1.5 text-[10px] font-semibold text-center border border-border text-muted-foreground">Pass</div>
              <div className={`rounded-lg py-1.5 text-[10px] font-semibold text-center shadow-sm ${BIZ_SOLID}`}>Accept & quote</div>
            </div>
          </>
        )}
      </div>
      <MiniMap accepted={accepted} />
    </div>
  );
}

const COLUMN_STYLE: Record<Column, string> = {
  New: `${TINT.blue.soft} ${TINT.blue.ink}`,
  Quoted: `${TINT.amber.soft} ${TINT.amber.ink}`,
  Booked: `${TINT.violet.soft} ${TINT.violet.ink}`,
  Won: "bg-primary border-primary text-primary-foreground",
};
const ACTIVITY_TINT: Record<Activity["kind"], Tint> = { lead: "blue", estimate: "amber", invoice: "rose", followup: "violet" };

function OverviewScreen({ view }: { view: DashboardView }) {
  const whole = (n: number) => String(Math.round(n));
  const week = weekFor(view);
  const busiest = Math.max(1, ...week.map((d) => d.count));
  const tiles: { label: string; value: number; format: (n: number) => string; tint: Tint; icon: typeof Send; chart?: boolean }[] = [
    { label: "New leads", value: view.stats.leads, format: whole, tint: "blue", icon: UserPlus },
    { label: "Jobs booked this week", value: view.stats.jobs, format: whole, tint: "violet", icon: CalendarCheck, chart: true },
    { label: "Estimates out", value: view.stats.estimatesOut, format: money, tint: "amber", icon: FileText },
    { label: "Paid this month", value: view.stats.paid, format: money, tint: "rose", icon: DollarSign },
  ];
  return (
    <>
      {/* Stat tiles */}
      <div className="grid grid-cols-4 gap-1.5">
        {tiles.map(({ label, value, format, tint, icon: Icon, chart }) => (
          <div key={label} className={`rounded-lg border px-2 py-1.5 ${TINT[tint].soft}`}>
            <div className="flex items-end gap-1.5">
              <p className={`text-sm font-bold leading-tight ${TINT[tint].ink}`}><CountUp value={value} format={format} /></p>
              {chart && (
                /* Jobs per day, Monday to Friday; today is the solid bar */
                <span data-testid="hero-dashboard-chart" className="flex items-end gap-0.5 h-4" aria-hidden="true">
                  {week.map((d) => (
                    <span key={d.day} className={`w-1 rounded-sm ${TINT[tint].solid} ${d.isToday ? "" : "opacity-40"}`} style={{ height: `${Math.max(15, (d.count / busiest) * 100)}%` }} />
                  ))}
                </span>
              )}
              <span className={`ml-auto h-4 w-4 shrink-0 self-start rounded bg-background/70 flex items-center justify-center ${TINT[tint].ink}`}><Icon className="h-2.5 w-2.5" /></span>
            </div>
            <p className="text-[9px] text-foreground/75 leading-tight">{label}</p>
          </div>
        ))}
      </div>

      {/* Pipeline */}
      <div className={`${PANEL} p-1.5 grid grid-cols-4 gap-1.5`}>
        {COLUMNS.map((column) => (
          <div key={column} className="min-w-0">
            <p className={`flex items-center justify-between rounded border px-1.5 py-0.5 mb-1 text-[9px] font-semibold uppercase tracking-wider ${COLUMN_STYLE[column]}`}>
              {column}
              <span>{view.pipeline[column].length}</span>
            </p>
            <div className="h-[58px] space-y-1 overflow-hidden">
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
          <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-foreground"><CalendarCheck className={`h-2.5 w-2.5 ${TINT.violet.ink}`} /> Today's Schedule</p>
          <div className="space-y-1">
            {view.today.slice(0, 3).map((b) => (
              <Fresh key={b.title} fresh={b.fresh} className="flex items-center gap-1.5 rounded-md border border-transparent px-1 text-[9px] leading-[1.6]">
                <span className={`shrink-0 font-semibold w-[2.9rem] ${TINT.violet.ink}`}>{b.time}</span>
                <span className="text-foreground truncate">{b.title}</span>
              </Fresh>
            ))}
          </div>
        </div>
        <div className={`${PANEL} p-1.5 min-w-0 overflow-hidden`}>
          <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-foreground">Activity Feed <span className="h-1.5 w-1.5 rounded-full bg-primary" /></p>
          <div className="space-y-1">
            {view.activity.slice(0, 3).map((a) => {
              const Icon = ACTIVITY_ICONS[a.kind];
              const tint = TINT[ACTIVITY_TINT[a.kind]];
              return (
                <Fresh key={a.text} fresh={a.fresh} className="flex items-center gap-1.5 rounded-md border border-transparent px-1 text-[9px] leading-[1.6]">
                  <span className={`h-3.5 w-3.5 shrink-0 rounded-full border flex items-center justify-center ${tint.soft} ${tint.ink}`}><Icon className="h-2 w-2" /></span>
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
  const accent = accentFor(personaIndex);
  const firstName = (HERO_PERSONAS[personaIndex] ?? HERO_PERSONAS[0]).name.split(" ")[0];

  return (
    <div
      data-testid="hero-dashboard"
      data-persona={personaIndex}
      data-landed={landed}
      data-screen={screen}
      data-accent={accent}
      style={{ "--biz": accent } as React.CSSProperties}
      className="w-[450px] min-[1440px]:w-[490px] 2xl:w-[520px]"
    >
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
                className={`h-6 w-6 rounded-md flex items-center justify-center transition-colors duration-200 ${s === screen ? "bg-[hsla(var(--biz),0.14)] text-[hsl(var(--biz))] shadow-sm dark:bg-[hsl(var(--biz))] dark:text-primary-foreground" : "text-muted-foreground"}`}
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
                <div className="flex items-center gap-1.5 min-w-0">
                  <LogoTile business={view.business} />
                  <div className="min-w-0 leading-tight">
                    <p className="text-[9px] text-muted-foreground truncate">{view.business}</p>
                    <p className="text-xs font-bold text-foreground truncate">{screen === "overview" ? `Good morning, ${firstName}` : title}</p>
                  </div>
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
              {screen === "marketplace" && <MarketplaceScreen accepted={landed} />}
              {screen === "estimate" && <EstimateScreen view={view} approved={landed} />}
              {screen === "invoice" && <InvoiceScreen view={view} paid={landed} />}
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

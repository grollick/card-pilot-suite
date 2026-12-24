import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionProps } from "framer-motion";
import { ArrowRight, Bell, Calendar, Check, CheckCircle2, MapPin, MessageSquare, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import ExampleRating from "@/modules/landing/components/ExampleRating";
import { INVOICE_EXAMPLE } from "@/modules/landing/components/HeroPhoneAnimation";

function useIsDesktop() {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

// All sequence effects animate only transform and opacity; replay remounts the mockup.
export const Sequence = createContext({ active: false, reduced: false, delay: 0 });
const easeOut = [0.22, 1, 0.36, 1] as const;
export function useCue(at: number, from: Record<string, number>, to: Record<string, number | number[]> = {}, duration = 0.35): MotionProps {
  const { active, reduced, delay } = useContext(Sequence);
  const final = Object.fromEntries(Object.keys(from).map(key => [key, key === "opacity" || key === "scale" ? 1 : 0]));
  return reduced ? { initial: false, animate: { ...final, ...Object.fromEntries(Object.entries(to).map(([key, value]) => [key, Array.isArray(value) ? value[value.length - 1] : value])) } } : {
    initial: from,
    animate: active ? { ...final, ...to } : from,
    transition: { duration, delay: delay + at, ease: easeOut },
  };
}

/** Rolling digits keep the final width and accessible value throughout the sequence. */
export function RollingNumber({ value, prefix = "", suffix = "" }: { value: number; prefix?: string; suffix?: string }) {
  const { active, reduced, delay } = useContext(Sequence);
  return <span aria-label={`${prefix}${value}${suffix}`} className="inline-flex tabular-nums">
    <span aria-hidden="true">{prefix}</span>
    {String(value).split("").map((digit, index) => <span key={index} aria-hidden="true" className="relative inline-block overflow-hidden h-[1.2em] leading-[1.2] w-[0.65em]">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" initial={reduced ? false : { y: "0%" }}
        animate={{ y: reduced || active ? `${-Number(digit) * 100 / (Number(digit) + 1)}%` : "0%" }}
        transition={{ duration: reduced ? 0 : 0.5, delay: reduced ? 0 : delay + 0.85, ease: easeOut }}>
        {Array.from({ length: Number(digit) + 1 }, (_, n) => <span key={n} className="block shrink-0 h-[1.2em] leading-[1.2]">{n}</span>)}
      </motion.span>
    </span>)}
    <span aria-hidden="true" className="whitespace-pre">{suffix}</span>
  </span>;
}

function CardAction({ icon: Icon, label, index }: { icon: typeof Phone; label: string; index: number }) {
  const cue = useCue(0.35 + index * 0.15, { opacity: 0, scale: 0.7 }, label === "Book" ? { scale: [0.7, 1, 1.07, 1] } : {}, label === "Book" ? 0.7 : 0.3);
  return <motion.div {...cue} className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold bg-card border border-border text-foreground">
    <Icon className="h-2.5 w-2.5 text-primary" />{label}
  </motion.div>;
}

function InvoiceLine({ item, index }: { item: { name: string; price: number }; index: number }) {
  const cue = useCue(0.15 + index * 0.18, { opacity: 0, x: -8 });
  return <motion.div {...cue} className="flex items-center justify-between gap-2">
    <span className="text-muted-foreground truncate">{item.name}</span>
    <span className="font-semibold text-foreground shrink-0">${item.price}</span>
  </motion.div>;
}

function CalendarBlock({ item }: { item: { time: string; title: string; tone: string } }) {
  const cue = useCue(0.5, { scale: 0.75, opacity: 0 }, { scale: [0.75, 1.08, 1] }, 0.4);
  return <motion.div {...(item.time === "10:30" ? cue : {})} className={`rounded px-1.5 py-0.5 text-[9px] leading-tight font-medium ${item.tone}`}>
    <div className="font-bold">{item.time}</div><div className="truncate">{item.title}</div>
  </motion.div>;
}

/** Step 1 mockup: mini guzzl.pro digital business card with Call, Text, Book buttons. */
function MiniCardMockup() {
  const cue = useCue(0, { opacity: 0, y: 24 }, {}, 0.45);
  return (
    <motion.div {...cue} className="w-[82%] max-w-[260px] rounded-2xl border border-border/80 bg-background shadow-[var(--shadow-craft)] overflow-hidden text-left">
      <div className="h-12 bg-gradient-to-r from-primary to-accent relative">
        <span className="absolute top-2 right-2 rounded-full bg-background/90 px-2 py-0.5 text-[9px] font-semibold text-primary">
          Available
        </span>
      </div>
      <div className="px-3.5 pb-3.5 -mt-5 relative">
        <div className="flex items-end justify-between mb-1.5">
          <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground border-2 border-background shadow-sm flex items-center justify-center text-xs font-bold">
            MR
          </div>
          <div className="flex items-center gap-0.5 pb-0.5">
            <ExampleRating rating={4.9} starClassName="h-2.5 w-2.5" />
            <span className="text-[9px] font-medium text-muted-foreground ml-0.5">4.9</span>
          </div>
        </div>
        <p className="text-xs font-bold text-foreground leading-tight">Mike Reynolds</p>
        <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
          <span>Reynolds Construction</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" /> Near you</span>
        </p>
        <div className="grid grid-cols-3 gap-1.5 mt-2.5">
          {[
            { icon: Phone, label: "Call" },
            { icon: MessageSquare, label: "Text" },
            { icon: Calendar, label: "Book" },
          ].map(({ icon, label }, index) => (
            <CardAction key={label} icon={icon} label={label} index={index} />
          ))}
        </div>
        <div className="mt-2.5 pt-2 border-t border-border/60 flex items-center justify-between text-[10px]">
          <span className="flex items-center gap-1 text-foreground font-medium">
            <CheckCircle2 className="h-2.5 w-2.5 text-primary shrink-0" />
            Deck &amp; Patio Build
          </span>
          <span className="text-muted-foreground font-semibold">$5,000+</span>
        </div>
      </div>
    </motion.div>
  );
}

/** Step 2 mockup: New quote request notification stacked over a mini weekly calendar. */
function BookingCalendarMockup() {
  const notice = useCue(0, { opacity: 0, y: -24 }, { y: [-24, 3, 0] }, 0.5);
  const days = [
    { day: "Tue", today: false, items: [{ time: "9:00", title: "Deck quote", tone: "bg-[hsl(var(--tint-violet)/0.14)] text-[hsl(var(--tint-violet))]" }] },
    {
      day: "Wed",
      today: true,
      items: [
        { time: "10:30", title: "Kitchen est.", tone: "bg-primary text-primary-foreground" },
        { time: "2:00", title: "Site visit", tone: "bg-[hsl(var(--tint-amber)/0.16)] text-[hsl(var(--tint-amber))]" },
      ],
    },
    { day: "Thu", today: false, items: [{ time: "1:00", title: "Patio build", tone: "bg-[hsl(var(--tint-rose)/0.14)] text-[hsl(var(--tint-rose))]" }] },
  ];
  return (
    <div className="w-[86%] max-w-[285px] flex flex-col gap-2 text-left">
      <motion.div {...notice} className="rounded-xl border border-primary/25 bg-background px-3 py-2 shadow-[var(--shadow-craft)] flex items-center gap-2.5">
        <span className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <Bell className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-foreground truncate">New quote request</p>
            <span className="text-[9px] font-semibold text-primary shrink-0">Just now</span>
          </div>
          <p className="text-[10px] text-muted-foreground truncate">Sarah W. · Wed 10:30 AM</p>
        </div>
      </motion.div>
      <div className="rounded-xl border border-border/80 bg-background p-2.5 shadow-[var(--shadow-craft)]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">This week</span>
          <span className="text-[9px] font-semibold text-primary"><RollingNumber value={4} suffix=" bookings" /></span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {days.map((d) => (
            <div
              key={d.day}
              className={`rounded-lg border p-1.5 ${d.today ? "border-primary/35 bg-primary/5" : "border-border/70 bg-card/60"}`}
            >
              <span className={`inline-block text-[9px] font-semibold mb-1 ${d.today ? "rounded-full bg-primary text-primary-foreground px-1.5" : "text-muted-foreground"}`}>
                {d.day}
              </span>
              <div className="space-y-1">
                {d.items.map((item) => (
                  <CalendarBlock key={item.time} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Step 3 mockup: mini invoice with a brand-blue Paid stamp. */
function PaidInvoiceMockup() {
  const stamp = useCue(1.2, { opacity: 0, scale: 1.4, rotate: -16 }, { rotate: -6 }, 0.35);
  return (
    <div className="relative w-[84%] max-w-[272px] rounded-2xl border border-border/80 border-l-4 border-l-primary bg-background px-3.5 py-3 shadow-[var(--shadow-craft)] overflow-hidden text-left">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
            GH
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-[11px] font-bold text-foreground truncate">Invoice {INVOICE_EXAMPLE.number}</p>
            <p className="text-[9px] text-muted-foreground truncate">For {INVOICE_EXAMPLE.customer}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[9px] font-semibold shrink-0">
          <CheckCircle2 className="h-2.5 w-2.5" />
          Paid
        </span>
      </div>
      <div className="space-y-1 text-[10px] border-t border-border/70 pt-2">
        {INVOICE_EXAMPLE.items.map((item, index) => (
          <InvoiceLine key={item.name} item={item} index={index} />
        ))}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-primary">Total paid</span>
          <motion.span {...stamp}
            aria-hidden="true"
            className="-rotate-6 inline-flex items-center gap-0.5 rounded border-[1.5px] border-primary bg-background px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-primary"
          >
            <Check className="h-2.5 w-2.5" strokeWidth={3} />
            Paid
          </motion.span>
        </div>
        <span className="text-xs font-extrabold text-foreground"><RollingNumber value={110} prefix="$" /></span>
      </div>
    </div>
  );
}

const STEPS = [
  {
    num: 1,
    title: "Make your free card",
    desc: "Add your trade, services and prices. Your card is ready to share in minutes.",
    mockup: MiniCardMockup,
  },
  {
    num: 2,
    title: "Customers find you and book",
    desc: "They request quotes or pick a time from your card or the guzzl.pro marketplace.",
    mockup: BookingCalendarMockup,
  },
  {
    num: 3,
    title: "Send estimates and get paid",
    desc: "Estimates and invoices go out from your phone before you leave the driveway.",
    mockup: PaidInvoiceMockup,
  },
] as const;

export function InteractiveStep({ step, reduced, example = false }: { step: { num: number; title: string; desc: string; mockup: () => JSX.Element }; reduced: boolean; example?: boolean }) {
  const { num, title, desc, mockup: Mockup } = step;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [replay, setReplay] = useState(0);
  const [hovered, setHovered] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(y, { stiffness: 220, damping: 24 });
  const rotateY = useSpring(x, { stiffness: 220, damping: 24 });
  const parallaxX = useTransform(rotateY, [-4, 4], [-5, 5]);
  const parallaxY = useTransform(rotateX, [-4, 4], [5, -5]);
  const play = () => { if (!reduced) setReplay(n => n + 1); };
  const reset = () => { x.set(0); y.set(0); setHovered(false); };
  return <motion.div ref={ref} role="button" tabIndex={0}
    aria-label={`Replay step ${num}: ${title}`} data-replay={replay}
    className="flex flex-col cursor-pointer rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
    style={{ perspective: 800 }}
    onClick={play}
    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (!event.repeat) play(); } }}
    onPointerMove={event => {
      if (reduced || event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      x.set(Math.max(-4, Math.min(4, ((event.clientX - bounds.left) / bounds.width - 0.5) * 8)));
      y.set(Math.max(-4, Math.min(4, -((event.clientY - bounds.top) / bounds.height - 0.5) * 8)));
      setHovered(true);
    }} onPointerLeave={reset} onBlur={reset}
    animate={{ y: hovered && !reduced ? -6 : 0 }}
    whileTap={reduced ? undefined : { scale: 0.98 }} transition={{ type: "spring", stiffness: 250, damping: 25 }}>
    <motion.div className="relative aspect-[410/292] w-full rounded-[16px] md:rounded-[24px] border border-primary/15 p-4 sm:p-5 flex items-center justify-center mb-5"
      style={{ background: "var(--panel-blue-gradient)", rotateX: reduced ? 0 : rotateX, rotateY: reduced ? 0 : rotateY }}>
      <motion.div aria-hidden="true" className="absolute inset-0 rounded-[inherit] pointer-events-none shadow-[var(--shadow-craft)]" animate={{ opacity: hovered && !reduced ? 1 : 0 }} />
      {example && <span className="absolute top-3 left-3 z-10 rounded-full bg-background/90 border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">Example</span>}
      <Sequence.Provider value={{ active: inView || replay > 0, reduced, delay: replay > 0 ? 0 : (num - 1) * 0.15 }}>
        <motion.div key={replay} className="w-full h-full flex items-center justify-center" style={{ x: reduced ? 0 : parallaxX, y: reduced ? 0 : parallaxY }}><Mockup /></motion.div>
      </Sequence.Provider>
    </motion.div>
    <span className="h-7 w-7 rounded-[8px] border border-border bg-background text-xs font-semibold text-foreground inline-flex items-center justify-center mb-3">{num}</span>
    <h3 className="text-[22px] leading-snug font-medium text-foreground mb-2">{title}</h3>
    <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">{desc}</p>
  </motion.div>;
}

export default function HowItWorksSteps() {
  const reduceMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const animateIn = isDesktop && !reduceMotion;

  return (
    <section id="how-it-works" className="py-20 md:py-28 scroll-mt-16">
      <motion.div
        initial={animateIn ? { opacity: 0, y: 30 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-[1200px] mx-auto px-4 sm:px-6"
      >
        <div className="text-center mb-12 md:mb-16">
          <h2 className="text-display text-3xl md:text-4xl lg:text-5xl mb-3">How it works</h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">
            From first tap to paid invoice, all from your phone.
          </p>
          <p className="hidden lg:block text-xs text-muted-foreground mt-2">Tap a step to see it in action</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {STEPS.map(step => <InteractiveStep key={step.num} step={step} reduced={!!reduceMotion} />)}
        </div>

        <div className="mt-12 md:mt-14 text-center">
          <Link to="/onboarding" className="inline-block">
            <Button
              size="lg"
              className="text-base h-12 px-9 rounded-xl shadow-glow transition-transform duration-200 hover:-translate-y-0.5 group"
            >
              Get your free card
              <ArrowRight className="h-4 w-4 ml-1.5 group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </Link>
          <p className="text-xs text-muted-foreground mt-3">
            Free to start. No credit card.
          </p>
        </div>
      </motion.div>
    </section>
  );
}
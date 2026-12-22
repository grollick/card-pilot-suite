import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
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

/** Step 1 mockup: mini guzzl.pro digital business card with Call, Text, Book buttons. */
function MiniCardMockup() {
  return (
    <div className="w-[82%] max-w-[260px] rounded-2xl border border-border/80 bg-background shadow-[var(--shadow-craft)] overflow-hidden text-left">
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
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold bg-card border border-border text-foreground"
            >
              <Icon className="h-2.5 w-2.5 text-primary" />
              {label}
            </div>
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
    </div>
  );
}

/** Step 2 mockup: New quote request notification stacked over a mini weekly calendar. */
function BookingCalendarMockup() {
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
      <div className="rounded-xl border border-primary/25 bg-background px-3 py-2 shadow-[var(--shadow-craft)] flex items-center gap-2.5">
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
      </div>
      <div className="rounded-xl border border-border/80 bg-background p-2.5 shadow-[var(--shadow-craft)]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">This week</span>
          <span className="text-[9px] font-semibold text-primary">4 bookings</span>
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
                  <div key={item.time} className={`rounded px-1.5 py-0.5 text-[9px] leading-tight font-medium ${item.tone}`}>
                    <div className="font-bold">{item.time}</div>
                    <div className="truncate">{item.title}</div>
                  </div>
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
        {INVOICE_EXAMPLE.items.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground truncate">{item.name}</span>
            <span className="font-semibold text-foreground shrink-0">${item.price}</span>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-primary">Total paid</span>
          <span
            aria-hidden="true"
            className="-rotate-6 inline-flex items-center gap-0.5 rounded border-[1.5px] border-primary bg-background px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-primary"
          >
            <Check className="h-2.5 w-2.5" strokeWidth={3} />
            Paid
          </span>
        </div>
        <span className="text-xs font-extrabold text-foreground">{INVOICE_EXAMPLE.amount}</span>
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {STEPS.map(({ num, title, desc, mockup: Mockup }) => (
            <div key={num} className="flex flex-col">
              <div
                className="aspect-[410/292] w-full rounded-[16px] md:rounded-[24px] border border-primary/15 p-4 sm:p-5 flex items-center justify-center overflow-hidden mb-5"
                style={{ background: "var(--panel-blue-gradient)" }}
              >
                <Mockup />
              </div>
              <span className="h-7 w-7 rounded-[8px] border border-border bg-background text-xs font-semibold text-foreground inline-flex items-center justify-center mb-3">
                {num}
              </span>
              <h3 className="text-[22px] leading-snug font-medium text-foreground mb-2">
                {title}
              </h3>
              <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
                {desc}
              </p>
            </div>
          ))}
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
import { motion, useReducedMotion } from "framer-motion";
import { Bell, CalendarCheck, Check, CheckCircle2, MapPin, Send } from "lucide-react";
import { InteractiveStep, RollingNumber, useCue } from "@/modules/landing/components/HowItWorksSteps";

/** Customer-side moments share the homepage's transform/opacity sequence helpers. */
export function CustomerNotification({ kind }: { kind: "quote" | "booking" | "paid" }) {
  const cue = useCue(kind === "quote" ? 0 : 0.3, { opacity: 0, y: -14, scale: 0.92 }, {}, 0.45);
  const Icon = kind === "quote" ? Bell : kind === "booking" ? CalendarCheck : CheckCircle2;
  const title = kind === "quote" ? "Quote received" : kind === "booking" ? "Booking confirmed" : "Invoice paid";
  const detail = kind === "quote" ? "From Mike Reynolds" : kind === "booking" ? "Wed 10:30" : "$110";
  return <motion.div {...cue} className="rounded-xl border border-primary/25 bg-background px-3 py-2.5 shadow-[var(--shadow-craft)] flex items-center gap-2.5 text-left">
    <span className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"><Icon className="h-4 w-4" /></span>
    <div className="min-w-0"><p className="text-xs font-bold text-foreground">{title}</p><p className="text-[11px] text-muted-foreground">{detail}</p></div>
  </motion.div>;
}

function JobFormMockup() {
  const trade = useCue(0.15, { opacity: 0, x: -8 });
  const town = useCue(0.4, { opacity: 0, x: -8 });
  const message = useCue(0.65, { opacity: 0, y: 6 });
  const sent = useCue(1.2, { opacity: 0, scale: 0.8 }, { scale: [0.8, 1.05, 1] });
  return <div className="w-[84%] max-w-[270px] rounded-2xl border border-border/80 bg-background p-3.5 shadow-[var(--shadow-craft)] text-left space-y-1.5 mt-5 sm:mt-3">
    <p className="text-[11px] font-bold text-foreground">What do you need?</p>
    <div className="rounded-lg border border-primary/35 bg-primary/5 px-2.5 py-1.5 text-[11px] font-medium text-foreground"><motion.span {...trade} className="block">Deck repair</motion.span></div>
    <div className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground"><motion.span {...town} className="flex items-center gap-1"><MapPin className="h-3 w-3 text-primary" /> Your town</motion.span></div>
    <div className="rounded-lg border border-border px-2.5 py-1.5 text-[10px] text-muted-foreground leading-snug"><motion.span {...message} className="block">Two loose boards and a wobbly railing. Any day next week.</motion.span></div>
    <div className="relative rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold py-1.5 flex items-center justify-center gap-1"><Send className="h-3 w-3" /> Send request
      <motion.span {...sent} className="absolute inset-0 rounded-lg bg-primary flex items-center justify-center gap-1"><Check className="h-3 w-3" /> Request sent</motion.span>
    </div>
  </div>;
}

function EstimateMockup() {
  const quote = useCue(0.45, { opacity: 0, y: 12 });
  return <div className="w-[84%] max-w-[270px] flex flex-col gap-2 text-left mt-5">
    <CustomerNotification kind="quote" />
    <motion.div {...quote} className="rounded-2xl border border-border/80 border-l-4 border-l-primary bg-background p-3.5 shadow-[var(--shadow-craft)]">
      <p className="text-[11px] font-bold text-foreground mb-2">Estimate</p>
      <div className="space-y-1 border-t border-border/70 pt-2 text-[10px]">
        <div className="flex justify-between gap-2"><span className="text-muted-foreground">Replace 2 deck boards</span><span className="font-semibold">$140</span></div>
        <div className="flex justify-between gap-2"><span className="text-muted-foreground">Secure railing</span><span className="font-semibold">$90</span></div>
      </div>
      <div className="mt-2 flex justify-between text-[11px] font-bold border-t border-border/70 pt-2"><span>Total</span><RollingNumber value={230} prefix="$" /></div>
      <div className="mt-2 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold py-1.5 flex items-center justify-center gap-1"><Check className="h-3 w-3" /> Approve estimate</div>
    </motion.div>
  </div>;
}

function BookAndPayMockup() {
  const invoice = useCue(0.6, { opacity: 0, y: 10 });
  const stamp = useCue(1.2, { opacity: 0, scale: 1.5, rotate: -16 }, { rotate: -6 }, 0.35);
  return <div className="w-[86%] max-w-[280px] flex flex-col gap-2 text-left">
    <CustomerNotification kind="booking" />
    <motion.div {...invoice} className="rounded-xl border border-border/80 bg-background p-3 shadow-[var(--shadow-craft)]">
      <div className="flex items-center justify-between"><p className="text-[11px] font-bold">Invoice</p>
        <motion.span {...stamp} className="inline-flex items-center gap-1 rounded border-2 border-primary px-2 py-0.5 text-[10px] uppercase font-extrabold text-primary"><CheckCircle2 className="h-3 w-3" /> PAID</motion.span>
      </div>
      <div className="mt-2 flex items-center justify-between rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1.5"><span className="text-[10px] font-semibold text-primary">Total paid</span><span className="text-xs font-extrabold">$230</span></div>
    </motion.div>
  </div>;
}

const STEPS = [
  { num: 1, title: "Tell us the job", desc: "Say what you need and where. It takes about a minute and it's free.", mockup: JobFormMockup },
  { num: 2, title: "Get a quote from a local pro", desc: "The pro sends a written estimate with the price. Approve it in one tap.", mockup: EstimateMockup },
  { num: 3, title: "Book it and pay online", desc: "Pick a time that works, then pay from the invoice link the pro sends you.", mockup: BookAndPayMockup },
];

export default function CustomerHowItWorks() {
  const reduced = !!useReducedMotion();
  return <section id="how-it-works" className="py-16 md:py-24 scroll-mt-16">
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
      <div className="text-center mb-10 md:mb-14"><h2 className="text-display text-3xl md:text-4xl mb-3">How it works</h2><p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">Three steps from "I need someone" to done.</p><p className="hidden lg:block text-xs text-muted-foreground mt-2">Tap a step to see it in action</p></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">{STEPS.map(step => <InteractiveStep key={step.num} step={step} reduced={reduced} example />)}</div>
    </div>
  </section>;
}

import { CalendarCheck, Check, CheckCircle2, MapPin, Send } from "lucide-react";

const Example = () => (
  <span className="absolute top-3 left-3 rounded-full bg-background/90 border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
    Example
  </span>
);

/** Step 1: a small copy of the "describe your job" form. */
function JobFormMockup() {
  return (
    <div className="w-[84%] max-w-[270px] rounded-2xl border border-border/80 bg-background p-3.5 shadow-[var(--shadow-craft)] text-left space-y-1.5 mt-5 sm:mt-3">
      <p className="text-[11px] font-bold text-foreground">What do you need?</p>
      <div className="rounded-lg border border-primary/35 bg-primary/5 px-2.5 py-1.5 text-[11px] font-medium text-foreground">Deck repair</div>
      <div className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground flex items-center gap-1">
        <MapPin className="h-3 w-3 text-primary" /> Your town
      </div>
      <div className="rounded-lg border border-border px-2.5 py-1.5 text-[10px] text-muted-foreground leading-snug">
        Two loose boards and a wobbly railing. Any day next week.
      </div>
      <div className="rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold py-1.5 flex items-center justify-center gap-1">
        <Send className="h-3 w-3" /> Send request
      </div>
    </div>
  );
}

/** Step 2: a small copy of the written estimate a customer approves. */
function EstimateMockup() {
  const lines = [
    { name: "Replace 2 deck boards", price: "$140" },
    { name: "Secure railing", price: "$90" },
  ];
  return (
    <div className="w-[84%] max-w-[270px] rounded-2xl border border-border/80 border-l-4 border-l-primary bg-background p-3.5 shadow-[var(--shadow-craft)] text-left">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[11px] font-bold text-foreground">Estimate</p>
        <span className="text-[9px] font-semibold text-primary">From a local pro</span>
      </div>
      <div className="space-y-1 border-t border-border/70 pt-2 text-[10px]">
        {lines.map((l) => (
          <div key={l.name} className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground truncate">{l.name}</span>
            <span className="font-semibold text-foreground">{l.price}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-foreground border-t border-border/70 pt-2">
        <span>Total</span><span>$230</span>
      </div>
      <div className="mt-2.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold py-1.5 flex items-center justify-center gap-1">
        <Check className="h-3 w-3" strokeWidth={3} /> Approve estimate
      </div>
    </div>
  );
}

/** Step 3: a booked time and an invoice ready to pay. */
function BookAndPayMockup() {
  return (
    <div className="w-[86%] max-w-[280px] flex flex-col gap-2 text-left">
      <div className="rounded-xl border border-primary/25 bg-background px-3 py-2 shadow-[var(--shadow-craft)] flex items-center gap-2.5">
        <span className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <CalendarCheck className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-foreground">Booked</p>
          <p className="text-[10px] text-muted-foreground truncate">Wednesday, 10:30 AM</p>
        </div>
      </div>
      <div className="rounded-xl border border-border/80 bg-background p-3 shadow-[var(--shadow-craft)]">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold text-foreground">Invoice</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[9px] font-semibold">
            <CheckCircle2 className="h-2.5 w-2.5" /> Paid
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1.5">
          <span className="text-[10px] font-semibold text-primary">Total</span>
          <span className="text-xs font-extrabold text-foreground">$230</span>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { num: 1, title: "Tell us the job", desc: "Say what you need and where. It takes about a minute and it's free.", Mockup: JobFormMockup },
  { num: 2, title: "Get a quote from a local pro", desc: "The pro sends a written estimate with the price. Approve it in one tap.", Mockup: EstimateMockup },
  { num: 3, title: "Book it and pay online", desc: "Pick a time that works, then pay from the invoice link the pro sends you.", Mockup: BookAndPayMockup },
] as const;

/** How it works for customers, in the same soft blue panel style as the homepage. */
export default function CustomerHowItWorks() {
  return (
    <section id="how-it-works" className="py-16 md:py-24 scroll-mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="text-center mb-10 md:mb-14">
          <h2 className="text-display text-3xl md:text-4xl mb-3">How it works</h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">Three steps from "I need someone" to done.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {STEPS.map(({ num, title, desc, Mockup }) => (
            <div key={num} className="flex flex-col">
              <div
                className="relative aspect-[410/292] w-full rounded-[16px] md:rounded-[24px] border border-primary/15 p-4 flex items-center justify-center mb-5 overflow-hidden"
                style={{ background: "var(--panel-blue-gradient)" }}
                aria-hidden="true"
              >
                <Example />
                <Mockup />
              </div>
              <span className="h-7 w-7 rounded-[8px] border border-border bg-background text-xs font-semibold text-foreground inline-flex items-center justify-center mb-3">{num}</span>
              <h3 className="text-xl leading-snug font-medium text-foreground mb-2">{title}</h3>
              <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

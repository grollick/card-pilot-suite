import { motion, useReducedMotion } from "framer-motion";
import { MapPin, Radio } from "lucide-react";
import ExampleRating from "@/modules/landing/components/ExampleRating";
import { Sequence } from "@/modules/landing/components/HowItWorksSteps";
import { CustomerNotification } from "./CustomerHowItWorks";

export default function CustomerHeroVisual() {
  const reduced = !!useReducedMotion();
  const floatIn = (index: number) => ({
    initial: reduced ? false as const : { opacity: 0, y: 20, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: reduced ? 0 : 0.6, delay: reduced ? 0 : index * 0.16 },
  });
  const bob = (index: number) => ({
    animate: reduced ? { y: 0 } : { y: [0, -5, 0] },
    transition: { duration: reduced ? 0 : 5 + index, repeat: reduced ? 0 : Infinity, ease: "easeInOut" as const, delay: reduced ? 0 : 1 + index * 0.2 },
  });
  return <div role="img" aria-label="Example customer journey: Mike Reynolds, General Contractor, example rating 4.9, quote received, booking confirmed Wednesday 10:30, invoice paid $110" className="relative w-full max-w-[500px] mx-auto rounded-[32px] border border-primary/15 p-5 sm:p-8 lg:p-7 shadow-[var(--shadow-craft)]" style={{ background: "var(--panel-blue-gradient)" }}>
    <span className="inline-flex rounded-full border border-primary/20 bg-background/90 px-3 py-1 text-[11px] font-semibold text-primary mb-5">Example</span>
    <div aria-hidden="true" className="relative pb-2">
      <motion.div {...floatIn(0)} className="w-[90%] max-w-[320px]">
        <motion.div {...bob(0)} className="rounded-2xl border border-border bg-background p-4 sm:p-5 shadow-[var(--shadow-craft)]">
          <div className="flex items-center justify-between gap-2 mb-3"><span className="h-12 w-12 rounded-xl bg-primary text-primary-foreground inline-flex items-center justify-center font-bold">MR</span><span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary"><Radio className="h-3 w-3" /> On duty</span></div>
          <p className="font-bold text-foreground">Mike Reynolds</p><p className="text-xs text-muted-foreground mt-0.5">General Contractor</p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground mt-2"><MapPin className="h-3 w-3" /> Near you</p>
          <div className="flex items-center gap-2 mt-3"><ExampleRating rating={4.9} starClassName="h-3 w-3" /><span className="text-xs text-muted-foreground">4.9 · Example</span></div>
          <span className="mt-4 flex justify-center rounded-lg bg-primary py-2 text-xs font-semibold text-primary-foreground">Request quote</span>
        </motion.div>
      </motion.div>
      <Sequence.Provider value={{ active: true, reduced, delay: 0 }}>
        <motion.div {...floatIn(1)} className="relative ml-auto -mt-7 w-[82%] max-w-[265px]"><motion.div {...bob(1)}><CustomerNotification kind="quote" /></motion.div></motion.div>
        <motion.div {...floatIn(2)} className="relative mt-3 w-[85%] max-w-[270px]"><motion.div {...bob(2)}><CustomerNotification kind="booking" /></motion.div></motion.div>
        <motion.div {...floatIn(3)} className="relative ml-auto mt-3 w-[75%] max-w-[235px]"><motion.div {...bob(3)}><CustomerNotification kind="paid" /></motion.div></motion.div>
      </Sequence.Provider>
    </div>
  </div>;
}

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone, MessageSquare, Calendar, MapPin, ChevronRight,
  Bell, UserPlus, CheckCircle2, Star, Scissors, Dumbbell, Home, FileText, DollarSign, CreditCard, Zap, Clock, Navigation, Car,
} from "lucide-react";
import ExampleRating from "@/modules/landing/components/ExampleRating";

/* ── Lazy image loader — only loads assets for current + next persona ── */
const imageModules: Record<string, () => Promise<{ default: string }>> = {
  "mike-avatar": () => import("@/assets/demo/mike-reynolds.jpg"),
  "mike-cover": () => import("@/assets/demo/project-kitchen.jpg"),
  "marcus-avatar": () => import("@/assets/demo/marcus-cole.jpg"),
  "marcus-cover": () => import("@/assets/demo/cover-barbershop.jpg"),
  "sarah-avatar": () => import("@/assets/demo/sarah-chen.jpg"),
  "sarah-cover": () => import("@/assets/demo/cover-realtor.jpg"),
  "jessica-avatar": () => import("@/assets/demo/jessica-martinez.jpg"),
  "jessica-cover": () => import("@/assets/demo/cover-trainer.jpg"),
  "tanya-avatar": () => import("@/assets/demo/tanya-brooks.jpg"),
  "tanya-cover": () => import("@/assets/demo/cover-hairstylist.jpg"),
  "david-avatar": () => import("@/assets/demo/david-nguyen-navy.jpg"),
  "david-cover": () => import("@/assets/demo/cover-hardscape.jpg"),
  "ryan-avatar": () => import("@/assets/demo/ryan-carter.jpg"),
  "ryan-cover": () => import("@/assets/demo/cover-cardealership.jpg"),
};

const imageCache = new Map<string, string>();

async function preloadImages(keys: string[]) {
  await Promise.all(
    keys.map(async (k) => {
      if (imageCache.has(k)) return;
      const mod = await imageModules[k]?.();
      if (mod) imageCache.set(k, mod.default);
    })
  );
}

/* ── Persona definitions ── */
interface Persona {
  name: string;
  company: string;
  /** Example rating shown on the card (illustrative). */
  rating: number;
  tagline: string;
  city: string;
  avatarKey: string;
  coverKey: string;
  accentHsl: string;
  services: { name: string; price: string }[];
  cta: string;
  stages: { key: string; duration: number }[];
}

const PERSONAS: Persona[] = [
  {
    name: "Mike Reynolds",
    rating: 4.9,
    company: "Reynolds Construction",
    tagline: "Quality builds. On time. On budget.",
    city: "Toronto, ON",
    avatarKey: "mike-avatar",
    coverKey: "mike-cover",
    accentHsl: "25, 95%, 53%",
    services: [
      { name: "Kitchen Remodel", price: "$15,000+" },
      { name: "Bathroom Renovation", price: "$8,000+" },
      { name: "Deck & Patio Build", price: "$5,000+" },
    ],
    cta: "📋 Get Free Estimate",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "form", duration: 1800 },
      { key: "submitted", duration: 1200 },
      { key: "crm", duration: 2600 },
    ],
  },
  {
    name: "Marcus Cole",
    rating: 4.8,
    company: "Fresh Cuts Studio",
    tagline: "Sharp looks. Sharp confidence.",
    city: "Vancouver, BC",
    avatarKey: "marcus-avatar",
    coverKey: "marcus-cover",
    accentHsl: "262, 83%, 58%",
    services: [
      { name: "Classic Haircut", price: "$35" },
      { name: "Skin Fade", price: "$45" },
      { name: "Beard Trim & Shape", price: "$20" },
    ],
    cta: "✂️ Book Appointment",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "booking", duration: 2200 },
      { key: "booked", duration: 1400 },
    ],
  },
  {
    name: "Sarah Chen",
    rating: 4.9,
    company: "Chen Realty Group",
    tagline: "Your home journey starts here.",
    city: "San Diego, CA",
    avatarKey: "sarah-avatar",
    coverKey: "sarah-cover",
    accentHsl: "234, 80%, 58%",
    services: [
      { name: "Home Buying Consultation", price: "Free" },
      { name: "Listing & Market Analysis", price: "Free" },
      { name: "Investment Advisory", price: "Custom" },
    ],
    cta: "🏡 Get Home Valuation",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "estimate", duration: 2600 },
      { key: "estimate-approved", duration: 2000 },
    ],
  },
  {
    name: "Jessica Martinez",
    rating: 4.7,
    company: "FitLife Coaching",
    tagline: "Stronger every day.",
    city: "Montreal, QC",
    avatarKey: "jessica-avatar",
    coverKey: "jessica-cover",
    accentHsl: "199, 89%, 48%",
    services: [
      { name: "1-on-1 Training", price: "$85/ses" },
      { name: "Group Fitness Class", price: "$25" },
      { name: "Nutrition Coaching", price: "$200/mo" },
    ],
    cta: "💪 Book Free Trial",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "form", duration: 1800 },
      { key: "submitted", duration: 1200 },
      { key: "crm", duration: 2600 },
    ],
  },
  {
    name: "Tanya Brooks",
    rating: 4.8,
    company: "Glow Hair Studio",
    tagline: "Your best hair day, every day.",
    city: "Austin, TX",
    avatarKey: "tanya-avatar",
    coverKey: "tanya-cover",
    accentHsl: "330, 70%, 55%",
    services: [
      { name: "Cut & Style", price: "$65" },
      { name: "Color & Highlights", price: "$120+" },
      { name: "Blowout", price: "$45" },
    ],
    cta: "💇‍♀️ Book Appointment",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "invoice", duration: 3200 },
      { key: "paid", duration: 1600 },
    ],
  },
  {
    name: "David Nguyen",
    rating: 4.7,
    company: "Nguyen Landscaping",
    tagline: "Patios, walls and yards done right.",
    city: "Denver, CO",
    avatarKey: "david-avatar",
    coverKey: "david-cover",
    accentHsl: "224, 64%, 40%",
    services: [
      { name: "Lawn Care Package", price: "$150/mo" },
      { name: "Landscape Design", price: "$2,500+" },
      { name: "Seasonal Cleanup", price: "$250" },
    ],
    cta: "🧱 Get Free Quote",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "job-request", duration: 3400 },
      { key: "job-accepted", duration: 1800 },
    ],
  },
  {
    name: "Ryan Carter",
    rating: 4.8,
    company: "Carter Auto Group",
    tagline: "Your dream ride awaits.",
    city: "Miami, FL",
    avatarKey: "ryan-avatar",
    coverKey: "ryan-cover",
    accentHsl: "215, 80%, 50%",
    services: [
      { name: "New Vehicles", price: "From $28K" },
      { name: "Certified Pre-Owned", price: "From $15K" },
      { name: "Trade-In Appraisal", price: "Free" },
    ],
    cta: "🚗 Book Test Drive",
    stages: [
      { key: "idle", duration: 2200 },
      { key: "tap", duration: 800 },
      { key: "test-drive-form", duration: 2400 },
      { key: "test-drive-booked", duration: 2000 },
    ],
  },
];

/** The example estimate the customer approves on the phone; the dashboard mock-up shows the same one. */
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

function withTotals<T extends { items: { name: string; price: number }[]; taxPercent: number }>(doc: T) {
  const subtotal = doc.items.reduce((sum, i) => sum + i.price, 0);
  const tax = Math.round(subtotal * doc.taxPercent) / 100;
  return { ...doc, subtotal, tax, total: subtotal + tax, amount: usd(subtotal + tax) };
}

export const ESTIMATE_EXAMPLE = withTotals({
  number: "EST-1042",
  customer: "Kim L.",
  title: "Listing prep & staging",
  items: [
    { name: "Listing prep", price: 600 },
    { name: "Home staging", price: 900 },
    { name: "Photo day", price: 200 },
  ],
  taxPercent: 8,
});

/** The example invoice the customer pays on the phone; the dashboard mock-up shows the same one. */
export const INVOICE_EXAMPLE = withTotals({
  number: "INV-0087",
  customer: "Mia S.",
  items: [
    { name: "Cut & Style", price: 65 },
    { name: "Blowout", price: 45 },
  ],
  taxPercent: 0,
});

/** The example marketplace job on the phone; the dashboard mock-up shows the same one. */
export const MARKETPLACE_EXAMPLE = {
  title: "Backyard Redesign",
  distance: "1.2 mi away",
  note: "Looking for a landscaper to redesign my backyard — new sod, flower beds, and a stone path.",
  budget: "$2k–$4k budget",
  quote: "$3,200",
  customer: "Jordan B.",
};

/** Business and stage order of each example, for mock-ups that follow the phone. */
export const HERO_PERSONAS = PERSONAS.map(({ name, company, rating, accentHsl, stages }) => ({ name, company, rating, accentHsl, stages: stages.map((s) => s.key) }));

/** What the phone is showing right now: which example business, and which step of its story. */
export interface HeroMoment {
  personaIndex: number;
  stage: string;
}

/* ── Component ── */
export default function HeroPhoneAnimation({ onMoment }: { onMoment?: (moment: HeroMoment) => void } = {}) {
  const [personaIdx, setPersonaIdx] = useState(0);
  const [stageIdx, setStageIdx] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [loadedImages, setLoadedImages] = useState<Record<string, string>>({});

  const persona = PERSONAS[personaIdx];
  const stage = persona.stages[stageIdx].key;

  // Tell a listener (the hero dashboard mock-up) each time the phone reaches a new step.
  const onMomentRef = useRef(onMoment);
  onMomentRef.current = onMoment;
  useEffect(() => {
    onMomentRef.current?.({ personaIndex: personaIdx, stage });
  }, [personaIdx, stage]);

  // Preload current + next persona images
  useEffect(() => {
    const current = PERSONAS[personaIdx];
    const next = PERSONAS[(personaIdx + 1) % PERSONAS.length];
    const keys = [current.avatarKey, current.coverKey, next.avatarKey, next.coverKey];
    preloadImages(keys).then(() => {
      const updated: Record<string, string> = {};
      for (const k of keys) {
        const v = imageCache.get(k);
        if (v) updated[k] = v;
      }
      setLoadedImages((prev) => ({ ...prev, ...updated }));
    });
  }, [personaIdx]);

  const advanceToNextPersona = useCallback(() => {
    setTransitioning(true);
    setTimeout(() => {
      setPersonaIdx((i) => (i + 1) % PERSONAS.length);
      setStageIdx(0);
      setTransitioning(false);
    }, 500);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = stageIdx + 1;
      if (next < persona.stages.length) {
        setStageIdx(next);
      } else {
        advanceToNextPersona();
      }
    }, persona.stages[stageIdx].duration);
    return () => clearTimeout(timer);
  }, [stageIdx, personaIdx, persona, advanceToNextPersona]);

  const accentColor = `hsl(${persona.accentHsl})`;
  const avatarSrc = loadedImages[persona.avatarKey] || "";
  const coverSrc = loadedImages[persona.coverKey] || "";

  return (
    <div className="w-full max-w-[300px] mx-auto">
      {/* Phone frame */}
      <div className="rounded-[2.5rem] border-2 border-border bg-card shadow-2xl overflow-hidden relative">
        {/* Notch */}
        <div className="flex justify-center pt-2.5 pb-1 bg-card">
          <div className="w-20 h-4 bg-foreground/10 rounded-full" />
        </div>

        {/* Screen */}
        <div className="bg-background min-h-[420px] relative overflow-hidden">
          <AnimatePresence mode="wait">
            {!transitioning && (
              <motion.div
                key={personaIdx}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.4 }}
              >
                {/* Card content — dims during overlay stages */}
                <motion.div
                  animate={{ opacity: ["crm", "job-request", "job-accepted", "test-drive-booked"].includes(stage) ? 0.15 : 1 }}
                  transition={{ duration: 0.4 }}
                >
                  {/* Cover photo */}
                  <div className="h-24 relative">
                    <div className="absolute inset-0 overflow-hidden">
                      {coverSrc && <img src={coverSrc} alt={`Example cover photo for ${persona.name}`} className="h-full w-full object-cover" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-transparent" />
                    </div>
                    <div className="absolute -bottom-6 left-4">
                      <div className="h-12 w-12 rounded-full overflow-hidden ring-[3px] ring-card shadow-lg">
                        {avatarSrc && <img src={avatarSrc} alt={persona.name} className="h-full w-full object-cover" />}
                      </div>
                    </div>
                    <div className="absolute top-2 right-3 flex items-center gap-2">
                      <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/85 px-2.5 py-1 shadow-lg backdrop-blur-md">
                        <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-foreground/60" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary-foreground" />
                          </span>
                        </span>
                        <span className="flex flex-col leading-none">
                          <span className="text-[7px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Live now</span>
                          <span className="text-[10px] font-bold text-foreground">On Duty</span>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/85 px-2.5 py-1 shadow-lg backdrop-blur-md">
                        <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/15">
                          <CheckCircle2 className="h-3 w-3" />
                          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full border border-border bg-background text-[6px] font-bold text-primary">✓</span>
                        </span>
                        <span className="flex flex-col leading-none">
                          <span className="text-[7px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Trusted</span>
                          <span className="text-[10px] font-bold text-foreground">Verified</span>
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Identity */}
                  <div className="px-4 mt-8 space-y-0.5">
                    <h3 className="text-sm font-bold text-foreground">{persona.name}</h3>
                    <p className="text-[11px] text-muted-foreground font-medium">{persona.company}</p>
                    <p className="text-[10px] font-medium" style={{ color: accentColor }}>{persona.tagline}</p>
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                        <MapPin className="h-2.5 w-2.5" /> {persona.city}
                      </p>
                      <div className="flex items-center gap-0.5">
                        <ExampleRating rating={persona.rating} starClassName="h-2.5 w-2.5" />
                        <span className="text-[9px] text-muted-foreground ml-0.5">{persona.rating.toFixed(1)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="grid grid-cols-3 gap-1.5 px-4 mt-3">
                    {[
                      { icon: Phone, label: "Call", color: "hsl(var(--primary))" },
                      { icon: MessageSquare, label: "Text", color: "hsl(217,91%,60%)" },
                      { icon: Calendar, label: "Book", color: "hsl(25,95%,53%)" },
                    ].map(({ icon: Icon, label, color }) => (
                      <div key={label} className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-medium bg-card border border-border">
                        <Icon className="h-3 w-3" style={{ color }} />
                        {label}
                      </div>
                    ))}
                  </div>

                  {/* Services */}
                  <div className="px-4 mt-3 space-y-1">
                    {persona.services.map((s) => (
                      <div key={s.name} className="flex items-center justify-between py-1.5 text-[10px] border-b border-border/40 last:border-0">
                        <span className="flex items-center gap-1 text-foreground">
                          <CheckCircle2 className="h-2.5 w-2.5 text-primary" />
                          {s.name}
                        </span>
                        <span className="text-muted-foreground font-medium">{s.price}</span>
                      </div>
                    ))}
                  </div>

                  {/* CTA button */}
                  <div className="px-4 mt-3">
                    <motion.div
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-semibold text-white relative overflow-hidden"
                      style={{ backgroundColor: accentColor }}
                      animate={stage === "tap" ? { scale: [1, 0.95, 1], transition: { duration: 0.3 } } : {}}
                    >
                      <AnimatePresence>
                        {stage === "tap" && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0.4 }}
                            animate={{ scale: 3, opacity: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.6 }}
                            className="absolute h-8 w-8 rounded-full bg-white/30"
                          />
                        )}
                      </AnimatePresence>
                      {persona.cta}
                    </motion.div>
                  </div>
                </motion.div>

                {/* Tap cursor */}
                <AnimatePresence>
                  {stage === "tap" && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.5, y: -20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="absolute bottom-[78px] left-1/2 -translate-x-1/2 z-10"
                    >
                      <div className="h-8 w-8 rounded-full bg-foreground/20 backdrop-blur-sm border-2 border-foreground/30 flex items-center justify-center">
                        <div className="h-2 w-2 rounded-full bg-foreground/60" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Quote/Contact Form overlay (Contractor & Trainer) ── */}
                <AnimatePresence>
                  {(stage === "form" || stage === "submitted") && (
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="absolute inset-x-0 bottom-0 bg-card border-t border-border rounded-t-2xl p-4 z-20 shadow-xl"
                    >
                      <div className="w-8 h-1 rounded-full bg-border mx-auto mb-3" />
                      {stage === "form" ? (
                        <div className="space-y-2.5">
                          <p className="text-xs font-bold text-foreground">
                            {personaIdx === 3 ? "Book a Free Session" : "Request a Quote"}
                          </p>
                          <motion.div initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 0.8, delay: 0.2 }} className="h-8 rounded-lg bg-muted border border-border overflow-hidden">
                            <div className="px-2.5 py-1.5 text-[10px] text-foreground whitespace-nowrap">
                              {personaIdx === 3 ? "Alex Turner" : "Sarah Williams"}
                            </div>
                          </motion.div>
                          <motion.div initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 0.6, delay: 0.6 }} className="h-8 rounded-lg bg-muted border border-border overflow-hidden">
                            <div className="px-2.5 py-1.5 text-[10px] text-foreground whitespace-nowrap">
                              {personaIdx === 3 ? "alex@gmail.com" : "sarah@email.com"}
                            </div>
                          </motion.div>
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="w-full rounded-xl py-2 text-[10px] font-semibold text-white text-center" style={{ backgroundColor: accentColor }}>
                            Submit Request →
                          </motion.div>
                        </div>
                      ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-3">
                          <div className="h-10 w-10 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-2">
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                          </div>
                          <p className="text-xs font-bold text-foreground">
                            {personaIdx === 3 ? "Session Booked!" : "Quote Requested!"}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">We'll get back to you shortly</p>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Booking overlay (Barber) ── */}
                <AnimatePresence>
                  {(stage === "booking" || stage === "booked") && (
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="absolute inset-x-0 bottom-0 bg-card border-t border-border rounded-t-2xl p-4 z-20 shadow-xl"
                    >
                      <div className="w-8 h-1 rounded-full bg-border mx-auto mb-3" />
                      {stage === "booking" ? (
                        <div className="space-y-2.5">
                          <p className="text-xs font-bold text-foreground">Pick a Time</p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {["9:00 AM", "10:30 AM", "2:00 PM"].map((t, i) => (
                              <motion.div
                                key={t}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 + i * 0.2 }}
                                className={`text-center py-2 rounded-lg text-[10px] font-medium border ${i === 1 ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground"}`}
                              >
                                {t}
                              </motion.div>
                            ))}
                          </div>
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 1.2 }}
                            className="w-full rounded-xl py-2 text-[10px] font-semibold text-white text-center"
                            style={{ backgroundColor: accentColor }}
                          >
                            Confirm Booking →
                          </motion.div>
                        </div>
                      ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-3">
                          <div className="h-10 w-10 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-2">
                            <Calendar className="h-5 w-5 text-primary" />
                          </div>
                          <p className="text-xs font-bold text-foreground">Appointment Booked!</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Today · 10:30 AM</p>
                          <p className="text-[9px] text-muted-foreground">Skin Fade · $45</p>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Estimate overlay (Realtor): the customer approves an estimate ── */}
                <AnimatePresence>
                  {(stage === "estimate" || stage === "estimate-approved") && (
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="absolute inset-x-0 bottom-0 bg-card border-t border-border rounded-t-2xl p-4 z-20 shadow-xl"
                    >
                      <div className="w-8 h-1 rounded-full bg-border mx-auto mb-3" />
                      {stage === "estimate" ? (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5" style={{ color: accentColor }} />
                              Estimate
                            </p>
                            <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-warning/10 text-warning">
                              Awaiting approval
                            </span>
                          </div>
                          <div className="space-y-1.5 border border-border rounded-lg p-2.5">
                            {ESTIMATE_EXAMPLE.items.map((item, i) => (
                              <motion.div
                                key={item.name}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.2 + i * 0.12 }}
                                className="flex items-center justify-between text-[10px]"
                              >
                                <span className="text-foreground">{item.name}</span>
                                <span className="text-muted-foreground font-medium">{usd(item.price)}</span>
                              </motion.div>
                            ))}
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-muted-foreground">Tax ({ESTIMATE_EXAMPLE.taxPercent}%)</span>
                              <span className="text-muted-foreground font-medium">{usd(ESTIMATE_EXAMPLE.tax)}</span>
                            </div>
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: 0.6 }}
                              className="border-t border-border pt-1.5 flex items-center justify-between text-[10px] font-bold"
                            >
                              <span className="text-foreground">Total</span>
                              <span className="text-foreground">{ESTIMATE_EXAMPLE.amount}</span>
                            </motion.div>
                          </div>
                          <motion.div
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0, scale: [1, 1, 0.95, 1] }}
                            transition={{ delay: 1, scale: { delay: 1.9, duration: 0.3 } }}
                            className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: accentColor }}
                          >
                            <CheckCircle2 className="h-3 w-3" /> Approve
                          </motion.div>
                        </div>
                      ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-3">
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: [0, 1.2, 1] }}
                            transition={{ duration: 0.5, times: [0, 0.6, 1] }}
                            className="h-10 w-10 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-2"
                          >
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                          </motion.div>
                          <p className="text-xs font-bold text-foreground">Estimate approved · {ESTIMATE_EXAMPLE.amount}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{ESTIMATE_EXAMPLE.title}</p>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── CRM overlay (Contractor & Trainer) ── */}
                <AnimatePresence>
                  {stage === "crm" && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.4 }}
                      className="absolute inset-0 z-30 flex flex-col items-center justify-center px-5"
                    >
                      <motion.div
                        initial={{ y: -30, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.2, type: "spring", damping: 15 }}
                        className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-5"
                      >
                        <Bell className="h-3.5 w-3.5 text-primary" />
                        <span className="text-xs font-semibold text-primary">New Lead!</span>
                      </motion.div>

                      <motion.div
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.5 }}
                        className="w-full rounded-2xl border border-border bg-card p-4 shadow-xl"
                      >
                        <div className="flex items-center gap-3 mb-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <UserPlus className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              {personaIdx === 3 ? "Alex Turner" : "Sarah Williams"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {personaIdx === 3 ? "alex@gmail.com" : "sarah@email.com"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            {personaIdx === 3 ? "Free Trial" : "Quote Request"}
                          </span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-warning/10 text-warning">
                            New Lead
                          </span>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                          Added to your CRM automatically
                        </div>
                      </motion.div>

                      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="text-[10px] text-muted-foreground mt-4 text-center">
                        Zero effort. Every lead captured.
                      </motion.p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Invoice overlay (Hairstylist & Landscaper) ── */}
                <AnimatePresence>
                  {(stage === "invoice" || stage === "paid") && (
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="absolute inset-x-0 bottom-0 bg-card border-t border-border rounded-t-2xl p-4 z-20 shadow-xl"
                    >
                      <div className="w-8 h-1 rounded-full bg-border mx-auto mb-3" />
                      {stage === "invoice" ? (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5" style={{ color: accentColor }} />
                              Invoice
                            </p>
                            <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-warning/10 text-warning">
                              Due Today
                            </span>
                          </div>

                          {/* Line items */}
                          <div className="space-y-1.5 border border-border rounded-lg p-2.5">
                            {INVOICE_EXAMPLE.items.map((s, i) => (
                              <motion.div
                                key={s.name}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.3 + i * 0.2 }}
                                className="flex items-center justify-between text-[10px]"
                              >
                                <span className="text-foreground">{s.name}</span>
                                <span className="text-muted-foreground font-medium">{usd(s.price)}</span>
                              </motion.div>
                            ))}
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: 0.8 }}
                              className="border-t border-border pt-1.5 flex items-center justify-between text-[10px] font-bold"
                            >
                              <span className="text-foreground">Total</span>
                              <span className="text-foreground">{INVOICE_EXAMPLE.amount}</span>
                            </motion.div>
                          </div>

                          {/* Pay button */}
                          <motion.div
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.2 }}
                            className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: accentColor }}
                          >
                            <CreditCard className="h-3 w-3" /> Pay Now
                          </motion.div>

                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ delay: 1.6, duration: 1.4, ease: "easeInOut" }}
                            className="h-1 rounded-full origin-left"
                            style={{ backgroundColor: accentColor, opacity: 0.3 }}
                          />
                        </div>
                      ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-3">
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: [0, 1.2, 1] }}
                            transition={{ duration: 0.5, times: [0, 0.6, 1] }}
                            className="h-10 w-10 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-2"
                          >
                            <DollarSign className="h-5 w-5 text-primary" />
                          </motion.div>
                          <p className="text-xs font-bold text-foreground">Payment Received!</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{INVOICE_EXAMPLE.amount} · Customer marked it paid</p>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Marketplace Job Request overlay (Landscaper) ── */}
                <AnimatePresence>
                  {(stage === "job-request" || stage === "job-accepted") && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.4 }}
                      className="absolute inset-0 z-30 flex flex-col items-center justify-center px-5"
                    >
                      {stage === "job-request" ? (
                        <>
                          {/* Incoming alert */}
                          <motion.div
                            initial={{ y: -40, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ type: "spring", damping: 12, stiffness: 200 }}
                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4"
                          >
                            <Zap className="h-3.5 w-3.5 text-primary" />
                            <span className="text-xs font-semibold text-primary">New Job Request!</span>
                          </motion.div>

                          {/* Request card */}
                          <motion.div
                            initial={{ y: 20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.4 }}
                            className="w-full rounded-2xl border border-border bg-card p-4 shadow-xl"
                          >
                            <div className="flex items-center gap-2 mb-2.5">
                              <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center">
                                <Navigation className="h-3.5 w-3.5 text-accent" />
                              </div>
                              <div>
                                <p className="text-[11px] font-bold text-foreground">Marketplace Match</p>
                                <p className="text-[9px] text-muted-foreground">{MARKETPLACE_EXAMPLE.distance} · Just now</p>
                              </div>
                            </div>

                            <div className="rounded-lg border border-border bg-background p-2.5 mb-3">
                              <p className="text-[10px] font-semibold text-foreground mb-1">{MARKETPLACE_EXAMPLE.title}</p>
                              <p className="text-[9px] text-muted-foreground leading-relaxed">
                                "{MARKETPLACE_EXAMPLE.note}"
                              </p>
                              <div className="flex items-center gap-2 mt-1.5 mb-0.5">
                                <span className="text-[8px] font-medium px-1.5 py-0.5 rounded-full bg-primary/10 text-primary flex items-center gap-0.5">
                                  <Clock className="h-2 w-2" /> ASAP
                                </span>
                                <span className="text-[8px] font-medium px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                                  {MARKETPLACE_EXAMPLE.budget}
                                </span>
                              </div>
                            </div>

                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: 1.4 }}
                              className="grid grid-cols-2 gap-2"
                            >
                              <div className="rounded-xl py-2 text-[10px] font-semibold text-center border border-border text-muted-foreground">
                                Pass
                              </div>
                              <div
                                className="rounded-xl py-2 text-[10px] font-semibold text-white text-center"
                                style={{ backgroundColor: accentColor }}
                              >
                                Accept & Quote →
                              </div>
                            </motion.div>
                          </motion.div>

                          <motion.p
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 2.0 }}
                            className="text-[10px] text-muted-foreground mt-3 text-center"
                          >
                            Matched by location, skills & rating
                          </motion.p>
                        </>
                      ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full">
                          <div className="w-full rounded-2xl border border-border bg-card p-5 shadow-xl text-center">
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: [0, 1.3, 1] }}
                              transition={{ duration: 0.5, times: [0, 0.6, 1] }}
                              className="h-12 w-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-3"
                            >
                              <CheckCircle2 className="h-6 w-6 text-primary" />
                            </motion.div>
                            <p className="text-sm font-bold text-foreground">Job Accepted!</p>
                            <p className="text-[10px] text-muted-foreground mt-1">{MARKETPLACE_EXAMPLE.title} · Est. {MARKETPLACE_EXAMPLE.quote}</p>
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: 0.5 }}
                              className="mt-3 flex items-center justify-center gap-1.5 text-[9px] text-primary font-medium"
                            >
                              <UserPlus className="h-3 w-3" />
                              Client added to your CRM
                            </motion.div>
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Test Drive overlay (Car Sales) ── */}
                <AnimatePresence>
                  {(stage === "test-drive-form" || stage === "test-drive-booked") && (
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      className="absolute inset-x-0 bottom-0 bg-card border-t border-border rounded-t-2xl p-4 z-20 shadow-xl"
                    >
                      <div className="w-8 h-1 rounded-full bg-border mx-auto mb-3" />
                      {stage === "test-drive-form" ? (
                        <div className="space-y-2.5">
                          <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                            <Car className="h-3.5 w-3.5" style={{ color: accentColor }} />
                            Schedule Test Drive
                          </p>

                          {/* Vehicle selection */}
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="rounded-lg border border-border bg-background p-2.5"
                          >
                            <p className="text-[10px] font-semibold text-foreground">2025 Sport Sedan</p>
                            <p className="text-[9px] text-muted-foreground">Pearl White · All-Wheel Drive</p>
                          </motion.div>

                          {/* Time slots */}
                          <div className="grid grid-cols-3 gap-1.5">
                            {["10:00 AM", "2:00 PM", "4:30 PM"].map((t, i) => (
                              <motion.div
                                key={t}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.5 + i * 0.15 }}
                                className={`text-center py-1.5 rounded-lg text-[9px] font-medium border ${i === 1 ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground"}`}
                              >
                                {t}
                              </motion.div>
                            ))}
                          </div>

                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 1.2 }}
                            className="w-full rounded-xl py-2 text-[10px] font-semibold text-white text-center"
                            style={{ backgroundColor: accentColor }}
                          >
                            Confirm Test Drive →
                          </motion.div>
                        </div>
                      ) : (
                        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-3">
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: [0, 1.2, 1] }}
                            transition={{ duration: 0.5, times: [0, 0.6, 1] }}
                            className="h-10 w-10 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-2"
                          >
                            <Car className="h-5 w-5 text-primary" />
                          </motion.div>
                          <p className="text-xs font-bold text-foreground">Test Drive Booked! 🎉</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Today · 2:00 PM</p>
                          <p className="text-[9px] text-muted-foreground">2025 Sport Sedan · Pearl White</p>
                          <motion.p
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.5 }}
                            className="text-[9px] text-primary font-medium mt-1.5"
                          >
                            ✓ Confirmation emailed
                          </motion.p>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Home indicator */}
        <div className="flex justify-center py-2 bg-card">
          <div className="w-28 h-1 bg-foreground/15 rounded-full" />
        </div>
      </div>

      {/* Persona dots */}
      <div className="flex items-center justify-center gap-2 mt-4">
        {PERSONAS.map((p, i) => (
          <div
            key={p.name}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === personaIdx ? "w-6 bg-primary" : "w-1.5 bg-border"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

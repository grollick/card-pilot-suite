/**
 * Motion for the card editor: the stage tilt, the edit glow, the score ring,
 * the saved check and the one-time "card complete" burst.
 * Everything here shows its final state when the visitor asks for less motion.
 */
import { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { animate, motion, PresenceContext, useIsPresent, useReducedMotion, useSpring } from "framer-motion";
import {
  User, Info, Wrench, Star, Image, Calendar, Phone, Share2, Folder, Calculator,
  FileText, Megaphone, MapPin, Play, LayoutGrid, type LucideIcon,
} from "lucide-react";

/* ── Section icons ── */
const SECTION_ICONS: Record<string, LucideIcon> = {
  hero: User, about: Info, services: Wrench, testimonials: Star, gallery: Image,
  booking: Calendar, contact: Phone, social: Share2, projects: Folder,
  quote_calculator: Calculator, quote_request: FileText,
  lead_form: FileText, promo: Megaphone, offer_banner: Megaphone, map: MapPin, video_intro: Play,
};

/** The icon for a section, including a duplicated one ("about_copy_123"). */
export function sectionIconFor(id: string): LucideIcon {
  return SECTION_ICONS[id.replace(/_copy_\d+$/, "")] ?? LayoutGrid;
}

export function SectionIconTile({ id, enabled = true, large = false }: { id: string; enabled?: boolean; large?: boolean }) {
  const Icon = sectionIconFor(id);
  return (
    <span
      aria-hidden
      data-section-icon={enabled ? "on" : "off"}
      className={`flex shrink-0 items-center justify-center rounded-lg transition-colors ${large ? "h-8 w-8" : "h-6 w-6"} ${
        enabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground/60"
      }`}
    >
      <Icon className={large ? "h-4 w-4" : "h-3.5 w-3.5"} />
    </span>
  );
}

/* ── Desktop: the phone frame leans a little toward the mouse ── */
const MAX_TILT = 3;

export function TiltFrame({ disabled = false, children }: { disabled?: boolean; children: React.ReactNode }) {
  const calm = useReducedMotion();
  const off = disabled || !!calm;
  const rotateX = useSpring(0, { stiffness: 170, damping: 14, mass: 0.6 });
  const rotateY = useSpring(0, { stiffness: 170, damping: 14, mass: 0.6 });

  useEffect(() => {
    if (off) { rotateX.set(0); rotateY.set(0); }
  }, [off, rotateX, rotateY]);

  const flat = () => { rotateX.set(0); rotateY.set(0); };
  const lean = (e: React.PointerEvent<HTMLDivElement>) => {
    // Mouse only: never on touch or pen.
    if (off || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
    rotateY.set(nx * MAX_TILT);
    rotateX.set(-ny * MAX_TILT);
  };

  return (
    <div data-tilt-frame onPointerMove={lean} onPointerLeave={flat} style={{ perspective: 1400 }}>
      <motion.div style={{ rotateX, rotateY }}>{children}</motion.div>
    </div>
  );
}

/* ── The card glows where an edit landed ── */
const RECENT_INPUT_MS = 4000;

/**
 * Give it one text signature per part of the card. After the pro pauses typing,
 * it names the part that changed, once per pause. Changes nobody typed or clicked
 * (the card loading, a save coming back) do not count.
 */
export function useEditGlow(signatures: Record<string, string>, delay = 420) {
  const calm = useReducedMotion();
  const key = JSON.stringify(signatures);
  const latest = useRef(signatures);
  latest.current = signatures;
  const prev = useRef<Record<string, string> | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<number>();
  const lastInput = useRef(0);
  const [glow, setGlow] = useState<{ id: string; n: number } | null>(null);

  useEffect(() => {
    const mark = () => { lastInput.current = Date.now(); };
    const events = ["keydown", "pointerdown", "input"] as const;
    events.forEach((ev) => window.addEventListener(ev, mark, true));
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, mark, true));
      window.clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    const before = prev.current;
    const now = latest.current;
    prev.current = now;
    if (!before || calm) return;
    // A part that was just switched on unfolds instead; only parts already showing glow.
    const changed = Object.keys(now).filter((k) => k in before && before[k] !== now[k]);
    if (!changed.length || Date.now() - lastInput.current > RECENT_INPUT_MS) return;
    pending.current = changed[changed.length - 1];
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const id = pending.current;
      pending.current = null;
      if (id) setGlow((g) => ({ id, n: (g?.n ?? 0) + 1 }));
    }, delay);
  }, [key, calm, delay]);

  return { glow, clearGlow: () => setGlow(null) };
}

/**
 * The soft blue ring, about 600ms, drawn over the part that changed.
 * Plain CSS on purpose: it sits inside the card's fold-away wrappers, where a
 * motion element mounted later would skip its entrance.
 */
export function EditGlow({ n, onDone, className = "-inset-1 rounded-xl" }: { n: number; onDone: () => void; className?: string }) {
  return (
    <span
      aria-hidden
      data-edit-glow
      data-glow-n={n}
      className={`card-edit-glow pointer-events-none absolute z-20 ${className}`}
      onAnimationEnd={onDone}
    />
  );
}

/**
 * A part of the card that unfolds when switched on and folds away when switched off.
 * Use it as a direct child of AnimatePresence. It clips only while it is moving, so the
 * outline and name label around a section are never cut off at rest.
 */
export function FoldAway({ children, className }: { children: React.ReactNode; className?: string }) {
  const calm = !!useReducedMotion();
  const present = useIsPresent();
  // Parts already on the card when the editor opens do not play an entrance.
  const noEntrance = useContext(PresenceContext)?.initial === false;
  const [settled, setSettled] = useState(calm || noEntrance);
  return (
    <motion.div
      className={className}
      style={{ overflow: settled && present ? "visible" : "hidden" }}
      initial={calm ? false : { height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: calm ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      onAnimationComplete={() => { if (present) setSettled(true); }}
    >
      {children}
    </motion.div>
  );
}

/* ── Saved: a check that draws itself, then stays ── */
export function SavedCheck({ draw }: { draw: boolean }) {
  const calm = useReducedMotion();
  const play = draw && !calm;
  return (
    <motion.svg
      viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden data-saved-check
      initial={play ? { scale: 0.8 } : false}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.25 }}
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <motion.path
        d="M5 8.3l2.1 2.1L11.2 6"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
        initial={play ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
    </motion.svg>
  );
}

/* ── Card score ring ── */
export function ScoreRing({ score, size = 30, stroke }: { score: number; size?: number; stroke?: number }) {
  const calm = useReducedMotion();
  const gradId = `score-ring-${useId().replace(/:/g, "")}`;
  const width = stroke ?? (size >= 56 ? 6 : 3.5);
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(calm ? score : 0);
  const from = useRef(calm ? score : 0);

  // Count up when the ring first appears, and whenever the score changes.
  useEffect(() => {
    if (calm) { from.current = score; setShown(score); return; }
    const controls = animate(from.current, score, {
      duration: 0.8, ease: "easeOut",
      onUpdate: (v) => { from.current = v; setShown(Math.round(v)); },
    });
    return () => controls.stop();
  }, [score, calm]);

  return (
    <span
      role="img"
      aria-label={`Card score: ${score} out of 100`}
      data-score-ring
      data-score={score}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(var(--accent))" />
            <stop offset="100%" stopColor="hsl(var(--primary))" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--primary) / 0.16)" strokeWidth={width} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={`url(#${gradId})`} strokeWidth={width} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: calm ? c * (1 - score / 100) : c }}
          animate={{ strokeDashoffset: c * (1 - score / 100) }}
          transition={{ duration: calm ? 0 : 0.8, ease: "easeOut" }}
        />
      </svg>
      <span
        aria-hidden
        className={`absolute inset-0 flex items-center justify-center font-bold tabular-nums text-foreground ${size >= 56 ? "text-lg" : "text-[10px]"}`}
      >
        {shown}
      </span>
    </span>
  );
}

/* ── Card complete: one burst, once per card ── */
const seenThisVisit = new Set<string>();

/** The rule for the celebration: only on a real climb to 100, only once, never on load. */
export function shouldCelebrate(p: { before: number | null; score: number; seen: boolean; touched: boolean }) {
  return p.score === 100 && !p.seen && p.touched && p.before !== null && p.before < 100;
}

/** Returns a number that goes up by one when this card first reaches 100. */
export function useCardCompleteOnce(score: number, cardKey: string | null | undefined) {
  const [fire, setFire] = useState(0);
  const before = useRef<number | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    const mark = () => { touched.current = true; };
    window.addEventListener("pointerdown", mark, true);
    window.addEventListener("keydown", mark, true);
    return () => {
      window.removeEventListener("pointerdown", mark, true);
      window.removeEventListener("keydown", mark, true);
    };
  }, []);

  // Another card starts fresh: its first score is a load, not a climb.
  useEffect(() => { before.current = null; touched.current = false; }, [cardKey]);

  useEffect(() => {
    const prev = before.current;
    before.current = score;
    if (score !== 100 || !cardKey) return;
    const key = `guzzl:card-complete:${cardKey}`;
    let seen = seenThisVisit.has(key);
    try { seen = seen || window.localStorage.getItem(key) === "1"; } catch { /* storage switched off */ }
    if (seen) return;
    // Already complete counts as seen, whether or not the burst plays.
    seenThisVisit.add(key);
    try { window.localStorage.setItem(key, "1"); } catch { /* storage switched off */ }
    if (shouldCelebrate({ before: prev, score, seen, touched: touched.current })) setFire((n) => n + 1);
  }, [score, cardKey]);

  return fire;
}

const CONFETTI_COLOURS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--brand-orange))", "hsl(var(--primary) / 0.55)"];
const PIECES = 22;

export function CardCompleteCelebration({ fire }: { fire: number }) {
  const calm = useReducedMotion();
  const [burst, setBurst] = useState<{ n: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!fire) return;
    // Start from the score ring when one is on screen.
    const ring = Array.from(document.querySelectorAll<HTMLElement>("[data-score-ring]"))
      .map((el) => el.getBoundingClientRect())
      .find((r) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight);
    setBurst({
      n: fire,
      x: ring ? ring.left + ring.width / 2 : window.innerWidth / 2,
      y: ring ? ring.top + ring.height / 2 : window.innerHeight * 0.3,
    });
    const t = window.setTimeout(() => setBurst(null), 3600);
    return () => window.clearTimeout(t);
  }, [fire]);

  if (!burst) return null;
  const labelX = Math.min(Math.max(burst.x, 100), window.innerWidth - 100);

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" data-card-complete>
      {!calm && Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + (i % 3) * 0.35;
        const reach = 60 + ((i * 37) % 80);
        const dx = Math.cos(angle) * reach;
        const dy = Math.sin(angle) * reach - 30;
        return (
          <motion.span
            key={`${burst.n}-${i}`}
            aria-hidden
            className="absolute block rounded-[2px]"
            style={{ left: burst.x - 3, top: burst.y - 5, width: 6, height: i % 2 ? 10 : 6, background: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
            animate={{ x: dx, y: [0, dy, dy + 70], opacity: [1, 1, 0], rotate: (i % 2 ? 1 : -1) * (180 + i * 14), scale: 1 }}
            transition={{ duration: 1.15, ease: "easeOut", times: [0, 0.45, 1] }}
          />
        );
      })}
      <div className="absolute -translate-x-1/2" style={{ left: labelX, top: burst.y + 26 }}>
        <motion.div
          role="status"
          className="whitespace-nowrap rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground shadow-lg"
          initial={calm ? false : { opacity: 0, y: 6 }}
          animate={calm ? { opacity: 1 } : { opacity: [0, 1, 1, 0], y: [6, 0, 0, 0] }}
          transition={calm ? { duration: 0 } : { duration: 3.4, times: [0, 0.1, 0.85, 1] }}
        >
          Your card is complete
        </motion.div>
      </div>
    </div>,
    document.body,
  );
}

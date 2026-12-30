import React, { useCallback, useEffect, useRef } from "react";

/**
 * What the Motion templates need beyond CSS: one small canvas for particles (snow, bubbles,
 * sparks along wires) and a gate that pauses a card's animations while nobody can see them.
 * The canvas runs at 30 frames a second at most, with a capped number of particles, stops
 * while the card is off screen or the tab is hidden, and draws one still frame with reduced
 * motion or in a picker slide that is not in the middle.
 */

export type MotionCanvasMode = "snow" | "bubbles" | "spark";

/** Hard caps, whatever the size of the card. */
export const MOTION_LIMITS = { snow: 40, bubbles: 14, spark: 6, fps: 30, maxPixelRatio: 1.5 } as const;

const FRAME_MS = 1000 / MOTION_LIMITS.fps;

/** Small repeatable random numbers, so a still frame looks the same every time. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Dot = { x: number; y: number; r: number; o: number; v: number; ph: number };
type Wire = { pts: Array<[number, number]>; len: number; at: number };

/** How many particles a card of this size gets: fewer on a small card, never more than the cap. */
export function particleCount(mode: MotionCanvasMode, w: number, h: number): number {
  if (mode === "snow") return Math.max(0, Math.min(MOTION_LIMITS.snow, Math.round((w * h) / 6500)));
  if (mode === "bubbles") return Math.max(0, Math.min(MOTION_LIMITS.bubbles, Math.round(w / 28)));
  return MOTION_LIMITS.spark;
}

/** Spark's wires: right-angled runs kept to the edges of the card, clear of the text. */
function wiresFor(w: number, h: number): Wire[] {
  const runs: Array<Array<[number, number]>> = [
    [[-6, 120], [w * 0.075, 120], [w * 0.075, 300], [-6, 300]],
    [[w + 6, 84], [w * 0.925, 84], [w * 0.925, 250], [w + 6, 250]],
    [[w * 0.28, -6], [w * 0.28, 36], [w * 0.72, 36], [w * 0.72, -6]],
    [[-6, h - 260], [w * 0.06, h - 260], [w * 0.06, h - 90], [-6, h - 90]],
    [[w + 6, h - 330], [w * 0.94, h - 330], [w * 0.94, h - 150], [w + 6, h - 150]],
    [[w * 0.94, h + 6], [w * 0.94, h - 60], [w + 6, h - 60]],
  ];
  return runs.slice(0, MOTION_LIMITS.spark).map((pts, i) => {
    let len = 0;
    for (let k = 1; k < pts.length; k++) len += Math.abs(pts[k][0] - pts[k - 1][0]) + Math.abs(pts[k][1] - pts[k - 1][1]);
    return { pts, len, at: (len * ((i * 0.37) % 1)) };
  });
}

/** The point a distance along a wire. */
function along(wire: Wire, d: number): [number, number] {
  let left = Math.max(0, Math.min(wire.len, d));
  for (let k = 1; k < wire.pts.length; k++) {
    const [ax, ay] = wire.pts[k - 1], [bx, by] = wire.pts[k];
    const seg = Math.abs(bx - ax) + Math.abs(by - ay);
    if (left <= seg || k === wire.pts.length - 1) { const f = seg ? Math.min(1, left / seg) : 0; return [ax + (bx - ax) * f, ay + (by - ay) * f]; }
    left -= seg;
  }
  return wire.pts[0];
}

export function MotionCanvas({ mode, still, color, dim }: {
  mode: MotionCanvasMode;
  /** A picker slide that is not in the middle: one still frame. */
  still?: boolean;
  /** The particles' colour. */
  color: string;
  /** Spark: the colour of the wires themselves. */
  dim?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    if (!cv || !host) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try { ctx = cv.getContext("2d"); } catch { ctx = null; }
    if (!ctx) return;
    const g = ctx;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let w = 0, h = 0, raf = 0, last = 0, seen = true;
    const again = seeded(101);
    let dots: Dot[] = [];
    let wires: Wire[] = [];

    const make = () => {
      const rnd = seeded(mode === "snow" ? 11 : 29);
      const n = particleCount(mode, w, h);
      if (mode === "spark") { wires = wiresFor(w, h); return; }
      dots = Array.from({ length: n }, () => mode === "snow"
        ? { x: rnd() * w, y: rnd() * h, r: 1.8 + rnd() * 2.4, o: 0.65 + rnd() * 0.35, v: 45 + rnd() * 60, ph: rnd() * 6.28 }
        : { x: (0.06 + rnd() * 0.88) * w, y: rnd(), r: 4 + rnd() * 9, o: 1, v: 0.07 + rnd() * 0.08, ph: rnd() * 6.28 });
    };

    const paint = () => {
      g.clearRect(0, 0, w, h);
      if (mode === "snow") {
        g.fillStyle = color;
        for (const d of dots) { g.globalAlpha = d.o; g.beginPath(); g.arc(d.x + Math.sin(d.ph) * 6, d.y, d.r, 0, 6.2832); g.fill(); }
      } else if (mode === "bubbles") {
        // Each bubble rises 560px from just above the waves, growing and fading as it goes.
        const floor = h - 110;
        g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.5;
        for (const d of dots) {
          const t = d.y;
          const a = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
          const r = d.r * (0.6 + 0.5 * t);
          const y = floor - t * Math.min(560, floor);
          g.beginPath(); g.arc(d.x + Math.sin(d.ph + t * 5) * 5, y, r, 0, 6.2832);
          g.globalAlpha = 0.16 * a; g.fill();
          g.globalAlpha = 0.8 * a; g.stroke();
        }
      } else {
        g.lineJoin = "round"; g.lineCap = "round";
        for (const wr of wires) {
          g.globalAlpha = 1; g.strokeStyle = dim ?? color; g.lineWidth = 4;
          g.beginPath(); wr.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
          // The live part: a short bright run with a soft halo.
          const draw = (width: number, alpha: number) => {
            g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width;
            g.beginPath();
            for (let s = 0; s <= 14; s += 2) { const [x, y] = along(wr, wr.at + s); if (s) g.lineTo(x, y); else g.moveTo(x, y); }
            g.stroke();
          };
          draw(9, 0.22); draw(4, 1);
        }
      }
      g.globalAlpha = 1;
    };

    const step = (dt: number) => {
      if (mode === "snow") {
        for (const d of dots) { d.y += d.v * dt; d.x += 3 * dt; d.ph += 1.2 * dt; if (d.y > h + 4) { d.y = -4; d.x = again() * w; } if (d.x > w + 4) d.x = -4; }
      } else if (mode === "bubbles") {
        for (const d of dots) { d.y += d.v * dt; if (d.y >= 1) { d.y = 0; d.x = (0.06 + again() * 0.88) * w; } }
      } else {
        for (const wr of wires) { wr.at += 120 * dt; if (wr.at > wr.len) wr.at = -14; }
      }
    };

    const moving = () => seen && !document.hidden && !still && !mq?.matches;
    const tick = (now: number) => {
      raf = 0;
      if (!moving()) return;
      const gone = now - last;
      if (gone >= FRAME_MS) { last = now; step(Math.min(0.1, gone / 1000)); paint(); }
      raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (moving() && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    const size = () => {
      const nw = host.clientWidth, nh = host.clientHeight;
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      const ratio = Math.min(window.devicePixelRatio || 1, MOTION_LIMITS.maxPixelRatio);
      cv.width = Math.round(w * ratio); cv.height = Math.round(h * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      make(); paint();
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(size) : null;
    ro?.observe(host);
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((entries) => { seen = entries[entries.length - 1]?.isIntersecting ?? true; kick(); }) : null;
    io?.observe(host);
    const onCalm = () => { paint(); kick(); };
    document.addEventListener("visibilitychange", kick);
    mq?.addEventListener?.("change", onCalm);
    size(); kick();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect(); io?.disconnect();
      document.removeEventListener("visibilitychange", kick);
      mq?.removeEventListener?.("change", onCalm);
    };
  }, [mode, still, color, dim]);

  return <canvas ref={ref} aria-hidden data-v2-canvas={mode} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}

/**
 * Pauses every CSS animation inside a card while it is off screen or the tab is hidden, by
 * marking the card's top with data-v2-paused. Set straight on the element, so the card does
 * not draw again each time it scrolls in or out.
 */
export function useMotionGate() {
  const undo = useRef<(() => void) | null>(null);
  useEffect(() => () => { undo.current?.(); undo.current = null; }, []);
  return useCallback((el: HTMLElement | null) => {
    undo.current?.(); undo.current = null;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let seen = true;
    const mark = () => el.toggleAttribute("data-v2-paused", !seen || document.hidden);
    const io = new IntersectionObserver((entries) => { seen = entries[entries.length - 1]?.isIntersecting ?? true; mark(); });
    io.observe(el);
    document.addEventListener("visibilitychange", mark);
    undo.current = () => { io.disconnect(); document.removeEventListener("visibilitychange", mark); };
  }, []);
}

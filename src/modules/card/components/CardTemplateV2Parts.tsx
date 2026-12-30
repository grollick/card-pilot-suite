import React, { useLayoutEffect, useRef, useState } from "react";
import { ChevronsLeftRight, Play, X } from "lucide-react";
import { useScaledText } from "@/lib/cardText";

/**
 * The pieces of the second template set that hold a little state of their own: the cover
 * video, the before-and-after slider, the story slides and the "Am I covered?" question.
 * CardTemplateV2 works out the content and colours and hands them over; nothing here reads
 * the card or the backend.
 */

const reset: React.CSSProperties = { marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: 0 };
const plainBtn: React.CSSProperties = { border: "none", background: "transparent", padding: 0, margin: 0, color: "inherit", fontFamily: "inherit", cursor: "pointer", boxSizing: "border-box" };
const srOnly: React.CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

/** The smallest a display name is ever shrunk to. */
export const NAME_MIN_PX = 16;

const wordBox: React.CSSProperties = { display: "inline-block", whiteSpace: "nowrap" };

/**
 * A name as words that can never break in the middle: each word (and each part of a hyphenated
 * word) is its own unbreakable box, so a line can only end between words or after a hyphen.
 * `tail` rides with the last word (Ledger's full stop).
 */
export function nameWords(text: string, tail?: React.ReactNode, each?: (part: string, index: number) => React.ReactNode): React.ReactNode {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let n = 0;
  return words.map((word, i) => {
    const parts = word.split(/(?<=-)(?=.)/);
    return (
      <React.Fragment key={i}>
        {i > 0 && " "}
        {parts.map((part, j) => {
          const last = i === words.length - 1 && j === parts.length - 1;
          return <span key={j} data-v2-word style={wordBox}>{each ? each(part, n++) : part}{last && tail}</span>;
        })}
      </React.Fragment>
    );
  });
}

/** The size a name must drop to so its widest word fits the room, never under the minimum. Null when it already fits. */
export function fittedNameSize(now: number, widest: number, room: number, min = NAME_MIN_PX): number | null {
  if (!room || !widest || widest <= room) return null;
  return Math.max(min, Math.floor(now * (room / widest) * 0.98 * 10) / 10);
}

/**
 * A template's big name. It is drawn at the template's own size; when the longest word is wider
 * than the room it has, the whole name is made smaller until that word fits on one line.
 */
export function FitName({ style, label, watch, children }: { style: React.CSSProperties; label?: string; /** The text shown, so a new name is fitted again. */ watch?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const size = typeof style.fontSize === "number" ? `${style.fontSize}px` : String(style.fontSize ?? "");
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    let lastRoom = -1;
    const fit = (force?: boolean) => {
      const cs = getComputedStyle(box);
      const own = getComputedStyle(el);
      const num = (v: string) => parseFloat(v) || 0;
      const room = Math.min(el.clientWidth || Infinity, box.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight) - num(own.marginLeft) - num(own.marginRight));
      if (!Number.isFinite(room) || room <= 0 || (!force && room === lastRoom)) return;
      lastRoom = room;
      el.style.fontSize = size;
      let widest = 0;
      el.querySelectorAll<HTMLElement>("[data-v2-word]").forEach((w) => { widest = Math.max(widest, w.offsetWidth); });
      const next = fittedNameSize(parseFloat(getComputedStyle(el).fontSize), widest, room);
      if (next) el.style.fontSize = `${next}px`;
    };
    fit(true);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => fit()) : null;
    ro?.observe(box);
    // A web font arriving changes how wide the words are.
    let live = true;
    const fonts = (document as any).fonts;
    const refit = () => { if (live) fit(true); };
    fonts?.ready?.then?.(refit);
    // A font can start loading after "ready" has already passed (its stylesheet arrived late).
    fonts?.addEventListener?.("loadingdone", refit);
    return () => { live = false; ro?.disconnect(); fonts?.removeEventListener?.("loadingdone", refit); };
  }, [size, watch, style.fontFamily, style.fontWeight, style.letterSpacing, style.textTransform]);
  // data-v2-size: the size the name starts from (its largest), before any shrinking to fit.
  return <h1 ref={ref} aria-label={label} data-v2-name data-v2-size={size || undefined} style={style}>{children}</h1>;
}
// Anything drawn inside the name follows the name's size setting.
FitName.textKind = "name";

/** A cover video plays only when it is welcome: not with reduced motion, not on Save-Data or a 2G connection. */
export function canPlayCoverVideo(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return false;
    const c = (navigator as any).connection;
    if (c?.saveData) return false;
    if (typeof c?.effectiveType === "string" && /2g/.test(c.effectiveType)) return false;
  } catch { /* play it */ }
  return true;
}

/** Cinematic: the pro's short video over the cover photo, silent and looping. Draws nothing when it should not play. */
export function CoverVideo({ src, poster, still }: { src: string; poster?: string | null; still?: boolean }) {
  const [ok] = useState(canPlayCoverVideo);
  if (!ok || still) return null;
  return (
    <video
      data-v2-video src={src} poster={poster || undefined} autoPlay loop muted playsInline preload="metadata" aria-hidden tabIndex={-1}
      ref={(el) => { if (el) el.muted = true; }}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }}
    />
  );
}

/** Cinematic: the row that opens the video full screen, with sound and controls. */
function WatchRowRaw({ src, thumb, title, note, disabled, ink, muted, bg }: {
  src: string; thumb?: string | null; title: string; note: string; disabled?: boolean; ink: string; muted: string; bg: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-v2-watch onClick={disabled ? undefined : () => setOpen(true)}
        style={{ ...plainBtn, display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 78, padding: 12, borderRadius: 16, background: bg, textAlign: "left" }}>
        <span style={{ position: "relative", flex: "none", width: 54, height: 54, borderRadius: 12, overflow: "hidden", background: "rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {thumb && <img src={thumb} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
          <span aria-hidden style={{ position: "relative", width: 28, height: 28, borderRadius: "50%", background: "rgba(5,8,15,0.7)", display: "flex", alignItems: "center", justifyContent: "center" }}><Play size={14} color="#FFFFFF" fill="#FFFFFF" /></span>
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: ink, overflowWrap: "anywhere" }}>{title}</span>
          {note && <span style={{ display: "block", fontSize: 12, color: muted, marginTop: 2, overflowWrap: "anywhere" }}>{note}</span>}
        </span>
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.94)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <video src={src} controls autoPlay playsInline style={{ maxWidth: "100%", maxHeight: "100%" }} />
          <button type="button" autoFocus aria-label="Close video" onClick={() => setOpen(false)}
            style={{ ...plainBtn, position: "absolute", top: 12, right: 12, width: 48, height: 48, borderRadius: "50%", background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={22} color="#FFFFFF" aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}

export interface ComparePair { before: string; after: string; title?: string; description?: string }

/** Before and After: one slider for the chosen job, its title, and the other jobs as thumbnails that open in the same slider. */
function CompareSliderRaw({ pairs, kicker, moreHeading, headingFont, c, children }: {
  pairs: ComparePair[]; kicker: string; moreHeading: string; headingFont: string;
  c: { brand: string; onBrand: string; brandInk: string; deep: string; strong: string; muted: string; line: string };
  /** Drawn between the job's title and the other jobs: the pro's name and buttons. */
  children?: React.ReactNode;
}) {
  const [at, setAt] = useState(0);
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const i = Math.min(at, pairs.length - 1);
  const pair = pairs[i];
  const move = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    setPos(Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100))));
  };
  const tag: React.CSSProperties = { position: "absolute", bottom: 14, fontSize: 12, fontWeight: 700, lineHeight: 1, padding: "6px 10px", borderRadius: 999, color: "#FFFFFF", pointerEvents: "none" };
  const layer: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" };
  return (
    <>
      <div ref={box} data-v2-compare style={{ position: "relative", height: "min(420px, 108cqw)", overflow: "hidden", background: c.deep }}>
        <img src={pair.after} alt={`After${pair.title ? `: ${pair.title}` : ""}`} style={layer} />
        <img src={pair.before} alt={`Before${pair.title ? `: ${pair.title}` : ""}`} style={{ ...layer, clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
        <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: `${pos}%`, width: 3, marginLeft: -1.5, background: "#FFFFFF", boxShadow: "0 0 12px rgba(0,0,0,0.4)", pointerEvents: "none" }}>
          <span style={{ position: "absolute", top: "50%", left: "50%", width: 46, height: 46, margin: "-23px 0 0 -23px", borderRadius: "50%", background: "#FFFFFF", boxShadow: "0 6px 18px rgba(0,0,0,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ChevronsLeftRight size={22} color="#0F1E3D" strokeWidth={2.4} />
          </span>
        </div>
        <span style={{ ...tag, left: 14, background: "rgba(15,30,61,0.85)" }}>Before</span>
        <span style={{ ...tag, right: 14, background: c.brand, color: c.onBrand }}>After</span>
        <label style={{ position: "absolute", inset: 0 }}
          onPointerDown={(e) => { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); move(e.clientX); }}
          onPointerMove={(e) => { if (dragging.current) move(e.clientX); }}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; }}>
          <span style={srOnly}>Compare before and after. Use the left and right arrow keys.</span>
          <input className="v2-ba-range" type="range" min={0} max={100} value={pos}
            aria-valuetext={`${pos}% before, ${100 - pos}% after`}
            onChange={(e) => setPos(Number(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setPos((v) => Math.max(0, Math.min(100, v + (e.key === "ArrowLeft" ? -5 : 5)))); }
            }} />
          <span className="v2-ba-focus" aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
        </label>
      </div>
      <div style={{ padding: "18px 20px 0" }}>
        <p style={{ ...reset, fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: c.brandInk }}>{[kicker, "drag to compare"].filter(Boolean).join(" · ")}</p>
        {pair.title && <h2 style={{ ...reset, marginTop: 6, fontFamily: headingFont, fontSize: 20, fontWeight: 800, color: c.strong, overflowWrap: "anywhere" }}>{pair.title}</h2>}
        {pair.description && <p style={{ ...reset, marginTop: 4, fontSize: 14, lineHeight: 1.45, color: c.muted, overflowWrap: "anywhere" }}>{pair.description}</p>}
        {pairs.length > 1 && (
          <div aria-hidden style={{ display: "flex", gap: 8, marginTop: 12 }}>
            {pairs.slice(0, 8).map((_, k) => <span key={k} style={{ width: k === i ? 22 : 6, height: 6, borderRadius: 3, background: k === i ? c.brand : c.line }} />)}
          </div>
        )}
      </div>
      {children}
      {pairs.length > 1 && (
        <div style={{ padding: "18px 20px 0" }}>
          <p style={{ ...reset, marginBottom: 8, fontSize: 14, fontWeight: 700, color: c.strong }}>{moreHeading}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {pairs.map((x, k) => (
              <button key={k} type="button" data-v2-compare-thumb aria-label={`Compare ${x.title || `job ${k + 1}`}`} aria-pressed={k === i}
                onClick={() => { setAt(k); setPos(50); box.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }}
                style={{ ...plainBtn, position: "relative", height: 86, borderRadius: 14, overflow: "hidden", outline: k === i ? `2px solid ${c.brand}` : "none", outlineOffset: 2 }}>
                <img src={x.after} alt="" loading="lazy" style={layer} />
                <span style={{ position: "absolute", left: 6, bottom: 6, background: "rgba(15,30,61,0.85)", color: "#FFFFFF", fontSize: 10, fontWeight: 700, lineHeight: 1, padding: "4px 7px", borderRadius: 999 }}>B / A</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export interface StorySlide {
  id: string;
  bg?: string | null;
  bgPosition?: string;
  kicker?: string;
  kickerColor?: string;
  title?: string;
  text?: string;
  chips?: string[];
  /** Editor only: what is still to add for this slide. */
  hint?: React.ReactNode;
}

/** Story: full-height slides with progress bars. Tap right or left, or use the arrow keys; hold to pause. */
function StoryDeckRaw({ slides, avatar, logo, label, bar, auto, headingFont, fallbackBg, titleStyle }: {
  /** The company logo, at the end of the top row. */
  logo?: React.ReactNode;
  /** The pro's own name style (weight, case, italic, spacing). */
  titleStyle?: React.CSSProperties;
  slides: StorySlide[]; avatar: React.ReactNode; label: string; bar: React.ReactNode;
  /** Moves on by itself every few seconds. Off in the editor and in picker slides; CSS switches it off with reduced motion. */
  auto: boolean; headingFont: string; fallbackBg: string;
}) {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const heldSince = useRef(0);
  const n = slides.length;
  const i = Math.min(at, n - 1);
  const go = (d: number) => setAt((a) => { const cur = Math.min(a, n - 1); const next = cur + d; return next >= n ? 0 : Math.max(0, next); });
  const slide = slides[i];
  const hold = {
    onPointerDown: () => { heldSince.current = Date.now(); setHeld(true); },
    onPointerUp: () => setHeld(false),
    onPointerLeave: () => setHeld(false),
    onPointerCancel: () => setHeld(false),
  };
  // A long press pauses; letting go after one does not also turn the slide.
  const tap = (d: number) => () => { if (heldSince.current && Date.now() - heldSince.current > 350) return; go(d); };
  const zone: React.CSSProperties = { ...plainBtn, position: "absolute", top: 70, bottom: 110, width: "42%", minHeight: 44 };
  return (
    <div data-v2-story={slide.id} data-v2-auto={auto ? "" : undefined} tabIndex={0} role="group" aria-roledescription="slides" aria-label={`${label}, slide ${i + 1} of ${n}`}
      className="v2-story"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); setAt(Math.max(0, i - 1)); }
      }}
      style={{ position: "relative", height: "min(844px, 200cqw)", overflow: "hidden", background: fallbackBg, color: "#FFFFFF" }}>
      {slides.map((s, k) => s.bg ? (
        <img key={s.id} src={s.bg} alt="" loading={k === 0 ? "eager" : "lazy"} className="v2-story-bg"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: s.bgPosition ?? "center", opacity: k === i ? 1 : 0 }} />
      ) : null)}
      {/* Text sits only where this fade is at least 72% dark, so white reads at AA on any photo. */}
      <div data-photo-fade aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,8,15,0.74) 0%, rgba(5,8,15,0.74) 9%, rgba(5,8,15,0.08) 26%, rgba(5,8,15,0.08) 38%, rgba(5,8,15,0.9) 56%, rgba(5,8,15,0.96) 100%)" }} />
      <div aria-hidden style={{ position: "absolute", left: 12, right: 12, top: 12, display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 5 }}>
        {slides.map((s, k) => (
          <span key={s.id} style={{ height: 3, borderRadius: 2, background: "rgba(255,255,255,0.35)", overflow: "hidden" }}>
            {k < i && <span style={{ display: "block", height: "100%", background: "#FFFFFF" }} />}
            {k === i && (
              <span key={`${i}`} data-v2-story-fill className="v2-story-fill"
                onAnimationEnd={auto && i < n - 1 ? () => go(1) : undefined}
                style={{ display: "block", height: "100%", background: "#FFFFFF", transformOrigin: "left center", animationPlayState: held ? "paused" : "running" }} />
            )}
          </span>
        ))}
      </div>
      <div style={{ position: "absolute", left: 14, right: 14, top: 26, display: "flex", alignItems: "center", gap: 10 }}>
        {avatar}
        <h1 style={{ ...reset, flex: 1, minWidth: 0, fontFamily: "inherit", fontSize: 14, lineHeight: 1.3, fontWeight: 700, color: "#FFFFFF", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {label} <span style={{ fontWeight: 500, color: "#E2E8F0" }}>· {i + 1} of {n}</span>
        </h1>
      {logo}
      </div>
      <button type="button" data-v2-story-prev aria-label="Previous slide" className="v2-story-tap" style={{ ...zone, left: 0 }} onClick={tap(-1)} {...hold} />
      <button type="button" data-v2-story-next aria-label="Next slide" className="v2-story-tap" style={{ ...zone, right: 0 }} onClick={tap(1)} {...hold} />
      <div aria-live="polite" style={{ position: "absolute", left: 22, right: 22, bottom: 116, pointerEvents: "none", maxHeight: "34%", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        {slide.kicker && <p style={{ ...reset, fontSize: 13, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: slide.kickerColor ?? "#BFDBFE" }}>{slide.kicker}</p>}
        {slide.title && <h2 data-text-kind="name" style={{ ...reset, marginTop: slide.kicker ? 6 : 0, fontFamily: headingFont, fontSize: "clamp(28px, 9.5cqw, 40px)", lineHeight: 1.02, fontWeight: 800, letterSpacing: "-0.02em", color: "#FFFFFF", overflowWrap: "anywhere", ...titleStyle }}>{slide.title}</h2>}
        {slide.chips && slide.chips.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
            {slide.chips.map((x, k) => <span key={k} style={{ background: "rgba(255,255,255,0.18)", fontSize: 15, fontWeight: 600, padding: "9px 14px", borderRadius: 999 }}>{x}</span>)}
          </div>
        )}
        {slide.text && <p style={{ ...reset, marginTop: 10, fontSize: 15, lineHeight: 1.4, color: "#E2E8F0", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{slide.text}</p>}
        {slide.hint && <div style={{ marginTop: 10 }}>{slide.hint}</div>}
      </div>
      <div style={{ position: "absolute", left: 14, right: 14, bottom: 26 }}>{bar}</div>
    </div>
  );
}

/** Live: the foot of the map card. "Am I covered?" asks for a postal code or ZIP and hands it to the quote request. */
function CoveredAskRaw({ left, onAsk, canAsk, ink, line, strong, brand, onBrand }: {
  left: React.ReactNode; onAsk?: (code: string) => void; canAsk: boolean; ink: string; line: string; strong: string; brand: string; onBrand: string;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  return (
    <div style={{ padding: "8px 16px 12px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <span style={{ minWidth: 0 }}>{left}</span>
        {canAsk && (
          <button type="button" data-v2-covered aria-expanded={open} onClick={onAsk ? () => setOpen((o) => !o) : undefined}
            style={{ ...plainBtn, flex: "none", minHeight: 44, padding: "0 4px", fontSize: 14, fontWeight: 700, color: ink }}>Am I covered?</button>
        )}
      </div>
      {open && onAsk && (
        <form data-v2-covered-form onSubmit={(e) => { e.preventDefault(); if (code.trim()) onAsk(code.trim()); }} style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <label style={{ flex: 1, minWidth: 0 }}>
            <span style={srOnly}>Your postal code or ZIP</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} autoFocus maxLength={10} autoComplete="postal-code" placeholder="Postal code or ZIP"
              style={{ width: "100%", height: 46, boxSizing: "border-box", borderRadius: 12, border: `1.5px solid ${line}`, padding: "0 12px", fontSize: 16, fontFamily: "inherit", color: strong, background: "transparent" }} />
          </label>
          <button type="submit" style={{ ...plainBtn, flex: "none", height: 46, padding: "0 18px", borderRadius: 12, background: brand, color: onBrand, fontSize: 15, fontWeight: 700 }}>Ask</button>
        </form>
      )}
    </div>
  );
}

/**
 * These pieces draw their own text, so each applies the card's text sizes and fonts to what it
 * returns (the template's own pass stops at a component).
 */
function withCardText<P>(Raw: (props: P) => React.ReactElement | null) {
  const Scaled = (props: P) => useScaledText()(Raw(props));
  Scaled.displayName = Raw.name.replace(/Raw$/, "");
  Scaled.textOwn = true;
  return Scaled;
}
export const WatchRow = withCardText(WatchRowRaw);
export const CompareSlider = withCardText(CompareSliderRaw);
export const StoryDeck = withCardText(StoryDeckRaw);
export const CoveredAsk = withCardText(CoveredAskRaw);
export { withCardText };

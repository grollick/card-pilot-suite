import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Calendar, FileText, Mail, MessageSquare, Phone, Share, Globe, Download, type LucideIcon } from "lucide-react";
import { fillOn, inkOn } from "@/lib/cardInk";
import { mixHex, readableOn } from "@/lib/cardTokens";
import { clipTime, type CardVideo } from "@/lib/cardTemplates";
import { canPlayCoverVideo, nameWords } from "./CardTemplateV2Parts";
import type { CardAction } from "./CardTemplateHero";
import type { CardTemplateV2Props } from "./CardTemplateV2";
import { mediaFitOf, type MediaFit } from "@/lib/mediaFit";

/**
 * The video templates: Reel, Split Screen, Video Bubble, Letterbox and Showcase Wall. Each is drawn
 * from the owner's reference design (video-heroes-reference.html): while a card wears the template's
 * own colours the reference values are used as written, and a pro's own colours replace them, checked
 * for contrast, once they pick some.
 *
 * A video plays silent, looped and inline, and only when it is welcome (canPlayCoverVideo): otherwise,
 * and until the pro adds one, the photo shows with the reference's slow zoom. Clips load only once
 * they are near the screen and pause when they leave it.
 */

// ── What a frame can show ──

export interface VideoMedia {
  fit?: MediaFit;
  /** The clip, when there is one. */
  video?: string;
  /** The picture under it, and the whole of it when there is no clip or it may not play. */
  photo?: string | null;
  label?: string;
  seconds?: number | null;
  /** object-position for the picture. */
  position?: string;
  flip?: boolean;
}

/** How long a photo stays up in Reel before the next one, matching the reference's bar. */
export const PHOTO_SLIDE_MS = 8000;

// ── The little store the player's parts share: which clip, sound on or off, and the clock ──

export interface VideoBusState { index: number; muted: boolean; /** A video is playing in the main frame. */ live: boolean; time: number; duration: number }
export interface VideoBus { get: () => VideoBusState; set: (patch: Partial<VideoBusState>) => void; subscribe: (fn: () => void) => () => void }

export function createVideoBus(): VideoBus {
  let state: VideoBusState = { index: 0, muted: true, live: false, time: 0, duration: 0 };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (patch) => {
      if ((Object.keys(patch) as Array<keyof VideoBusState>).every((k) => state[k] === patch[k])) return;
      state = { ...state, ...patch };
      listeners.forEach((fn) => fn());
    },
    subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}
export function useVideoBus(): VideoBus {
  const ref = useRef<VideoBus>();
  if (!ref.current) ref.current = createVideoBus();
  return ref.current;
}
const useBus = (bus: VideoBus) => useSyncExternalStore(bus.subscribe, bus.get, bus.get);

/** Near the screen (load it) and on the screen (play it). Where the browser cannot tell, both are true. */
function useNear(ref: React.RefObject<HTMLElement>): { near: boolean; seen: boolean } {
  const can = typeof IntersectionObserver !== "undefined";
  const [near, setNear] = useState(!can);
  // Taken as on screen until the browser says otherwise, so the top of a card starts without waiting.
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || !can) return;
    const load = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setNear(true); load.disconnect(); } }, { rootMargin: "300px 0px" });
    const play = new IntersectionObserver((entries) => setSeen(entries[entries.length - 1].isIntersecting), { threshold: 0.15 });
    load.observe(el); play.observe(el);
    return () => { load.disconnect(); play.disconnect(); };
  }, [ref, can]);
  return { near, seen };
}

/** Save-Data or a 2G connection: not even a clip's first frame is fetched. */
function savesData(): boolean {
  try {
    const c = (navigator as any).connection;
    return !!c?.saveData || (typeof c?.effectiveType === "string" && /2g/.test(c.effectiveType));
  } catch { return false; }
}

const fill: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" };
const plain: React.CSSProperties = { border: "none", background: "transparent", padding: 0, margin: 0, color: "inherit", fontFamily: "inherit", cursor: "pointer", boxSizing: "border-box" };

/**
 * One frame of video. It shows the clip when it may play, and the photo (with the slow zoom) when not.
 * `lead` is the frame the sound button, the progress bar and the clock follow.
 */
export function VideoFrame({ bus, media, pick, lead, still, advance, blank, filter, delay, bare }: {
  bus: VideoBus; media: VideoMedia[];
  /** Always show this one (a Showcase tile); without it the frame follows the chosen clip. */
  pick?: number;
  lead?: boolean; still?: boolean;
  /** Reel: move on to the next one by itself. */
  advance?: boolean;
  /** Behind everything when there is no photo. */
  blank: string; filter?: string;
  /** Start the slow zoom part-way through, so neighbouring tiles do not move in step. */
  delay?: number;
  /** Only the clip: the template draws the photo under it itself (Cinematic). */
  bare?: boolean;
}) {
  const state = useBus(bus);
  const i = pick ?? Math.min(state.index, Math.max(0, media.length - 1));
  const m = media[i];
  const [ok] = useState(canPlayCoverVideo);
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const paused = useRef(false);
  const watch = useNear(box);
  // The main video is at the top of the card and loads with it; the others wait until they are near the screen.
  const near = !!lead || watch.near, seen = watch.seen;
  const plays = !!m?.video && ok && !still;
  const many = !!advance && pick == null && media.length > 1;

  useEffect(() => {
    if (lead) bus.set({ live: plays, time: 0, duration: m?.seconds ?? 0 });
  }, [bus, lead, plays, m?.video, m?.seconds]);
  useEffect(() => {
    const el = vid.current;
    if (el) el.muted = lead ? state.muted : true;
  }, [state.muted, lead, plays, near, m?.video]);
  // Off screen it stops; back on screen it carries on.
  useEffect(() => {
    const el = vid.current;
    if (!el) return;
    try {
      if (!seen) { el.pause(); paused.current = true; }
      else if (paused.current) { paused.current = false; el.play()?.catch?.(() => {}); }
    } catch { /* the browser decides */ }
  }, [seen, plays, near, m?.video]);
  // A photo in a run of slides gives way after a while; a clip gives way when it ends.
  useEffect(() => {
    if (!many || still || !ok || plays || !seen) return;
    const t = window.setTimeout(() => bus.set({ index: (i + 1) % media.length }), PHOTO_SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [bus, many, still, ok, plays, seen, i, media.length]);

  const pos: React.CSSProperties = { objectPosition: m?.position ?? "center", filter };
  const videoPos: React.CSSProperties = { filter, objectFit: mediaFitOf(m?.fit), objectPosition: "center", ...(m?.fit === "contain" ? { background: "#0b1020" } : {}) };
  return (
    <div ref={box} data-v2v-frame={lead ? "lead" : ""} style={{ position: "absolute", inset: 0, overflow: "hidden", background: blank }}>
      {bare ? null : m?.photo
        ? <img key={m.photo} className="v2v-kb" src={m.photo} alt="" loading="lazy" style={{ ...fill, ...pos, animationDelay: delay ? `${delay}s` : undefined, ...(m.flip ? { scale: "-1 1" } : {}) }} />
        // A clip that may not play still shows its first frame.
        : m?.video && !plays && near && !savesData() ? <video src={`${m.video}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} style={{ ...fill, ...videoPos }} /> : null}
      {plays && near && (
        <video
          key={m!.video} ref={vid} data-v2-video src={m!.video} poster={m!.photo || undefined} autoPlay loop={!many} muted playsInline preload="metadata" aria-hidden tabIndex={-1}
          onLoadedMetadata={lead ? (e) => bus.set({ duration: e.currentTarget.duration || m!.seconds || 0 }) : undefined}
          onTimeUpdate={lead ? (e) => bus.set({ time: e.currentTarget.currentTime }) : undefined}
          onEnded={many ? () => bus.set({ index: (i + 1) % media.length }) : undefined}
          style={{ ...fill, ...videoPos }}
        />
      )}
    </div>
  );
}

/** The reference's frosted pill. */
const pill: React.CSSProperties = {
  background: "rgba(0,0,0,.45)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", color: "#fff", fontSize: 11, fontWeight: 600, lineHeight: "normal",
  padding: "5px 10px", borderRadius: 999, display: "inline-flex", gap: 6, alignItems: "center", whiteSpace: "nowrap",
};
const Eq = () => <span className="v2v-eq" aria-hidden><i /><i /><i /></span>;

/** The sound button: only there while a video is playing. Silent to start with; one tap turns the sound on. */
export function SoundPill({ bus, off = "Sound on", on = "Sound off", text = true, style }: {
  bus: VideoBus; /** Shown while silent. */ off?: string; /** Shown with the sound on. */ on?: string; /** Draw the words, or only the bars. */ text?: boolean; style?: React.CSSProperties;
}) {
  const s = useBus(bus);
  if (!s.live) return null;
  return (
    <button type="button" data-v2v-sound className="v2v-tap" aria-pressed={!s.muted} aria-label={s.muted ? "Sound on" : "Sound off"}
      onClick={(e) => { e.stopPropagation(); bus.set({ muted: !s.muted }); }} style={{ ...plain, ...pill, ...style }}>
      <Eq />{text && (s.muted ? off : on)}
    </button>
  );
}

/** Split Screen: "Now playing" and the name the pro gave the clip, while one plays. */
export function NowPlaying({ bus, media, prefix, style }: { bus: VideoBus; media: VideoMedia[]; prefix: string; style?: React.CSSProperties }) {
  const s = useBus(bus);
  if (!s.live) return null;
  const label = media[Math.min(s.index, media.length - 1)]?.label;
  return (
    <span data-v2v-now style={{ ...pill, ...style }}>
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: "50%", background: "#ef4444", flex: "none" }} />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{[prefix, label].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

/** Split Screen: how far the clip has played, and its clock. Both are the video's real ones. */
export function VideoBar({ bus, children }: { bus: VideoBus; children?: React.ReactNode }) {
  const s = useBus(bus);
  if (!s.live) return null;
  const done = s.duration > 0 ? Math.min(1, s.time / s.duration) : 0;
  return (
    <>
      <span data-v2v-bar style={{ flex: 1, height: 4, borderRadius: 2, background: "rgba(255,255,255,.35)", overflow: "hidden" }}>
        <b style={{ display: "block", height: "100%", background: "#fff", width: `${done * 100}%` }} />
      </span>
      <span data-v2v-clock style={{ fontSize: 11, color: "#fff", fontWeight: 600, lineHeight: "normal", fontVariantNumeric: "tabular-nums" }}>{clipTime(s.time)}</span>
      {children}
    </>
  );
}

const bar: React.CSSProperties = { display: "block", height: "100%", background: "#fff", borderRadius: 2 };
/** Reel: one bar per slide. The one showing fills with the clip (or over a photo's stay); tap a bar to jump to it. */
export function ReelBars({ bus, count, still }: { bus: VideoBus; count: number; still?: boolean }) {
  const s = useBus(bus);
  const at = Math.min(s.index, count - 1);
  return (
    <div data-v2v-bars style={{ position: "absolute", top: 12, left: 14, right: 14, display: "flex", gap: 4, zIndex: 3 }}>
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" className="v2v-tap" aria-label={`Slide ${i + 1} of ${count}`} aria-current={i === at ? "true" : undefined}
          onClick={(e) => { e.stopPropagation(); bus.set({ index: i }); }}
          style={{ ...plain, flex: 1, height: 3, borderRadius: 2, background: "rgba(255,255,255,.35)", position: "relative" }}>
          {i < at && <b style={bar} />}
          {i === at && (s.live
            ? <b style={{ ...bar, width: `${s.duration > 0 ? Math.min(100, (s.time / s.duration) * 100) : 0}%` }} />
            : !still && <b key={at} className="v2v-prog" style={bar} />)}
        </button>
      ))}
    </div>
  );
}

/** Split Screen: the other clips. Tapping one plays it in the player above, and the one that was playing takes its place here. */
export function ClipRow({ bus, media }: { bus: VideoBus; media: VideoMedia[] }) {
  const s = useBus(bus);
  const at = Math.min(s.index, media.length - 1);
  const rest = media.map((m, i) => ({ m, i })).filter((x) => x.i !== at).slice(0, 3);
  return (
    <div data-v2v-clips style={{ display: "flex", gap: 8, marginTop: 8 }}>
      {rest.map(({ m, i }) => <ClipThumb key={i} m={m} onPick={() => bus.set({ index: i, time: 0 })} />)}
    </div>
  );
}

function ClipThumb({ m, onPick }: { m: VideoMedia; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const { near } = useNear(ref);
  const name = m.label || (m.video ? "clip" : "photo");
  return (
    <button ref={ref} type="button" data-v2v-clip={m.video ? "video" : "photo"} aria-label={m.video ? `Play ${name}` : `Show ${name}`} onClick={(e) => { e.stopPropagation(); onPick(); }}
      style={{ ...plain, position: "relative", flex: "0 1 calc((100% - 16px) / 3)", minWidth: 0, height: 96, borderRadius: 14, overflow: "hidden", background: "rgba(100,116,139,.18)" }}>
      {m.photo
        ? <img src={m.photo} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : m.video && near && !savesData() ? <video src={`${m.video}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : null}
      {m.video && <span style={{ ...pill, position: "absolute", left: 6, bottom: 6 }}>{m.seconds ? `▶ ${clipTime(m.seconds)}` : "▶"}</span>}
    </button>
  );
}

/** Reel: Share hands the card's link to the phone's share sheet, or copies it. */
export function ShareRail({ url, title, style, circle }: { url?: string | null; title: string; style: React.CSSProperties; circle: React.CSSProperties }) {
  const [copied, setCopied] = useState(false);
  const share = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!url) return;
    try {
      if (typeof navigator.share === "function") { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* the visitor closed the share sheet */ }
  };
  return (
    <button type="button" data-v2v-share aria-label="Share this card" onClick={share} style={{ ...plain, ...style }}>
      <span style={circle}><Share size={22} color="#fff" strokeWidth={2} aria-hidden /></span>
      <span aria-live="polite">{copied ? "Copied" : "Share"}</span>
    </button>
  );
}

/**
 * Loads the fonts a reference design is drawn in, once. The card's general font sheet asks for the same
 * families in a plainer cut (Fraunces without its display shapes), and the later sheet wins, so this one
 * is kept after it: the reference's own cut is what shows.
 */
export function FontLink({ href }: { href: string }) {
  useEffect(() => {
    if (typeof document === "undefined") return;
    let link = document.querySelector<HTMLLinkElement>(`link[href="${href}"]`);
    if (!link) {
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.setAttribute("data-v2v-fonts", "");
      document.head.appendChild(link);
    }
    if (!link.hasAttribute("data-v2v-fonts") || typeof MutationObserver === "undefined") return;
    const own = link;
    const keepLast = () => {
      let after: Element | null = own.nextElementSibling;
      for (; after; after = after.nextElementSibling) {
        if (after instanceof HTMLLinkElement && after.rel === "stylesheet" && /fonts\.googleapis/.test(after.href) && !after.hasAttribute("data-v2v-fonts")) { document.head.appendChild(own); return; }
      }
    };
    keepLast();
    const mo = new MutationObserver(keepLast);
    mo.observe(document.head, { childList: true });
    return () => mo.disconnect();
  }, [href]);
  return null;
}
export const VIDEO_FONT_URL: Record<string, string> = {
  reel: "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap",
  "video-split": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap",
  "video-bubble": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,600;9..144,700&display=swap",
  letterbox: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Bebas+Neue&family=Cormorant+Garamond:ital,wght@1,500&display=swap",
  "video-showcase": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap",
};

const RAIL_ICON: Record<string, LucideIcon> = { call: Phone, text: MessageSquare, book: Calendar, quote: FileText, email: Mail, website: Globe, vcard: Download };
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E")`;

/** A button's short name spelled out where the reference has room for it. */
export function longLabel(a: CardAction): string {
  const l = a.label.trim();
  if (a.id === "book" && /^book( now| a time| online)?$/i.test(l)) return "Book a time";
  if (a.id === "quote" && /^((get|request) a )?quote$/i.test(l)) return "Get a quote";
  return l;
}

export interface VideoCtx {
  p: CardTemplateV2Props;
  id: string;
  bus: VideoBus;
  /** The card wears the template's own colours: the reference's values are used as written. */
  exact: boolean;
  /** An example card (a demo account): the reference's "Example" label stays on it. Never on a real pro's card. */
  example: boolean;
  top: (style: React.CSSProperties, children: React.ReactNode, className?: string) => JSX.Element;
  h1: (style: React.CSSProperties, children: React.ReactNode, label?: string) => React.ReactNode;
  para: (style: React.CSSProperties, children: React.ReactNode) => React.ReactNode;
  btn: (a: CardAction, style: React.CSSProperties, children: React.ReactNode, label?: string) => React.ReactNode;
  avatar: (size: number | string, style?: React.CSSProperties) => React.ReactNode;
  hint: (label: string, ink?: string, style?: React.CSSProperties) => React.ReactNode;
  part: (sid: string, children: React.ReactNode, style?: React.CSSProperties) => React.ReactNode;
  logoOr: (base: number, o?: any, ink?: string, hintStyle?: React.CSSProperties) => React.ReactNode;
  txt: (key: string) => string;
  on: (sid: string) => boolean;
  dot: (...parts: Array<string | null | undefined>) => string;
  c: Record<"bg" | "brand" | "acc" | "surface" | "strong" | "text" | "muted" | "line" | "brandInk" | "tint" | "tintInk" | "accInk" | "deep", string>;
  F1: string; F2: string;
  name: string; company: string; profession: string; city?: string | null; aboutText: string;
  services: Array<{ name?: string }>;
  gallery: Array<{ url: string; caption?: string }>;
  acts: CardAction[];
}

export function drawVideoTemplate(x: VideoCtx): JSX.Element {
  const { p, id, bus, exact, example, top, h1, para, btn, avatar, hint, part, logoOr, txt, on, dot, c, F1, F2, name, company, city, aboutText, services, gallery, acts } = x;
  const ref = <T,>(reference: T, own: T): T => (exact ? reference : own);
  const video: CardVideo = p.settings?.video ?? { cover: null, clips: [] };
  const topGallery = video.showGalleryPhotos === false ? [] : gallery;
  const words = name.trim().split(/\s+/);
  const first = words[0] ?? "";
  const main = acts[0];
  const rest = acts.slice(1);
  const blank = `linear-gradient(135deg, ${mixHex(c.bg, "#FFFFFF", 0.14)}, ${mixHex(c.bg, "#FFFFFF", 0.04)})`;

  const cover: VideoMedia = {
    video: video.cover?.url, fit: video.cover?.fit, photo: p.coverUrl || null, label: video.cover?.label, seconds: video.cover?.seconds,
    position: p.coverUrl ? `center ${p.coverOffsetY ?? 0}%` : "center", flip: !!p.coverUrl && p.coverFlipX,
  };
  /** Extra clips, each falling back to the gallery photo in the same place. */
  const extras = (n: number): VideoMedia[] => Array.from({ length: n }, (_, i): VideoMedia | null => {
    const clip = video.clips[i], photo = topGallery[i];
    if (clip) return { video: clip.url, fit: clip.fit, label: clip.label, seconds: clip.seconds };
    return photo ? { photo: photo.url, label: photo.caption } : null;
  }).filter(Boolean) as VideoMedia[];
  const fonts = VIDEO_FONT_URL[id] ? <FontLink href={VIDEO_FONT_URL[id]} /> : null;
  /** Editor only: where the sound button will be once there is a video. */
  const addVideo = (label = "Add a cover video", style: React.CSSProperties = {}) => p.editor && !video.cover
    ? <span data-editor-hint style={{ ...pill, background: "#0b1228", backdropFilter: "none", WebkitBackdropFilter: "none", border: "1.5px dashed #fff", padding: "4px 9px", ...style }}>{label}</span> : null;
  const sub = dot(company, city);
  /** The reference's "Example" label, on example cards only. */
  const ex = (style: React.CSSProperties) => example
    ? <span data-card-example style={{ fontSize: 11, lineHeight: "normal", padding: "4px 9px", borderRadius: 999, flex: "none", ...style }}>Example</span> : null;
  /** The logo (or, in the editor, the prompt to add one) on a line of its own. */
  const logoRow = (ink: string, gap: number) => { const el = logoOr(30, {}, ink); return el ? <div data-logo-row style={{ marginBottom: gap, lineHeight: 0 }}>{el}</div> : null; };

  // The reference is set in plain type: the app's own tighter letter spacing and alternate letters stay off these cards.
  const type: React.CSSProperties = { lineHeight: "normal", letterSpacing: "normal", fontFeatureSettings: "normal" };

  switch (id) {
    // ─── Reel: the video fills the screen; buttons down the right, name and caption bottom left ───
    case "reel": {
      const slides = [cover, ...topGallery.slice(0, 2).map((g): VideoMedia => ({ photo: g.url, label: g.caption }))];
      const rail = ["call", "text", "book"].map((k) => acts.find((a) => a.id === k)).filter(Boolean) as CardAction[];
      const bottom = [acts.find((a) => a.id === "book"), acts.find((a) => a.id === "quote")].filter(Boolean) as CardAction[];
      const two = bottom.length ? bottom : acts.slice(0, 2);
      const rb: React.CSSProperties = { width: 52, flexDirection: "column", gap: 4, fontSize: 11, fontWeight: 600, lineHeight: "normal", color: "#fff", minHeight: 0 };
      const circle: React.CSSProperties = { width: 52, height: 52, borderRadius: "50%", background: "rgba(255,255,255,.16)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,.25)", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "content-box", flex: "none" };
      return top({ color: "#fff", overflow: "hidden", ...type, background: "#000" }, <>
        {fonts}
        {/* The card's height: the reference's 844 on a 390 wide phone, and never taller than the screen, so the buttons along the bottom are in reach. */}
        <div aria-hidden className="v2v-reel-h" />
        <VideoFrame bus={bus} media={slides} lead advance still={p.still} blank={blank} />
        <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(0,0,0,.45),transparent 22%,transparent 55%,rgba(0,0,0,.85))" }} />
        {slides.length > 1 && <ReelBars bus={bus} count={slides.length} still={p.still || p.editor} />}
        <div style={{ position: "absolute", top: 26, left: 14, right: 14, display: "flex", justifyContent: "space-between", alignItems: "center", zIndex: 3 }}>
          <SoundPill bus={bus} />
          {addVideo()}
          <span style={{ marginLeft: "auto", display: "flex" }}>{ex({ background: "rgba(0,0,0,.4)", color: "#e5e7eb" })}</span>
        </div>
        <div data-card-actions="v2-rail" style={{ position: "absolute", right: 14, bottom: 150, display: "flex", flexDirection: "column", gap: 16, zIndex: 2 }}>
          {rail.map((a, i) => {
            const I = RAIL_ICON[a.id] ?? Phone;
            const hot = i === 0 ? { background: c.brand, borderColor: c.brand } : {};
            return btn(a, rb, <><span style={{ ...circle, ...hot }}><I size={22} color={i === 0 ? readableOn(c.brand) : "#fff"} strokeWidth={2} aria-hidden /></span>{a.id === "book" ? "Book" : a.label}</>, a.label);
          })}
          <ShareRail url={p.cardUrl} title={name} style={{ ...rb, display: "flex", alignItems: "center" }} circle={circle} />
        </div>
        <div style={{ position: "absolute", left: 16, right: 86, bottom: 100, zIndex: 2 }}>
          {logoRow("#fff", 10)}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {avatar(48, { border: "2px solid #fff" })}
            <div style={{ minWidth: 0, flex: 1 }}>
              {h1({ fontSize: 18, fontWeight: 800, lineHeight: "normal", letterSpacing: "normal", color: "#fff" }, name)}
              {sub && para({ fontSize: 12.5, opacity: 0.85 }, sub)}
            </div>
          </div>
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 14, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }, aboutText)
            : hint("Add a line or two about your work", "#fff"), { marginTop: 12 })}
        </div>
        {two.length > 0 && (
          <div data-card-actions="v2" style={{ position: "absolute", left: 14, right: 14, bottom: 22, display: "flex", alignItems: "flex-start", gap: 8, zIndex: 2 }}>
            {two.map((a, i) => btn(a, i === 0
              ? { flex: two.length > 1 ? 1.4 : 1, height: 54, borderRadius: 16, background: "#fff", color: "#0b1228", fontWeight: 800, fontSize: 16 }
              : { flex: 1, height: 56, borderRadius: 16, background: "rgba(255,255,255,.16)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,.3)", color: "#fff", fontWeight: 700, fontSize: 16 },
              longLabel(a)))}
          </div>
        )}
      </>);
    }

    // ─── Split Screen: the player on top, a white card over its lower edge, the other clips to tap ───
    case "video-split": {
      const media = [cover, ...extras(3)];
      const ink = ref("#0b1228", c.strong), soft = ref("#64748b", c.muted);
      const tint = ref("#eef2ff", c.tint), tintInk = ref("#1e3a8a", c.tintInk);
      const bookBg = ref("#1d4ed8", c.brand);
      const heading = txt("moreHeading") || (media.slice(1).some((m) => m.video) ? "More videos" : "More photos");
      const three = acts.slice(0, 3);
      return top({ color: ink, overflow: "hidden", ...type, paddingBottom: 28 }, <>
        {fonts}
        <div style={{ position: "relative", height: "min(470px, 120.5cqw)", overflow: "hidden", borderRadius: "0 0 32px 32px" }}>
          <VideoFrame bus={bus} media={media} lead still={p.still} blank={blank} />
          <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(0,0,0,.35),transparent 30%,transparent 70%,rgba(0,0,0,.35))" }} />
          <div style={{ position: "absolute", top: 16, left: 16, right: 16, display: "flex", justifyContent: "space-between", gap: 8 }}>
            <NowPlaying bus={bus} media={media} prefix={txt("nowPlaying")} style={{ minWidth: 0 }} />
            {addVideo()}
          </div>
          <div style={{ position: "absolute", left: 16, right: 16, bottom: 58, display: "flex", alignItems: "center", gap: 10 }}>
            <VideoBar bus={bus}><SoundPill bus={bus} text={false} style={{ padding: 6 }} /></VideoBar>
          </div>
        </div>
        <div style={{ position: "relative", margin: "-50px 16px 0", background: ref("#fff", c.surface), borderRadius: 26, padding: 20, boxShadow: "0 24px 50px -24px rgba(11,18,40,.45)" }}>
          {logoRow(ink, 12)}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {avatar(56, { borderRadius: 18 })}
            <div style={{ flex: 1, minWidth: 0 }}>
              {h1({ fontFamily: F1, fontWeight: 700, fontSize: 22, lineHeight: "normal", letterSpacing: "normal", color: ink }, name)}
              {sub && para({ fontSize: 13, color: soft }, sub)}
            </div>
            {ex({ background: ref("#eef2ff", c.tint), color: ref("#475569", c.tintInk) })}
          </div>
          {three.length > 0 && (
            <div data-card-actions="v2" style={{ display: "grid", gridTemplateColumns: three.length === 3 ? "1.4fr 1fr 1fr" : `repeat(${three.length}, minmax(0, 1fr))`, gap: 8, marginTop: 16 }}>
              {three.map((a, i) => btn(a, i === 0
                ? { height: 52, borderRadius: 14, background: bookBg, color: ref("#fff", readableOn(bookBg)), fontWeight: 700, fontSize: 16, padding: "0 6px" }
                : { height: 52, borderRadius: 14, background: tint, color: tintInk, fontWeight: 600, fontSize: 16, padding: "0 6px" },
                a.id === "book" && /^book( now| a time| online)?$/i.test(a.label.trim()) ? "Book" : a.label))}
            </div>
          )}
          {media.length > 1
            ? <>
                {para({ marginTop: 16, fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: ref("#c2410c", c.accInk) }, heading)}
                <ClipRow bus={bus} media={media} />
              </>
            : hint(video.showGalleryPhotos === false ? "Add extra clips and they show here" : "Add extra clips or gallery photos and they show here", ref("#1e3a8a", c.brandInk), { marginTop: 16 })}
        </div>
      </>);
    }

    // ─── Video Bubble: a round video of the pro saying hello, inside a turning ring ───
    case "video-bubble": {
      const ink = ref("#1c1917", c.strong), soft = ref("#78716c", c.muted), body = ref("#57534e", c.text), edge = ref("#f1e4d8", c.line);
      const accent = ref("#c2410c", inkOn([c.bg], { prefer: c.acc }));
      const mainBg = ref("#1c1917", c.brand);
      const ring = ref(["#f97316", "#ec4899", "#2563eb"], [c.acc, mixHex(c.acc, c.brand, 0.5), c.brand]);
      const secs = video.cover?.seconds ? Math.round(video.cover.seconds) : 0;
      const hello = txt("hello") || (secs ? `My ${secs}-second hello` : "");
      const greeting = txt("greeting");
      const three = rest.slice(0, 3);
      const face: VideoMedia = { video: video.cover?.url, fit: video.cover?.fit, photo: p.avatarUrl || null, seconds: video.cover?.seconds };
      return top({ color: ink, overflow: "hidden", ...type, textAlign: "center", paddingBottom: 44, background: ref("radial-gradient(120% 70% at 50% 0%,#fff1e6,#fffaf5 60%)", `radial-gradient(120% 70% at 50% 0%, ${mixHex(c.acc, c.bg, 0.9)}, ${c.bg} 60%)`) }, <>
        {fonts}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, padding: "18px 18px 0", minHeight: 15 }}>
          {company ? para({ fontSize: 12, fontWeight: 700, letterSpacing: ".14em", textTransform: "uppercase", color: accent, textAlign: "left" }, company) : <span />}
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {logoOr(26, {}, accent)}
            {ex({ background: ref("#fff", c.surface), border: `1px solid ${edge}`, color: soft })}
          </span>
        </div>
        <div style={{ position: "relative", width: "min(250px, 64.1cqw)", aspectRatio: "1 / 1", margin: "36px auto 0" }}>
          <svg className="v2v-ring" viewBox="0 0 250 250" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
            <defs><linearGradient id="v2v-ring-g" x1="0" x2="1"><stop offset="0" stopColor={ring[0]} /><stop offset=".5" stopColor={ring[1]} /><stop offset="1" stopColor={ring[2]} /></linearGradient></defs>
            <circle cx="125" cy="125" r="120" fill="none" stroke="url(#v2v-ring-g)" strokeWidth="6" strokeDasharray="600 160" strokeLinecap="round" />
          </svg>
          <div data-card-avatar style={{ position: "absolute", inset: "5.6%", borderRadius: "50%", overflow: "hidden", boxShadow: `0 30px 60px -28px ${ref("rgba(194,65,12,.6)", x.c.deep)}` }}>
            <VideoFrame bus={bus} media={[face]} lead still={p.still} blank={blank} />
          </div>
          <SoundPill bus={bus} off="Tap for sound" on="Tap to mute" style={{ position: "absolute", left: "50%", bottom: 22, transform: "translateX(-50%)" }} />
          {addVideo("Add your intro video", { position: "absolute", left: "50%", bottom: 22, transform: "translateX(-50%)" })}
        </div>
        {hello && para({ margin: "22px 0 0", fontSize: 13, color: soft }, `▶ ${hello}`)}
        {h1({ margin: `${hello ? 8 : 22}px 18px 0`, fontFamily: F1, fontSize: "clamp(32px, 10.77cqw, 42px)", fontWeight: 700, letterSpacing: "-.02em", lineHeight: "normal", color: ink },
          greeting ? (/[.!?]$/.test(greeting) ? greeting : `${greeting}.`) : name, name)}
        {on("about") && (aboutText || p.editor) && part("about", aboutText
          ? para({ fontSize: 15, lineHeight: 1.5, color: body }, aboutText)
          : hint("Add a line or two about your work", accent), { margin: "8px 28px 0" })}
        {main && (
          <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 10, padding: "24px 22px 0" }}>
            {btn(main, { height: 56, borderRadius: 999, background: mainBg, color: ref("#fff", readableOn(mainBg)), fontWeight: 700, fontSize: 16, padding: "0 16px" },
              main.id === "book" && longLabel(main) === "Book a time" && first ? `Book a time with ${first}` : longLabel(main))}
            {three.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${three.length}, minmax(0, 1fr))`, gap: 10 }}>
                {three.map((a) => btn(a, { height: 52, borderRadius: 999, background: ref("#fff", c.surface), border: `1px solid ${edge}`, color: ink, fontWeight: 600, fontSize: 16, padding: "0 6px" },
                  a.id === "quote" && /^((get|request) a )?quote$/i.test(a.label.trim()) ? "Quote" : a.label))}
              </div>
            )}
          </div>
        )}
      </>);
    }

    // ─── Letterbox: a widescreen band of video, a tall condensed name, film credits ───
    case "letterbox": {
      const ink = ref("#f5f5f4", "#FFFFFF"), sub2 = ref("#a8a29e", c.muted), tagline = ref("#d6d3d1", c.text);
      const label = inkOn([c.bg], { prefer: ref("#78716c", c.muted) });
      const rule = ref("#292524", c.line), edge = ref("#44403c", mixHex(c.line, "#FFFFFF", 0.18));
      const strip = ref("#8a847d", c.muted);
      const mainBg = ref("#f5f5f4", c.brand);
      const days = (() => { const h = (p.hours ?? "").trim(); const i = h.indexOf(", "); return i === -1 ? h : h.slice(0, i); })();
      const credits: Array<[string, string]> = ([[txt("starringLabel"), name], [txt("locationLabel"), city ?? ""], [txt("showingLabel"), days]] as Array<[string, string]>).filter(([, v]) => v.trim());
      const two = rest.slice(0, 2);
      const caps: React.CSSProperties = { textTransform: "uppercase", letterSpacing: ".14em" };
      const presents = [company || name, txt("presents")].filter(Boolean).join(" ");
      return top({ color: ink, overflow: "hidden", ...type, paddingBottom: 30 }, <>
        {fonts}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "18px 18px 0", minHeight: 24, boxSizing: "content-box" }}>
          {para({ fontSize: 10.5, letterSpacing: ".34em", textTransform: "uppercase", color: sub2 }, presents)}
          {logoOr(24, {}, sub2)}
        </div>
        <div style={{ position: "relative", marginTop: 26, height: "min(164px, 42.05cqw)", overflow: "hidden" }}>
          <VideoFrame bus={bus} media={[cover]} lead still={p.still} blank={blank} filter="contrast(1.08) saturate(.85)" />
          <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,rgba(0,0,0,.5),transparent 40%,transparent 60%,rgba(0,0,0,.5))" }} />
          <SoundPill bus={bus} text={false} style={{ position: "absolute", right: 10, bottom: 10 }} />
          {addVideo(undefined, { position: "absolute", right: 10, bottom: 10 })}
        </div>
        <div aria-hidden style={{ height: 1, background: `linear-gradient(90deg,transparent,${ref("#57534e", c.muted)},transparent)` }} />
        <div style={{ textAlign: "center", padding: "26px 22px 0", position: "relative" }}>
          {h1({ fontFamily: F1, fontSize: "clamp(56px, 22.56cqw, 88px)", fontWeight: 700, lineHeight: 0.86, letterSpacing: ".04em", color: ink },
            words.length === 2 ? <>{nameWords(words[0])}{" "}<br />{nameWords(words[1])}</> : name, name)}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontFamily: `'${p.theme.fonts.taglineFont || "Cormorant Garamond"}', Georgia, serif`, fontStyle: "italic", fontWeight: 400, fontSize: 21, color: tagline }, aboutText)
            : hint("Add a line about your work", ink), { marginTop: 10 })}
        </div>
        {credits.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${credits.length}, minmax(0, 1fr))`, margin: "26px 22px 0", borderTop: `1px solid ${rule}`, borderBottom: `1px solid ${rule}`, textAlign: "center" }}>
            {credits.map(([l, v], i) => (
              <div key={l} style={{ padding: "12px 4px", borderLeft: i > 0 ? `1px solid ${rule}` : undefined, minWidth: 0 }}>
                {para({ fontSize: 9.5, letterSpacing: ".24em", textTransform: "uppercase", color: label }, l)}
                {para({ fontSize: 13, marginTop: 4 }, v)}
              </div>
            ))}
          </div>
        )}
        {main && (
          <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 10, padding: "24px 22px 0" }}>
            {btn(main, { height: 54, background: mainBg, color: ref("#0a0a0a", readableOn(mainBg)), fontWeight: 700, fontSize: 13, ...caps }, longLabel(main))}
            {two.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${two.length}, minmax(0, 1fr))`, gap: 10 }}>
                {two.map((a) => btn(a, { height: 52, border: `1px solid ${edge}`, color: ink, fontWeight: 600, fontSize: 12, padding: "0 6px", ...caps }, longLabel(a)))}
              </div>
            )}
          </div>
        )}
        {services.length > 0 && para({ textAlign: "center", margin: "20px 0 0", padding: "0 4px", fontSize: 10.5, letterSpacing: ".3em", textTransform: "uppercase", color: strip },
          services.slice(0, 4).map((s) => s.name).join(" · "))}
        <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.09, mixBlendMode: "overlay", backgroundImage: GRAIN }} />
      </>);
    }

    // ─── Showcase Wall: three clips playing side by side, the pro's card under them ───
    case "video-showcase":
    default: {
      const more = extras(2);
      // The pro's own colours, deepened until white reads on both ends.
      const tileFill = fillOn([mixHex(c.brand, "#050B1A", 0.5), mixHex(c.acc, "#050B1A", 0.6)], { ink: "#FFFFFF" });
      const tileBg = ref("linear-gradient(135deg,#1e3a8a,#312e81)", `linear-gradient(135deg, ${tileFill.stops.join(", ")})`);
      const tileInk = ref("#fff", tileFill.color);
      const sub2 = ref("#c7d2fe", inkOn(tileFill.stops, { prefer: mixHex(c.brand, "#FFFFFF", 0.78) }));
      const grad = fillOn([c.brand, c.acc]);
      const mainBg = ref("linear-gradient(90deg,#2563eb,#7c3aed)", `linear-gradient(90deg, ${grad.stops.join(", ")})`);
      const glass: React.CSSProperties = { background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.15)", color: "#fff", fontWeight: 600, fontSize: 16, padding: "0 6px" };
      const tile: React.CSSProperties = { position: "relative", overflow: "hidden", borderRadius: 18 };
      const tag: React.CSSProperties = { position: "absolute", left: 8, bottom: 8, maxWidth: "calc(100% - 16px)" };
      const name1 = cover.label;
      const second = rest.slice(0, 1), lower = rest.slice(1, 3);
      return top({ color: "#fff", overflow: "hidden", ...type, paddingBottom: 30 }, <>
        {fonts}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "min(200px, 51.28cqw) min(130px, 33.33cqw) min(130px, 33.33cqw)", gap: 6, padding: 6 }}>
          <div style={{ ...tile, gridRow: more.length ? "span 2" : "span 2", gridColumn: more.length ? undefined : "span 2" }}>
            <VideoFrame bus={bus} media={[cover]} lead still={p.still} blank={blank} />
            <SoundPill bus={bus} off={name1 || "Sound on"} on={name1 || "Sound off"} style={tag} />
            {addVideo(undefined, tag)}
          </div>
          {more.map((m, i) => (
            <div key={i} style={{ ...tile, gridRow: more.length === 1 ? "span 2" : undefined }}>
              <VideoFrame bus={bus} media={[m]} pick={0} still={p.still} blank={blank} delay={-4 * (i + 1)} />
              {m.label && <span style={{ ...pill, ...tag, display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{m.video ? `▶ ${m.label}` : m.label}</span>}
            </div>
          ))}
          <div style={{ ...tile, gridColumn: "span 2", display: "flex", alignItems: "center", gap: 12, padding: 14, background: tileBg }}>
            {avatar(60, { borderRadius: 16 })}
            <div style={{ flex: 1, minWidth: 0 }}>
              {h1({ fontFamily: F1, fontWeight: 700, fontSize: 22, lineHeight: "normal", letterSpacing: "normal", color: tileInk }, name)}
              {sub && para({ fontSize: 12.5, color: sub2 }, sub)}
            </div>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
              {logoOr(30, {}, tileInk)}
              {ex({ background: "rgba(255,255,255,.12)", color: ref("#e0e7ff", sub2) })}
            </span>
          </div>
        </div>
        <div style={{ padding: "14px 16px 0" }}>
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 14, lineHeight: 1.5, color: ref("#cbd5e1", c.text) }, aboutText)
            : hint("Add a line or two about your work", "#fff"))}
          {main && (
            <div data-card-actions="v2">
              <div style={{ display: "grid", gridTemplateColumns: second.length ? "1.4fr 1fr" : "1fr", alignItems: "start", gap: 8, marginTop: 16 }}>
                {btn(main, { height: 54, borderRadius: 16, background: mainBg, color: ref("#fff", grad.color), fontWeight: 700, fontSize: 16, padding: "0 6px" }, longLabel(main))}
                {second.map((a) => btn(a, { height: 56, borderRadius: 16, ...glass }, longLabel(a)))}
              </div>
              {lower.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${lower.length}, minmax(0, 1fr))`, gap: 8, marginTop: 8 }}>
                  {lower.map((a) => btn(a, { height: 50, borderRadius: 14, ...glass }, longLabel(a)))}
                </div>
              )}
            </div>
          )}
        </div>
      </>);
    }
  }
}

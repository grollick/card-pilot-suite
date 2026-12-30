import React, { useState } from "react";
import { Zap } from "lucide-react";
import { contrastRatio, legibleOn, mixHex, readableOn, isDarkHex } from "@/lib/cardTokens";
import { fillOn, inkOn, over } from "@/lib/cardInk";

/** Ink for a see-through white pane: the wanted colour, moved until it reads on the pane over each colour that can lie under it. */
const paneInk = (alpha: number, want: string, ...unders: string[]) => inkOn(unders.map((u) => over(`rgba(255,255,255,${alpha})`, u)), { prefer: want });
/** A stage colour blended toward another, but never so far that the ink stops reading on it. */
export const stageMix = (base: string, toward: string, t: number, ink = "#FFFFFF", min = 7): string => {
  for (let x = t; x > 0.02; x -= 0.03) { const m = mixHex(base, toward, x); if (contrastRatio(ink, m) >= min) return m; }
  return base;
};
import { MotionCanvas } from "./CardMotionCanvas";
import { nameWords, withCardText } from "./CardTemplateV2Parts";
import type { CardAction } from "./CardTemplateHero";
import type { CardTemplateV2Props } from "./CardTemplateV2";

/**
 * The Motion templates: twelve Pro looks where the card itself moves. CardTemplateV2 works
 * out the pro's content, colours and shared pieces and hands them over as a kit; each case
 * below is one template. Everything that moves is a `v2m-` class in index.css (transform
 * and opacity only) or the one small canvas, so reduced motion, a picker side slide and an
 * off-screen card all show the same finished, still layout.
 */

type Style = React.CSSProperties;
export interface MotionKit {
  p: CardTemplateV2Props;
  id: string;
  top: (style: Style, children: React.ReactNode) => React.ReactElement;
  h1: (style: Style, children: React.ReactNode, label?: string) => React.ReactElement;
  para: (style: Style, children: React.ReactNode) => React.ReactElement;
  btn: (a: CardAction, style: Style, children: React.ReactNode, label?: string) => React.ReactElement;
  avatar: (size: number | string, style?: Style) => React.ReactElement;
  hint: (label: string, ink?: string, style?: Style) => React.ReactElement | null;
  part: (sid: string, children: React.ReactNode, style?: Style) => React.ReactElement;
  photos: (o: { h: number; radius: number; gap: number; border?: string }) => React.ReactNode;
  icon: (aid: string, size: number, color: string) => React.ReactNode;
  txt: (key: string) => string;
  on: (sid: string) => boolean;
  callLabel: (a: CardAction) => string;
  dot: (...parts: Array<string | null | undefined>) => string;
  rgba: (hex: string, a: number) => string;
  c: { bg: string; brand: string; acc: string; surface: string; strong: string; text: string; muted: string; line: string; brandInk: string; tint: string; tintInk: string; accInk: string; deep: string };
  F1: string; F2: string;
  name: string; company: string; profession: string; city?: string | null;
  aboutText: string;
  services: Array<{ name?: string; price?: string }>;
  gallery: Array<{ url: string; caption?: string }>;
  acts: CardAction[];
  callAct?: CardAction;
  quoteAct?: CardAction;
}

const srOnly: Style = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };
const fill: Style = { position: "absolute", inset: 0 };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** How long typed or hopping text may take, start to finish. */
export const KINETIC_MAX_SECONDS = 3;

/** One delay per character, so that the last one lands inside the limit however long the text is. */
export function typingStep(total: number, each = 0.035, limit = KINETIC_MAX_SECONDS - 0.4): number {
  return total <= 1 ? 0 : Math.min(each, limit / total);
}

/**
 * As many whole items as fit in the room, joined, with "…" when some are left out.
 * An item is never cut in the middle of a word; one that is too long alone is cut after a whole word.
 */
export function wholeItems(items: string[], room: number, sep = " · "): string {
  let out = "";
  for (let i = 0; i < items.length; i++) {
    const next = out ? out + sep + items[i] : items[i];
    if (next.length <= room) { out = next; continue; }
    if (out) return `${out} …`;
    const words = items[i].split(/\s+/);
    let cut = words[0];
    for (let w = 1; w < words.length && `${cut} ${words[w]}`.length <= room; w++) cut += ` ${words[w]}`;
    return `${cut}${cut.length < items[i].length || items.length > 1 ? " …" : ""}`;
  }
  return out;
}

/** Enough copies of a short list to fill a scrolling strip. */
const filled = (items: string[], atLeast = 6) => {
  if (!items.length) return items;
  const out: string[] = [];
  while (out.length < atLeast) out.push(...items);
  return out;
};

/** A strip that scrolls sideways for ever: the same run twice, moved by half its width. */
function MarqueeRaw({ items, sep, sepColor, gap, back, style }: { items: string[]; sep: string; sepColor?: string; gap: number; back?: boolean; style?: Style }) {
  const run = filled(items);
  const half = (hidden: boolean) => run.map((x, i) => (
    <React.Fragment key={`${hidden ? "b" : "a"}${i}`}>
      <span aria-hidden={hidden || i >= items.length || undefined}>{x}</span>
      <span aria-hidden style={{ color: sepColor }}>{sep}</span>
    </React.Fragment>
  ));
  return (
    <div className={back ? "v2m-marq-back" : "v2m-marq"} style={{ display: "flex", width: "max-content", gap, whiteSpace: "nowrap", ...style }}>
      {half(false)}{half(true)}
    </div>
  );
}

/** Radar: the visitor's postal code or ZIP, handed to the quote request. */
function CoveredPillRaw({ onAsk, c, font }: { onAsk?: (code: string) => void; c: { field: string; line: string; ink: string; brand: string; onBrand: string }; font: string }) {
  const [code, setCode] = useState("");
  return (
    <form data-v2-covered-form onSubmit={(e) => { e.preventDefault(); if (onAsk && code.trim()) onAsk(code.trim()); }}
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 8px", margin: "18px 22px 0", minHeight: 52, padding: "3px 6px 3px 16px", borderRadius: 26, background: c.field, border: `1px solid ${c.line}`, boxSizing: "border-box" }}>
      {/* On a narrow card the button drops under the field, so the placeholder is never cut off. */}
      <label style={{ flex: "1 1 150px", minWidth: 0, display: "flex" }}>
        <span style={srOnly}>Your postal code or ZIP</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={10} autoComplete="postal-code" placeholder="ZIP or postal code"
          style={{ flex: 1, minWidth: 0, width: "100%", height: 44, border: 0, background: "transparent", color: c.ink, fontFamily: font, fontSize: 16, outline: "none" }} />
      </label>
      <button type="submit" data-v2-covered
        style={{ flex: "1 0 auto", height: 44, minHeight: 44, padding: "0 16px", border: "none", borderRadius: 999, background: c.brand, color: c.onBrand, fontFamily: font, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Am I covered?</button>
    </form>
  );
}

const Marquee = withCardText(MarqueeRaw);
const CoveredPill = withCardText(CoveredPillRaw);

/** A value that may wrap after a slash ("CEO/" then "Founder") but never inside a word. */
const softBreaks = (v: string): React.ReactNode => v.split(/(?<=\/)(?=.)/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

export function drawMotionTemplate(k: MotionKit): React.ReactElement {
  const { p, id, top, h1, para, btn, avatar, hint, part, photos, txt, on, callLabel, dot, rgba, c, F1, F2, name, company, profession, city, aboutText, services, gallery, acts, callAct, quoteAct } = k;
  const { bg, brand, acc, surface, strong, text, muted, line, brandInk, tint, tintInk, accInk, deep } = c;
  const words = name.trim().split(/\s+/).filter(Boolean);
  const others = acts.filter((a) => a !== callAct);
  const serviceNames = services.map((s) => (s.name ?? "").trim()).filter(Boolean);
  const chips = (style: Style, wrap: Style = {}) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", ...wrap }}>
      {serviceNames.map((s, i) => <span key={i} style={{ fontSize: 14, fontWeight: 600, padding: "8px 13px", borderRadius: 999, overflowWrap: "anywhere", ...style }}>{s}</span>)}
    </div>
  );
  /** The name with each word on its own line; a space between keeps it one readable name. */
  const lines = (fn: (word: string, i: number) => React.ReactNode) => (words.length > 2 ? [words[0], words.slice(1).join(" ")] : words)
    .map((w, i) => <React.Fragment key={i}>{i > 0 && " "}<span style={{ display: "block" }}>{fn(w, i)}</span></React.Fragment>);

  switch (id) {
    // ─── Water: waves along the bottom, bubbles rising behind, rings round the photo, buttons that bob ───
    case "water": {
      const low = mixHex(brand, bg, 0.72);
      const navy = mixHex(brand, "#050B1A", 0.55);
      const ink = legibleOn(navy, low);
      const main = others.filter((a) => a.id === "quote" || a.id === "book");
      const small = others.filter((a) => !main.includes(a));
      const onWater = readableOn(brand);
      return top({ background: `linear-gradient(180deg, ${bg} 0%, ${low} 100%)`, color: ink, overflow: "hidden" }, <>
        <MotionCanvas mode="bubbles" still={p.still} color="#FFFFFF" />
        <div style={{ position: "relative", display: "flex", justifyContent: "center", paddingTop: 48 }}>
          <div style={{ position: "relative", width: 128, height: 128 }}>
            <span aria-hidden className="v2m-ripple" style={{ ...fill, borderRadius: "50%", border: `2px solid ${acc}` }} />
            <span aria-hidden className="v2m-ripple" style={{ ...fill, borderRadius: "50%", border: `2px solid ${acc}`, animationDelay: "1.3s" }} />
            {avatar(128, { position: "relative", border: "5px solid #FFFFFF", boxShadow: `0 12px 28px ${rgba(brand, 0.3)}` })}
          </div>
        </div>
        <div style={{ position: "relative", textAlign: "center", padding: "0 24px" }}>
          {h1({ marginTop: 18, fontSize: "clamp(28px, 9.2cqw, 36px)", fontWeight: 800, letterSpacing: "-0.02em", color: ink }, name)}
          {dot(company || profession, city) && para({ marginTop: 4, fontSize: 15, color: legibleOn(mixHex(brand, navy, 0.3), low) }, dot(company || profession, city))}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 16, fontWeight: 500, lineHeight: 1.45, color: ink }, aboutText)
            : hint("Add a line or two about your work", ink), { marginTop: 12 })}
        </div>
        {(callAct || main.length > 0) && (
          <div data-card-actions="v2" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 10, padding: "22px 26px 0" }}>
            {[callAct, ...main].filter(Boolean).map((a, i) => (
              <div key={a!.id} className="v2m-bob" style={{ animationDelay: `${i * 0.4}s` }}>
                {btn(a!, i === 0 && a === callAct
                  ? { width: "100%", height: 54, borderRadius: 999, background: navy, color: readableOn(navy), fontSize: 16, boxShadow: `0 10px 22px ${rgba(navy, 0.3)}` }
                  : { width: "100%", height: 54, borderRadius: 999, background: "rgba(255,255,255,0.88)", color: paneInk(0.88, ink, bg, low), fontSize: 16 }, a === callAct ? callLabel(a!) : a!.label)}
              </div>
            ))}
          </div>
        )}
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? chips({ background: "rgba(255,255,255,0.6)", color: paneInk(0.6, ink, bg, low) })
          : hint("Add your services", ink), { position: "relative", padding: "20px 24px 0" })}
        <div style={{ position: "relative", height: 150, marginTop: 26, overflow: "hidden" }}>
          <svg aria-hidden className="v2m-wave-back" viewBox="0 0 780 170" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: 0, width: "200%", height: "100%" }}>
            <path d="M0 60 C 65 30 130 30 195 60 C 260 90 325 90 390 60 C 455 30 520 30 585 60 C 650 90 715 90 780 60 L780 170 L0 170 Z" fill={mixHex(brand, low, 0.45)} />
          </svg>
          <svg aria-hidden className="v2m-wave" viewBox="0 0 780 170" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: 0, width: "200%", height: "100%" }}>
            <path d="M0 85 C 65 60 130 60 195 85 C 260 110 325 110 390 85 C 455 60 520 60 585 85 C 650 110 715 110 780 85 L780 170 L0 170 Z" fill={brand} />
          </svg>
          {small.length > 0 && (
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 6, display: "flex", justifyContent: "center", gap: 14 }}>
              {small.map((a) => btn(a, { width: 44, height: 44, borderRadius: "50%", color: onWater }, k.icon(a.id, 24, onWater) ?? <span>{a.label.charAt(0)}</span>, a.label))}
            </div>
          )}
        </div>
      </>);
    }

    // ─── Kinetic: the name hops in letter by letter, services roll in a slot and along a slanted strip ───
    case "kinetic": {
      const letters = words.join("").length;
      const each = typingStep(letters, 0.08, KINETIC_MAX_SECONDS - 0.9);
      let n = 0;
      const slot = serviceNames.slice(0, 4);
      const accentInk = legibleOn(acc, bg);
      const band = isDarkHex(strong) ? strong : deep;
      return top({ overflow: "hidden" }, <>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "18px 22px 0" }}>
          {avatar(42)}
          {(company || profession) && <span style={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{company || profession}</span>}
        </div>
        {h1({ margin: "36px 22px 0", fontSize: "clamp(34px, 19.5cqw, 76px)", lineHeight: 0.95, fontWeight: 800, letterSpacing: "-0.04em" },
          lines((w, i) => (
            <span aria-hidden style={{ color: i > 0 ? brandInk : undefined }}>
              {nameWords(w, undefined, (part) => [...part].map((ch, j) => <span key={j} className="v2m-hop" style={{ display: "inline-block", animationDelay: `${(n++ * each).toFixed(2)}s` }}>{ch}</span>))}
            </span>
          )), name)}
        {slot.length > 0 && (
          <div data-v2-slot style={{ margin: "24px 22px 0", fontFamily: F1, fontSize: "clamp(22px, 8.7cqw, 34px)", fontWeight: 700, letterSpacing: "-0.02em", display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "0 10px", lineHeight: 1.2 }}>
            <span>{txt("lead")}</span>
            <span style={{ position: "relative", display: "inline-block", height: "1.2em", maxWidth: "100%", overflow: "hidden", color: accentInk }}>
              <span className={slot.length > 1 ? `v2m-slot-${slot.length}` : undefined} style={{ display: "flex", flexDirection: "column" }}>
                {slot.map((s, i) => <span key={i} aria-hidden={i > 0 || undefined} style={{ height: "1.2em", lineHeight: "1.2em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s}.</span>)}
              </span>
            </span>
          </div>
        )}
        <span aria-hidden className="v2m-draw" style={{ display: "block", margin: "10px 22px 0", height: 4, width: 120, background: acc, borderRadius: 2 }} />
        {on("about") && (aboutText || p.editor) && part("about", aboutText
          ? para({ fontSize: 16, lineHeight: 1.5, color: text }, aboutText)
          : hint("Add a line or two about your work"), { margin: "18px 22px 0" })}
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? (
            <div style={{ background: band, color: "#FFFFFF", padding: "14px 0", overflow: "hidden", transform: "rotate(-3deg)", margin: "0 -12px" }}>
              <Marquee items={serviceNames} sep="✦" sepColor={mixHex(acc, "#FFFFFF", 0.6)} gap={28} style={{ fontFamily: F1, fontSize: 22, fontWeight: 700 }} />
            </div>
          )
          : <div style={{ padding: "0 22px" }}>{hint("Add your services and they roll past here")}</div>, { marginTop: 28, borderRadius: 0 })}
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ padding: "34px 22px 0" }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${callAct && quoteAct && quoteAct !== callAct ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
              {callAct && btn(callAct, { height: 56, borderRadius: 16, background: brand, color: readableOn(brand), fontSize: 16 }, callLabel(callAct))}
              {quoteAct && quoteAct !== callAct && btn(quoteAct, { height: 56, borderRadius: 16, border: `2px solid ${strong}`, color: strong, fontSize: 16 }, quoteAct.label)}
            </div>
            {others.filter((a) => a !== quoteAct).map((a) => btn(a, { marginTop: 10, width: "100%", justifyContent: "space-between", height: 56, padding: "0 18px", borderRadius: 16, background: tint, color: tintInk, fontSize: 16, fontWeight: 600 }, <>{a.label}<span aria-hidden>→</span></>))}
          </div>
        )}
        {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", photos({ h: 92, radius: 16, gap: 8 }), { margin: "20px 22px 0" })}
      </>);
    }

    // ─── Tape: two strips of caution tape scrolling opposite ways, a turning ring of words round the photo ───
    case "tape": {
      const own = txt("tape").split(",").map((x) => x.trim()).filter(Boolean);
      const tapeA = own.length ? own : [callAct && callLabel(callAct), quoteAct?.label, others.find((a) => a.id === "book")?.label, p.isOnDuty ? "On duty" : "", city ?? ""].filter(Boolean) as string[];
      const tapeB = serviceNames.length ? serviceNames : [profession, company, name].filter(Boolean);
      const base = [profession || company || name, city || name].join(" · ") + " · ";
      let ring = base;
      while (ring.length < 34) ring += base;
      ring = ring.slice(0, Math.max(34, Math.min(ring.length, 44)));
      const onA = readableOn(brand), onB = readableOn(acc);
      const yellowInk = mixHex(acc, "#FFFFFF", 0.45);
      const tapeFont: Style = { fontFamily: F1, textTransform: "uppercase" };
      return top({ overflow: "hidden" }, <>
        <div aria-hidden={!tapeA.length || undefined} style={{ position: "relative", height: 196 }}>
          <div style={{ position: "absolute", left: -40, right: -40, top: 76, height: 40, background: brand, color: onA, transform: "rotate(-8deg)", overflow: "hidden", display: "flex", alignItems: "center", boxShadow: "0 6px 14px rgba(0,0,0,0.4)" }}>
            <Marquee items={tapeA.length ? tapeA : [name]} sep="■" gap={22} style={{ ...tapeFont, fontSize: 18 }} />
          </div>
          <div style={{ position: "absolute", left: -40, right: -40, top: 132, height: 34, background: acc, color: onB, transform: "rotate(5deg)", overflow: "hidden", display: "flex", alignItems: "center" }}>
            <Marquee back items={tapeB} sep="/" gap={22} style={{ ...tapeFont, fontSize: 15 }} />
          </div>
        </div>
        {/* On a narrow card the name drops under the photo instead of being squeezed beside it. */}
        <div style={{ position: "relative", padding: "14px 22px 0", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 16px" }}>
          <div style={{ position: "relative", width: 132, height: 132, flex: "none" }}>
            <svg aria-hidden className="v2m-turn-slow" width="132" height="132" viewBox="0 0 132 132" style={{ position: "absolute", inset: 0 }}>
              {[...ring].map((ch, i) => (
                <text key={i} x="66" y="15" textAnchor="middle" transform={`rotate(${((360 / ring.length) * i).toFixed(2)} 66 66)`} fill={yellowInk} style={{ fontFamily: F2, fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>{ch}</text>
              ))}
            </svg>
            {avatar(84, { position: "absolute", left: 24, top: 24, border: `3px solid ${brand}` })}
          </div>
          <div style={{ minWidth: 0, flex: "1 1 150px" }}>
            {h1({ fontSize: "clamp(26px, 9.2cqw, 36px)", lineHeight: 0.98, fontWeight: 400, textTransform: "uppercase" }, lines((w) => nameWords(w)))}
            {dot(company, city) && para({ marginTop: 8, fontSize: 14, color: text }, dot(company, city))}
          </div>
        </div>
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ position: "relative", padding: "28px 22px 0", display: "flex", flexDirection: "column", gap: 10 }}>
            {callAct && btn(callAct, { position: "relative", height: 72, borderRadius: 14, background: brand, color: onA, fontFamily: F1, fontSize: 24, fontWeight: 400, letterSpacing: "0.02em", textTransform: "uppercase" }, <>
              <span aria-hidden className="v2m-pulse" style={{ ...fill, borderRadius: 14, border: `3px solid ${brand}`, pointerEvents: "none" }} />
              <span style={{ position: "relative" }}>{callLabel(callAct)}</span>
            </>)}
            {others.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${others.length > 1 ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
                {others.map((a, i) => btn(a, { height: 52, borderRadius: 14, border: `2px solid ${i === 0 ? acc : line}`, color: i === 0 ? yellowInk : "#FFFFFF", fontFamily: F1, fontSize: 15, fontWeight: 400, textTransform: "uppercase", padding: "0 6px" }, a.label))}
              </div>
            )}
          </div>
        )}
        {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", photos({ h: 84, radius: 10, gap: 6 }), { position: "relative", margin: "22px 22px 0" })}
        {(p.hours || city) && (
          <div style={{ position: "relative", display: "grid", gridTemplateColumns: `repeat(${p.hours && city ? 2 : 1}, minmax(0, 1fr))`, gap: 10, padding: "16px 22px 0" }}>
            {[[txt("hoursHeading"), p.hours], [txt("areaHeading"), city]].filter(([, v]) => v).map(([label, v]) => (
              <div key={label as string} style={{ border: `1.5px solid ${line}`, borderRadius: 12, padding: "10px 12px" }}>
                {para({ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: yellowInk }, label)}
                {para({ marginTop: 3, fontSize: 14, fontWeight: 600, color: "#FFFFFF" }, v)}
              </div>
            ))}
          </div>
        )}
      </>);
    }

    // ─── Blob: a soft shape turning behind the photo, three dots drifting, rounded everything ───
    case "blob": {
      const shapeA = "58% 42% 36% 64% / 52% 38% 62% 48%", shapeB = "38% 62% 56% 44% / 40% 58% 42% 60%";
      const ink = legibleOn(mixHex(brand, "#0B1220", 0.72), bg);
      return top({ overflow: "hidden", color: ink }, <>
        <span aria-hidden className="v2m-float" style={{ position: "absolute", left: 30, top: 120, width: 34, height: 34, borderRadius: "50%", background: acc }} />
        <span aria-hidden className="v2m-float" style={{ position: "absolute", right: 36, top: 90, width: 18, height: 18, borderRadius: "50%", background: brand, animationDelay: "1s" }} />
        <span aria-hidden className="v2m-float" style={{ position: "absolute", right: 14, top: 250, width: 22, height: 22, borderRadius: "50%", background: mixHex(brand, bg, 0.6), animationDelay: "0.5s" }} />
        <div style={{ position: "relative", width: "min(290px, 74cqw)", aspectRatio: "1 / 1", margin: "44px auto 0" }}>
          <div aria-hidden className="v2m-turn" style={{ position: "absolute", inset: -14, borderRadius: shapeB, background: brand, opacity: 0.9 }} />
          <div className="v2m-breathe" style={{ ...fill }}>
            {avatar("100%", { borderRadius: shapeA, border: "6px solid #FFFFFF", fontSize: 96 })}
          </div>
        </div>
        <div style={{ position: "relative", textAlign: "center", padding: "0 26px" }}>
          {h1({ marginTop: 26, fontSize: "clamp(32px, 10.7cqw, 42px)", fontWeight: 700, letterSpacing: "-0.01em", color: ink }, name)}
          {dot(profession || company, city) && para({ marginTop: 2, fontSize: 15, color: brandInk }, dot(profession || company, city))}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 15, lineHeight: 1.5, color: text }, aboutText)
            : hint("Add a line or two about your work"), { marginTop: 12 })}
        </div>
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ position: "relative", padding: "22px 26px 0", display: "flex", flexDirection: "column", gap: 10 }}>
            {callAct && btn(callAct, { height: 56, borderRadius: 999, background: ink, color: readableOn(ink), fontFamily: F1, fontSize: 19, fontWeight: 600 }, callLabel(callAct))}
            {others.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${others.length > 1 ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
                {others.map((a, i) => btn(a, i % 2 === 0
                  ? { height: 52, borderRadius: 999, background: surface, color: ink, fontFamily: F1, fontSize: 17, fontWeight: 600, padding: "0 8px" }
                  : { height: 52, borderRadius: 999, background: mixHex(acc, surface, 0.8), color: legibleOn(accInk, mixHex(acc, surface, 0.8)), fontFamily: F1, fontSize: 17, fontWeight: 600, padding: "0 8px" }, a.label))}
              </div>
            )}
          </div>
        )}
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? chips({ background: surface, color: text })
          : hint("Add your services"), { position: "relative", padding: "20px 24px 0" })}
      </>);
    }

    // ─── Stack: the pro's photos as a deck that deals itself, front card flying off to the back ───
    case "stack": {
      const deck = gallery.slice(0, 3);
      const rest: Style[] = [
        { zIndex: 3 },
        { zIndex: 2, transform: "translate(0, 18px) scale(0.94)", opacity: 0.9 },
        { zIndex: 1, transform: "translate(0, 36px) scale(0.88)", opacity: 0.75 },
      ];
      const sky = mixHex(brand, "#FFFFFF", 0.6);
      return top({ overflow: "hidden" }, <>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "18px 20px 0" }}>
          {avatar(44)}
          <div style={{ minWidth: 0 }}>
            {h1({ fontSize: 18, fontWeight: 800 }, name)}
            {(company || profession) && para({ fontSize: 12, color: muted }, company || profession)}
          </div>
        </div>
        {on("gallery") && (deck.length > 0 || p.editor) && part("gallery", <>
          {para({ fontSize: 13, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: sky }, txt("galleryHeading"))}
          {deck.length ? (
            <div data-v2-deck={deck.length} style={{ position: "relative", height: "min(380px, 100cqw)", margin: "14px 8px 0" }}>
              {deck.map((g, i) => (
                <div key={i} className={deck.length > 1 ? `v2m-deal-${deck.length}` : undefined}
                  style={{ position: "absolute", inset: "0 0 36px 0", borderRadius: 26, overflow: "hidden", background: surface, boxShadow: "0 20px 40px rgba(0,0,0,0.45)", animationDelay: `${-i * 3}s`, ...rest[i] }}>
                  <img src={g.url} alt={g.caption || ""} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  {(g.caption ?? "").trim() && (
                    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 16px 16px", background: `linear-gradient(180deg, ${rgba(bg, 0)}, ${rgba(bg, 0.94)})` }}>
                      {para({ fontSize: 19, fontWeight: 700, color: "#FFFFFF" }, g.caption)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : hint("Add photos of your work and they deal out here", "#FFFFFF", { marginTop: 14 })}
          {gallery.length > 3 && <div style={{ marginTop: 14 }}>{photos({ h: 76, radius: 14, gap: 8 })}</div>}
        </>, { margin: "26px 20px 0" })}
        {on("about") && (aboutText || p.editor) && part("about", aboutText
          ? para({ fontSize: 16, lineHeight: 1.5, color: text, textAlign: "center" }, aboutText)
          : hint("Add a line or two about your work", "#FFFFFF"), { margin: "14px 24px 0" })}
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ padding: "20px 20px 0" }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${callAct && quoteAct && quoteAct !== callAct ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
              {callAct && btn(callAct, { height: 56, borderRadius: 18, background: brand, color: readableOn(brand), fontSize: 16 }, callLabel(callAct))}
              {quoteAct && quoteAct !== callAct && btn(quoteAct, { height: 56, borderRadius: 18, background: "#FFFFFF", color: bg, fontSize: 16 }, quoteAct.label)}
            </div>
            {others.filter((a) => a !== quoteAct).map((a) => btn(a, { marginTop: 10, width: "100%", height: 52, borderRadius: 18, border: `1px solid ${line}`, color: "#FFFFFF", fontSize: 15, fontWeight: 600 }, a.label))}
          </div>
        )}
      </>);
    }

    // ─── Snow: flakes falling behind a frosted card, a warm glow on the Call button, a drift along the bottom ───
    case "snow": {
      const frost = rgba(bg, 0.66);
      const soft = mixHex(brand, "#FFFFFF", 0.6);
      const kicker = txt("kicker");
      return top({ background: `linear-gradient(180deg, ${bg} 0%, ${stageMix(bg, brand, 0.16)} 55%, ${stageMix(bg, brand, 0.3)} 100%)`, color: "#FFFFFF", overflow: "hidden" }, <>
        <MotionCanvas mode="snow" still={p.still} color="#FFFFFF" />
        <div style={{ position: "relative", margin: "62px 20px 0", padding: "0 20px 22px", borderRadius: 28, background: frost, border: "1px solid rgba(255,255,255,0.22)", backdropFilter: "blur(1px)", WebkitBackdropFilter: "blur(1px)", textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginTop: -40 }}>
            {avatar(108, { border: "4px solid #FFFFFF", boxShadow: "0 10px 24px rgba(0,0,0,0.35)" })}
          </div>
          {kicker && para({ marginTop: 12, fontSize: 13, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", color: soft }, kicker)}
          {h1({ marginTop: kicker ? 6 : 14, fontSize: "clamp(27px, 8.7cqw, 34px)", fontWeight: 800, letterSpacing: "-0.02em", color: "#FFFFFF" }, name)}
          {dot(company, city) && para({ marginTop: 4, fontSize: 15, color: mixHex(brand, "#FFFFFF", 0.78) }, dot(company, city))}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 15, lineHeight: 1.5, color: mixHex(brand, "#FFFFFF", 0.86) }, aboutText)
            : hint("Add a line or two about your work", "#FFFFFF"), { marginTop: 14 })}
          {acts.length > 0 && (
            <div data-card-actions="v2" style={{ marginTop: 18 }}>
              {callAct && btn(callAct, { position: "relative", width: "100%", height: 56, borderRadius: 18, background: acc, color: readableOn(acc), fontSize: 17 }, <>
                <span aria-hidden className="v2m-glow" style={{ ...fill, borderRadius: 18, boxShadow: `0 0 30px ${rgba(acc, 0.85)}`, pointerEvents: "none" }} />
                <span style={{ position: "relative" }}>{callLabel(callAct)}</span>
              </>)}
              {others.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${others.length > 1 ? 2 : 1}, minmax(0, 1fr))`, gap: 10, marginTop: 10 }}>
                  {others.map((a) => btn(a, { height: 50, borderRadius: 16, background: "rgba(255,255,255,0.16)", color: "#FFFFFF", fontSize: 15, fontWeight: 600, padding: "0 6px" }, a.label))}
                </div>
              )}
            </div>
          )}
        </div>
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? chips({ background: frost, border: "1px solid rgba(255,255,255,0.2)", color: "#FFFFFF" })
          : hint("Add your services", "#FFFFFF"), { position: "relative", padding: "20px 20px 0" })}
        <svg aria-hidden viewBox="0 0 390 90" preserveAspectRatio="none" style={{ position: "relative", display: "block", width: "100%", height: 90, marginTop: 18 }}>
          <path d="M0 46 C 70 14 120 40 190 28 C 250 18 310 44 390 20 L390 90 L0 90 Z" fill="rgba(255,255,255,0.22)" />
          <path d="M0 66 C 60 40 110 60 170 50 C 240 38 300 70 390 46 L390 90 L0 90 Z" fill="rgba(255,255,255,0.92)" />
        </svg>
      </>);
    }

    // ─── Spark: wires carrying current round the edges, a dashed ring turning round the photo, a Call button that charges ───
    case "spark": {
      const hot = brand, onHot = readableOn(hot);
      const kicker = txt("kicker");
      const wire = mixHex(bg, "#FFFFFF", 0.12);
      return top({ overflow: "hidden", color: "#F8FAFC" }, <>
        <MotionCanvas mode="spark" still={p.still} color={hot} dim={wire} />
        <div style={{ position: "relative", width: 150, height: 150, margin: "74px auto 0" }}>
          <svg aria-hidden className="v2m-turn-fast" width="150" height="150" viewBox="0 0 150 150" style={{ position: "absolute", inset: 0 }}>
            <circle cx="75" cy="75" r="71" fill="none" stroke={hot} strokeWidth="3" strokeDasharray="60 22 12 22" strokeLinecap="round" />
          </svg>
          {avatar(126, { position: "absolute", left: 12, top: 12 })}
          <span aria-hidden className="v2m-zap" style={{ position: "absolute", right: -6, top: -4, width: 46, height: 46, borderRadius: "50%", background: hot, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 20px ${rgba(hot, 0.7)}` }}>
            <Zap size={24} color={onHot} fill={onHot} />
          </span>
        </div>
        <div style={{ position: "relative", textAlign: "center", padding: "0 34px" }}>
          <div className="v2m-zap" style={{ animationDelay: "1.2s", marginTop: 22 }}>
            {h1({ fontSize: "clamp(30px, 10.7cqw, 42px)", fontWeight: 700, letterSpacing: "0.01em", textTransform: "uppercase", color: "#FFFFFF" }, name)}
          </div>
          {kicker && para({ marginTop: 4, fontFamily: F1, fontSize: 15, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase", color: legibleOn(hot, bg) }, kicker)}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 15, lineHeight: 1.5, color: text }, aboutText)
            : hint("Add a line or two about your work", "#FFFFFF"), { marginTop: 12 })}
        </div>
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ position: "relative", padding: "24px 34px 0", display: "flex", flexDirection: "column", gap: 10 }}>
            {callAct && btn(callAct, { position: "relative", overflow: "hidden", height: 58, borderRadius: 14, background: hot, color: onHot, fontFamily: F1, fontSize: 20, textTransform: "uppercase" }, <>
              <span aria-hidden className="v2m-charge" style={{ ...fill, background: mixHex(hot, "#FFFFFF", 0.35), pointerEvents: "none" }} />
              <span style={{ position: "relative" }}>{callLabel(callAct)}</span>
            </>)}
            {others.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${others.length > 1 ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
                {others.map((a, i) => btn(a, { height: 52, borderRadius: 14, border: `2px solid ${i === 0 ? acc : line}`, color: i === 0 ? mixHex(acc, "#FFFFFF", 0.7) : "#E2E8F0", fontFamily: F1, fontSize: 17, textTransform: "uppercase", padding: "0 6px" }, a.label))}
              </div>
            )}
          </div>
        )}
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? chips({ border: `1px solid ${line}`, borderRadius: 8, fontSize: 13, padding: "7px 12px", color: text, background: bg })
          : hint("Add your services", "#FFFFFF"), { position: "relative", padding: "20px 34px 0" })}
        {on("gallery") && (gallery.length > 0 || p.editor) && part("gallery", photos({ h: 86, radius: 10, gap: 8, border: `1px solid ${line}` }), { position: "relative", margin: "20px 34px 0" })}
      </>);
    }

    // ─── Pipeline: one pipe down the side with a branch to every button, water running through it ───
    case "pipeline": {
      const pipe = mixHex(brand, bg, 0.72);
      const water = acc;
      const dash = (deg: number) => `repeating-linear-gradient(${deg}deg, ${water} 0 18px, transparent 18px 30px)`;
      const line2 = dot(...serviceNames.slice(0, 6));
      return top({ overflow: "hidden" }, <>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "24px 24px 0" }}>
          {avatar(96, { border: "5px solid #FFFFFF", boxShadow: `0 8px 20px ${rgba(brand, 0.18)}` })}
          {h1({ marginTop: 10, fontSize: 28, fontWeight: 800, letterSpacing: "-0.01em" }, name)}
          {dot(company, city) && para({ marginTop: 2, fontSize: 14, color: muted }, dot(company, city))}
        </div>
        <div style={{ position: "relative", margin: "34px 22px 0", paddingLeft: 62, paddingBottom: 30 }}>
          <div aria-hidden style={{ position: "absolute", left: 20, top: -14, bottom: 22, width: 14, borderRadius: 7, background: pipe, overflow: "hidden" }}>
            <div className="v2m-flow-down" style={{ position: "absolute", left: 4, width: 6, top: -30, bottom: 0, borderRadius: 3, backgroundImage: dash(180) }} />
          </div>
          <svg aria-hidden className="v2m-turn-valve" width="34" height="34" viewBox="0 0 34 34" style={{ position: "absolute", left: 10, top: -30 }}>
            <circle cx="17" cy="17" r="13" fill="none" stroke={brand} strokeWidth="4" />
            <path d="M17 4v26M4 17h26" stroke={brand} strokeWidth="3" strokeLinecap="round" />
            <circle cx="17" cy="17" r="4" fill={brand} />
          </svg>
          <span aria-hidden className="v2m-drip" style={{ position: "absolute", left: 23, bottom: 8, width: 8, height: 11, borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%", background: water }} />
          {acts.length > 0 && (
            <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {acts.map((a, i) => (
                <div key={a.id} style={{ position: "relative" }}>
                  <span aria-hidden style={{ position: "absolute", left: -32, top: "50%", width: 34, height: 12, marginTop: -6, borderRadius: 6, background: pipe, overflow: "hidden" }}>
                    <span className="v2m-flow-across" style={{ position: "absolute", top: 3, height: 6, left: -30, right: 0, borderRadius: 3, backgroundImage: dash(90) }} />
                  </span>
                  {btn(a, i === 0
                    ? { position: "relative", width: "100%", justifyContent: "space-between", height: 52, padding: "0 18px", borderRadius: 14, background: brand, color: readableOn(brand), fontSize: 16, textAlign: "left" }
                    : { position: "relative", width: "100%", justifyContent: "space-between", height: 52, padding: "0 18px", borderRadius: 14, background: surface, color: strong, fontSize: 16, textAlign: "left", boxShadow: `0 2px 8px ${rgba(brand, 0.1)}` },
                  <>{a === callAct ? callLabel(a) : a.label}<span aria-hidden>→</span></>)}
                </div>
              ))}
            </div>
          )}
        </div>
        {((on("services") && (line2 || p.editor)) || p.hours) && (
          <div style={{ padding: "0 22px 0 84px" }}>
            {on("services") && (line2 || p.editor) && part("services", line2
              ? para({ fontSize: 13, lineHeight: 1.5, color: muted }, line2)
              : hint("Add your services"))}
            {p.hours && para({ marginTop: 2, fontSize: 13, lineHeight: 1.5, color: muted }, p.hours)}
          </div>
        )}
      </>);
    }

    // ─── Terminal: the pro's name, trade and services type themselves out once, then stay ───
    case "terminal": {
      const status = p.isOnDuty ? "on duty now" : p.slots?.[0] ? `next open: ${p.slots[0]}` : "";
      const prompt = mixHex(brand, "#FFFFFF", 0.6), orange = legibleOn(acc, bg);
      const rows: Array<{ t: string; color: string; duty?: boolean }> = [
        { t: "$ whoami", color: prompt },
        { t: [name, profession.toLowerCase()].filter(Boolean).join(", "), color: "#F8FAFC" },
        ...(serviceNames.length ? [{ t: "$ services --list", color: prompt }, { t: wholeItems(serviceNames, 52).toLowerCase(), color: "#F8FAFC" }] : []),
        ...(status ? [{ t: "$ availability", color: prompt }, { t: status, color: orange, duty: !!p.isOnDuty }] : []),
      ];
      const total = rows.reduce((n, r) => n + r.t.length, 0);
      const each = typingStep(total);
      let n = 0;
      const tail = [p.hours, city].filter(Boolean) as string[];
      return top({ padding: "18px 18px 0", boxSizing: "border-box", overflow: "hidden", color: "#F8FAFC" }, <>
        <span aria-hidden style={{ display: "flex", gap: 7 }}>
          {["#F87171", "#FBBF24", "#60A5FA"].map((x) => <span key={x} style={{ width: 12, height: 12, borderRadius: "50%", background: x }} />)}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 26 }}>
          {avatar(64, { borderRadius: 10, border: `1px solid ${line}` })}
          <div style={{ minWidth: 0 }}>
            {h1({ fontSize: 22, fontWeight: 700, color: "#F8FAFC" }, name)}
            {dot(company, city && `~/${slug(city)}`) && para({ marginTop: 3, fontSize: 12, color: muted }, dot(company, city && `~/${slug(city)}`))}
          </div>
        </div>
        <div data-v2-typed={total} style={{ marginTop: 26, padding: 18, border: `1px solid ${line}`, borderRadius: 12, background: mixHex(bg, "#000000", 0.55), minHeight: 190, boxSizing: "border-box" }}>
          {rows.map((r, i) => (
            <p key={i} data-card-duty={r.duty ? "" : undefined} style={{ position: "relative", margin: "0 0 10px", minHeight: 22, fontSize: 15, lineHeight: "22px", color: r.color, whiteSpace: "pre-wrap", overflowWrap: "break-word" }}>
              <span style={srOnly}>{r.t}</span>
              <span aria-hidden data-v2-typing>{[...r.t].map((ch, j) => <span key={j} className="v2m-char" style={{ animationDelay: `${(n++ * each).toFixed(3)}s` }}>{ch}</span>)}</span>
            </p>
          ))}
          <p aria-hidden style={{ margin: 0, fontSize: 15, lineHeight: "22px", color: prompt }}>$ <span className="v2m-blink" style={{ display: "inline-block", width: 9, height: 17, background: "#F8FAFC", verticalAlign: -3 }} /></p>
        </div>
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 22 }}>
            {acts.map((a, i) => btn(a, { justifyContent: "space-between", height: 54, padding: "0 16px", borderRadius: 10, fontSize: 15, textAlign: "left", ...(i === 0
              ? { background: brand, color: readableOn(brand) }
              : i === 1 ? { border: `1px solid ${acc}`, color: mixHex(acc, "#FFFFFF", 0.6) } : { border: `1px solid ${line}`, color: "#F8FAFC" }) },
            <><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>./{slug(a === callAct ? callLabel(a) : a.label)}</span><span aria-hidden>↵</span></>, a.label))}
          </div>
        )}
        {tail.length > 0 && para({ marginTop: 22, fontSize: 12, lineHeight: 1.6, color: muted }, tail.map((x, i) => <span key={i} style={{ display: "block" }}># {x.toLowerCase()}</span>))}
      </>);
    }

    // ─── Holo: the pro on a trading card that tilts from side to side with a sheen passing over it ───
    case "holo": {
      const inner = mixHex(bg, brand, 0.12);
      const soft = mixHex(brand, "#FFFFFF", 0.55);
      const stats = [[txt("tradeLabel"), profession], [txt("areaLabel"), city], [txt("statusLabel"), p.isOnDuty ? "On duty" : ""]].filter(([, v]) => v) as string[][];
      const face = p.avatarUrl || p.coverUrl;
      return top({ overflow: "hidden", color: "#FFFFFF" }, <>
        <div style={{ perspective: 900, display: "flex", justifyContent: "center", paddingTop: 34 }}>
          <div className="v2m-tilt" style={{ position: "relative", width: "min(270px, 70cqw)", borderRadius: 22, padding: 10, boxSizing: "border-box", background: "linear-gradient(135deg, #C7D2FE, #FBCFE8, #FDE68A, #BAE6FD)", transform: "rotateY(-9deg) rotateX(4deg)" }}>
            <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", background: inner }}>
              {face
                ? <img data-card-avatar src={face} alt={name} loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "250 / 230", objectFit: "cover" }} />
                : <div data-card-avatar aria-hidden style={{ width: "100%", aspectRatio: "250 / 230", display: "flex", alignItems: "center", justifyContent: "center", background: mixHex(bg, brand, 0.3), fontFamily: F1, fontSize: 96, fontWeight: 700 }}>{name.charAt(0).toUpperCase() || "?"}</div>}
              <span aria-hidden className="v2m-sheen" style={{ position: "absolute", top: 0, bottom: 0, left: "-70%", width: "70%", background: "linear-gradient(115deg, rgba(255,255,255,0) 0%, rgba(255,0,200,0.22) 30%, rgba(0,220,255,0.26) 50%, rgba(255,230,0,0.2) 70%, rgba(255,255,255,0) 100%)", mixBlendMode: "screen", transform: "translateX(150%)", pointerEvents: "none" }} />
              <div style={{ position: "relative", padding: "12px 14px 14px", background: inner }}>
                {h1({ fontSize: "clamp(19px, 6.2cqw, 24px)", fontWeight: 700, color: "#FFFFFF" }, name)}
                {dot(company, !stats.some(([, v]) => v === city) ? city : "") && para({ marginTop: 2, fontSize: 12, color: legibleOn(soft, inner) }, dot(company, !stats.some(([, v]) => v === city) ? city : ""))}
                {stats.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))`, gap: 6, marginTop: 12 }}>
                    {stats.map(([label, v]) => (
                      <div key={label} data-card-duty={v === "On duty" ? "" : undefined} style={{ background: "rgba(255,255,255,0.08)", borderRadius: 8, padding: 6, minWidth: 0 }}>
                        <span data-fit="" style={{ display: "block", fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: legibleOn(soft, inner) }}>{label}</span>
                        <span data-fit="" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#FFFFFF", overflowWrap: "anywhere" }}>{softBreaks(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div aria-hidden className="v2m-shade" style={{ width: 220, maxWidth: "60%", height: 22, margin: "14px auto 0", borderRadius: "50%", background: rgba(brand, 0.35), filter: "blur(10px)" }} />
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ padding: "18px 22px 0", display: "flex", flexDirection: "column", gap: 10 }}>
            {callAct && btn(callAct, { height: 56, borderRadius: 16, ...(({ background, color }) => ({ background, color }))(fillOn([brand, acc], { angle: "90deg" })), fontSize: 17 }, callLabel(callAct))}
            {others.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${others.length > 1 ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
                {/* Two to a row; an odd one out takes the full width, so no button sits alone beside a gap. */}
                {others.map((a, i) => btn(a, { height: 50, borderRadius: 14, border: `1px solid ${mixHex(brand, bg, 0.35)}`, color: "#FFFFFF", fontSize: 15, fontWeight: 600, padding: "0 4px", gridColumn: others.length % 2 === 1 && i === others.length - 1 ? "1 / -1" : undefined }, a.label))}
              </div>
            )}
          </div>
        )}
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? chips({ background: rgba(brand, 0.16), color: legibleOn(soft, bg), border: `1px solid ${mixHex(brand, bg, 0.35)}` })
          : hint("Add your services", "#FFFFFF"), { padding: "18px 24px 0" })}
      </>);
    }

    // ─── Lava Lamp: three slow blobs rising and falling in a lamp behind the photo ───
    case "lava": {
      const glass = mixHex(brand, "#7A1F6A", 0.3);
      const pink = "#F472B6";
      const blob = (cls: string, style: Style) => <span className={cls} style={{ position: "absolute", borderRadius: "50%", filter: "blur(3px)", ...style }} />;
      const nameInk = legibleOn(brand, bg);
      return top({ overflow: "hidden", color: nameInk }, <>
        <div style={{ position: "relative", width: "min(230px, 60cqw)", aspectRatio: "230 / 340", margin: "34px auto 0" }}>
          <div aria-hidden style={{ ...fill, borderRadius: "115px 115px 60px 60px", overflow: "hidden", background: glass }}>
            {blob("v2m-lava-a", { left: "17%", bottom: "6%", width: "39%", aspectRatio: "1 / 1", background: acc })}
            {blob("v2m-lava-b", { left: "48%", bottom: "9%", width: "35%", aspectRatio: "1 / 1", background: pink, transform: "translateY(-180px) scale(0.9)" })}
            {blob("v2m-lava-c", { left: "30%", bottom: 0, width: "48%", aspectRatio: "1 / 1", background: mixHex(acc, "#FFFFFF", 0.35), transform: "translateY(-40px)" })}
            {blob("", { left: "-9%", right: "-9%", bottom: "-12%", height: "24%", background: acc })}
          </div>
          {avatar("56.5%", { position: "absolute", left: "21.75%", top: "27%", height: "auto", aspectRatio: "1 / 1", border: `6px solid ${bg}` })}
        </div>
        <div aria-hidden style={{ width: 150, maxWidth: "40%", height: 30, margin: "-4px auto 0", borderRadius: "0 0 40px 40px", background: brand }} />
        <div style={{ textAlign: "center", padding: "0 24px" }}>
          {h1({ marginTop: 18, fontSize: "clamp(32px, 10.7cqw, 42px)", fontWeight: 400, letterSpacing: "0.01em", color: nameInk }, name)}
          {dot(company || profession, city) && para({ marginTop: 4, fontSize: 15, fontWeight: 500, color: legibleOn(mixHex(acc, brand, 0.45), bg) }, dot(company || profession, city))}
          {on("about") && (aboutText || p.editor) && part("about", aboutText
            ? para({ fontSize: 15, lineHeight: 1.5, color: text }, aboutText)
            : hint("Add a line or two about your work"), { marginTop: 10 })}
        </div>
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ padding: "20px 24px 0", display: "flex", flexDirection: "column", gap: 10 }}>
            {callAct && btn(callAct, { height: 56, borderRadius: 999, background: brand, color: readableOn(brand), fontFamily: F1, fontSize: 20, fontWeight: 400 }, callLabel(callAct))}
            {others.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${others.length > 1 ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
                {others.map((a, i) => { const fillc = i % 2 === 0 ? acc : mixHex(pink, "#FFFFFF", 0.55); return btn(a, { height: 52, borderRadius: 999, background: fillc, color: readableOn(fillc), fontFamily: F1, fontSize: 18, fontWeight: 400, padding: "0 8px" }, a.label); })}
              </div>
            )}
          </div>
        )}
        {on("services") && (serviceNames.length > 0 || p.editor) && part("services", serviceNames.length
          ? chips({ background: surface, color: legibleOn(mixHex(acc, brand, 0.55), surface), border: `1px solid ${mixHex(acc, surface, 0.6)}` })
          : hint("Add your services"), { padding: "18px 24px 0" })}
      </>);
    }

    // ─── Radar: a beam sweeping round the photo, and a postal code box that opens the quote request ───
    case "radar":
    default: {
      const disc = mixHex(bg, brand, 0.1), ringc = mixHex(bg, brand, 0.4), cross = mixHex(bg, brand, 0.26);
      const blips: Array<[number, number, number, string, number]> = [[72.5, 22, 12, acc, 0.4], [79, 65.5, 10, brand, 1.4], [22, 74, 12, brand, 2.5], [17.5, 30, 10, acc, 3.3]];
      const line2 = dot(...serviceNames.slice(0, 6));
      const canAsk = p.editor || !!p.onCovered;
      return top({ overflow: "hidden", color: mixHex(brand, "#FFFFFF", 0.8) }, <>
        <div style={{ position: "relative", width: "min(320px, 82cqw)", aspectRatio: "1 / 1", margin: "30px auto 0", borderRadius: "50%", background: disc, overflow: "hidden", border: `1px solid ${ringc}`, boxSizing: "border-box" }}>
          <span aria-hidden style={{ position: "absolute", inset: "12.5%", borderRadius: "50%", border: `1px solid ${ringc}` }} />
          <span aria-hidden style={{ position: "absolute", inset: "25%", borderRadius: "50%", border: `1px solid ${ringc}` }} />
          <span aria-hidden style={{ position: "absolute", left: 0, right: 0, top: "50%", borderTop: `1px solid ${cross}` }} />
          <span aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: "50%", borderLeft: `1px solid ${cross}` }} />
          <span aria-hidden className="v2m-beam" style={{ ...fill, borderRadius: "50%", background: `conic-gradient(from 0deg, ${rgba(brand, 0.45)}, ${rgba(brand, 0)} 70deg, ${rgba(brand, 0)} 360deg)` }} />
          {blips.map(([l, t, s, col, d], i) => <span key={i} aria-hidden className="v2m-blip" style={{ position: "absolute", left: `${l}%`, top: `${t}%`, width: s, height: s, borderRadius: "50%", background: col, boxShadow: `0 0 12px ${col}`, opacity: 0.7, animationDelay: `${d}s` }} />)}
          {avatar("30%", { position: "absolute", left: "35%", top: "35%", height: "auto", aspectRatio: "1 / 1", border: `4px solid ${brand}`, boxShadow: `0 0 24px ${rgba(brand, 0.6)}` })}
        </div>
        <div style={{ textAlign: "center", padding: "0 24px" }}>
          {h1({ marginTop: 20, fontSize: "clamp(26px, 8.2cqw, 32px)", fontWeight: 800, letterSpacing: "-0.02em", color: "#FFFFFF" }, name)}
          {dot(company, city) && para({ marginTop: 4, fontSize: 14, color: text }, dot(company, city))}
        </div>
        {canAsk && <CoveredPill onAsk={p.onCovered} font={F2} c={{ field: disc, line: ringc, ink: "#FFFFFF", brand, onBrand: readableOn(brand) }} />}
        {acts.length > 0 && (
          <div data-card-actions="v2" style={{ padding: "14px 22px 0" }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${callAct && quoteAct && quoteAct !== callAct ? 2 : 1}, minmax(0, 1fr))`, gap: 10 }}>
              {callAct && btn(callAct, { height: 54, borderRadius: 16, background: acc, color: readableOn(acc), fontSize: 16 }, callLabel(callAct))}
              {quoteAct && quoteAct !== callAct && btn(quoteAct, { height: 54, borderRadius: 16, border: `1.5px solid ${brand}`, color: "#FFFFFF", fontSize: 16 }, quoteAct.label)}
            </div>
            {others.filter((a) => a !== quoteAct).map((a) => btn(a, { marginTop: 10, width: "100%", height: 50, borderRadius: 16, border: `1px solid ${ringc}`, color: "#FFFFFF", fontSize: 15, fontWeight: 600 }, a.label))}
          </div>
        )}
        {((on("services") && (line2 || p.editor)) || p.hours) && (
          <div style={{ padding: "18px 22px 0", textAlign: "center" }}>
            {on("services") && (line2 || p.editor) && part("services", line2
              ? para({ fontSize: 13, lineHeight: 1.6, color: text }, line2)
              : hint("Add your services", "#FFFFFF"))}
            {p.hours && para({ fontSize: 13, lineHeight: 1.6, color: text }, p.hours)}
          </div>
        )}
      </>);
    }
  }
}

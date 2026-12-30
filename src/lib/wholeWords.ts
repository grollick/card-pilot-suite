import { useCallback, useEffect, useRef } from "react";

/**
 * Words never break in the middle inside small boxes (stat tiles, labels, pass fields).
 * Any element marked data-fit under the root is checked after layout: when one of its words is
 * split across two lines, its text is made smaller, a step at a time, until every word sits whole.
 * Lines still wrap between words, after a hyphen, and wherever a <wbr> allows.
 */

/** The smallest a fitted label is shrunk to: 70% of its own size, never under 9px. */
export const FIT_MIN_RATIO = 0.7;
export const FIT_MIN_PX = 9;

/** True when some word in the element is drawn on more than one line. */
export function hasBrokenWord(el: Element): boolean {
  if (typeof document === "undefined" || !document.createRange) return false;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.nodeValue ?? "";
    const words = /[^\s-]+-?/g;
    let m: RegExpExecArray | null;
    while ((m = words.exec(text))) {
      if (m[0].length < 2) continue;
      const r = document.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      const rects = r.getClientRects?.();
      if (!rects || rects.length < 2) continue;
      const lines = new Set<number>();
      for (const q of Array.from(rects)) if (q.width > 0.5) lines.add(Math.round(q.top / 4));
      if (lines.size > 1) return true;
    }
  }
  return false;
}

/** Shrinks one element until none of its words is split, or its smallest size is reached. */
export function fitWholeWords(el: HTMLElement): void {
  // The size the template asked for: whatever is there now, unless it is the size this set last time.
  if (el.dataset.fitSet == null || el.style.fontSize !== el.dataset.fitSet) el.dataset.fitBase = el.style.fontSize || "";
  el.style.fontSize = el.dataset.fitBase ?? "";
  delete el.dataset.fitSet;
  if (!hasBrokenWord(el)) return;
  const start = parseFloat(getComputedStyle(el).fontSize) || 12;
  const min = Math.max(FIT_MIN_PX, start * FIT_MIN_RATIO);
  for (let size = start * 0.94; ; size *= 0.94) {
    const next = Math.max(min, Math.round(size * 10) / 10);
    el.style.fontSize = `${next}px`;
    if (next <= min || !hasBrokenWord(el)) break;
  }
  el.dataset.fitSet = el.style.fontSize;
}

/** A ref for the root of a card: every data-fit element inside it keeps its words whole, also after a resize or a late font. */
export function useWholeWords(): (el: HTMLElement | null) => void {
  const root = useRef<HTMLElement | null>(null);
  const undo = useRef<(() => void) | null>(null);
  const fit = useCallback(() => {
    root.current?.querySelectorAll<HTMLElement>("[data-fit]").forEach(fitWholeWords);
  }, []);
  // After every draw: new text or a new size is fitted again.
  useEffect(() => { fit(); });
  useEffect(() => () => { undo.current?.(); undo.current = null; }, []);
  return useCallback((el: HTMLElement | null) => {
    undo.current?.(); undo.current = null;
    root.current = el;
    if (!el) return;
    let width = -1;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { const w = el.clientWidth; if (w !== width) { width = w; fit(); } }) : null;
    ro?.observe(el);
    const fonts = (document as any).fonts;
    fonts?.ready?.then?.(() => { if (root.current === el) fit(); });
    fonts?.addEventListener?.("loadingdone", fit);
    undo.current = () => { ro?.disconnect(); fonts?.removeEventListener?.("loadingdone", fit); };
  }, [fit]);
}

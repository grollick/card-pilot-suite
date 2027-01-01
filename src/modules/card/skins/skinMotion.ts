/**
 * Scroll-in and pausing for a Premium card. A section rises into place the first time it is seen;
 * anything that moves is paused while it is off screen or the tab is hidden.
 *
 * Content must never stay invisible, so three things hold:
 * - sections that arrive after the card is first drawn (the Trust panel, reviews, projects and booking
 *   times all load a moment later) are watched as soon as they appear;
 * - whenever the page scrolls, resizes or changes, any section at or above the bottom of the screen
 *   that is still hidden is shown, whether or not the watcher reported it;
 * - with reduced motion, or where the browser cannot watch the screen, nothing is ever hidden.
 */
const SECTION = "[data-skin-section]";
const WATCHED = "[data-skin-section], [data-sk-motion]";

export function skinMotion(el: HTMLElement): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) return () => {};
  el.setAttribute("data-reveal", "");

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const t = e.target as HTMLElement;
      if (e.isIntersecting) { t.setAttribute("data-in", ""); t.removeAttribute("data-sk-paused"); }
      else if (t.hasAttribute("data-in") || t.hasAttribute("data-sk-motion")) t.setAttribute("data-sk-paused", "");
    }
  }, { rootMargin: "0px 0px -6% 0px" });

  const seen = new WeakSet<Element>();
  const watchAll = () => el.querySelectorAll<HTMLElement>(WATCHED).forEach((n) => { if (!seen.has(n)) { seen.add(n); io.observe(n); } });

  /** Shows every section that has reached the screen (or been scrolled past) and is still hidden. */
  const sweep = () => el.querySelectorAll<HTMLElement>(`${SECTION}:not([data-in])`).forEach((n) => {
    const r = n.getBoundingClientRect();
    if (r.top < window.innerHeight) n.setAttribute("data-in", "");
  });

  let frame = 0;
  const soon = () => { if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; sweep(); }); };

  watchAll();
  const mo = typeof MutationObserver !== "undefined"
    ? new MutationObserver(() => { watchAll(); soon(); })
    : null;
  mo?.observe(el, { childList: true, subtree: true });

  const hidden = () => el.toggleAttribute("data-sk-paused", document.hidden);
  document.addEventListener("visibilitychange", hidden);
  window.addEventListener("scroll", soon, { passive: true, capture: true });
  window.addEventListener("resize", soon, { passive: true });
  // If the watcher has not reported within a moment, everything on screen is shown anyway.
  const safety = window.setTimeout(sweep, 1200);
  // A slow phone can lay the card out late; look again once things have settled.
  const late = window.setTimeout(sweep, 4000);

  return () => {
    io.disconnect(); mo?.disconnect();
    document.removeEventListener("visibilitychange", hidden);
    window.removeEventListener("scroll", soon, { capture: true } as EventListenerOptions);
    window.removeEventListener("resize", soon);
    window.clearTimeout(safety); window.clearTimeout(late);
    if (frame) window.cancelAnimationFrame(frame);
    el.removeAttribute("data-reveal");
    el.querySelectorAll<HTMLElement>("[data-in]").forEach((n) => n.removeAttribute("data-in"));
  };
}

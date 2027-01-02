import ReminderConsent from "@/components/ReminderConsent";
import React, { useEffect, useRef, useState } from "react";
import {
  BadgeCheck, CalendarCheck, ChevronLeft, ChevronRight, Facebook, Globe, ImagePlus, Instagram,
  Linkedin, Star, Twitter, Umbrella, X, Youtube, type LucideIcon,
} from "lucide-react";
import type { ResolvedCardTheme } from "@/lib/cardTokens";
import { DOCK_LABEL, SKINS, SKIN_FONT_URL, SKIN_HERO_TEMPLATES, dockActions, roman, skinFacts, skinLook, skinWords, type BookingPick, type SkinFact, type SkinId, type SkinLook } from "@/lib/cardSkins";
import { TESTIMONIAL_LABEL, isCustomerReview } from "@/lib/reviewKinds";
import type { TrustTile } from "@/lib/trust";
import { formatServicePrice } from "@/lib/serviceDisplay";
import { serviceIcon } from "@/lib/serviceIcons";
import { skinMotion } from "./skinMotion";
import { LogoImg } from "../components/BrandLogoContext";
import TrustDetailsSheet from "./TrustDetailsSheet";
import { templateForLayout } from "@/lib/cardTemplates";
import type { CardAction } from "../components/CardTemplateHero";
import "./cardSkins.css";

/**
 * Everything under the top of a Premium card, drawn in the template's skin (src/lib/cardSkins.ts).
 * The public card and the editor preview both render this one component from the same card data,
 * so a skin cannot look different between them. Each part carries data-skin-section.
 */

export interface SkinReview { id: string; reviewer_name?: string | null; review_text?: string | null; rating?: number | null; owner_response?: string | null; from_customer?: boolean | null }
export interface SkinContactForm {
  values: { name: string; phone: string; email: string; message: string; remind?: boolean };
  onChange: (patch: Partial<SkinContactForm["values"]>) => void;
  onSubmit: () => void;
  sent: boolean; submitting: boolean;
  honeypot: string; onHoneypot: (v: string) => void;
}
type Slot = "quote_request" | "quote_calculator" | "projects" | "scan" | "video_intro" | "review_form";

export interface CardSkinProps {
  theme: ResolvedCardTheme;
  name: string;
  company?: string | null;
  /** The card's logo, drawn small above the sign-off (the brand logo copy that reads on this design). */
  logoUrl?: string | null;
  city?: string | null;
  verified?: boolean;
  sections: Array<{ id: string; label?: string; enabled?: boolean; content?: any }>;
  actions: CardAction[];
  onAction?: (id: string, source?: string) => void;
  /** Public card: the pro's bookable services, shown when the card lists none of its own. */
  fallbackServices?: Array<{ name: string; description?: string; price?: string | number | null }>;
  /** Public card: reviews saved for this pro. Only ones a customer left carry stars. */
  reviews?: SkinReview[];
  hours?: string | null;
  picks?: BookingPick[] | null;
  canBook?: boolean;
  onBook?: (pick?: { iso: string; time: string }) => void;
  contact?: SkinContactForm;
  /** The standard widgets a skin frames rather than redraws. */
  slots?: Partial<Record<Slot, React.ReactNode>>;
  /** The "Send a photo, get a quote" block, when the card has it on. */
  photoQuote?: React.ReactNode;
  photoQuoteHeading?: string | null;
  /** Public card: the pro's project pages. */
  projectLinks?: Array<{ id: string; title: string; image?: string | null; location?: string | null }>;
  /**
   * The Trust panel (paid plans): checked licence and insurance, real customer rating, jobs booked.
   * Only what is true today; an empty list hides the panel. Leave undefined when the plan has none.
   */
  trust?: TrustTile[] | null;
  /** Editor preview: opens Settings > Trust. */
  onTrust?: () => void;
  /** Public card: the signed-in owner may also open their own private document. */
  trustDocumentOwner?: boolean;
  /** Public card: opens a shared approved copy, or the signed-in owner's own document. */
  onTrustDocument?: (kind: "licence" | "insurance") => void;
  /** Public card, signed-in owner: opens Settings > Trust. */
  onTrustSettings?: () => void;
  onLeaveReview?: () => void;
  /** Small links under the sign-off (reveal number, QR code, add to home screen). */
  tools?: React.ReactNode;
  /** Lines under "Powered by". */
  footerLinks?: React.ReactNode;
  poweredHref?: string;
  onPowered?: () => void;
  /** Editor preview: hints where something is still to add, nothing animates in, the dock stays in place. */
  editor?: boolean;
  /** Editor preview: wraps a section that belongs to a card section, for click-to-edit. */
  wrap?: (sectionId: string, node: React.ReactElement) => React.ReactNode;
}

const SOCIAL: Record<string, LucideIcon> = { instagram: Instagram, facebook: Facebook, linkedin: Linkedin, twitter: Twitter, x: Twitter, youtube: Youtube };
const TRUST_ICON: Record<TrustTile["id"], LucideIcon> = { licence: BadgeCheck, insurance: Umbrella, reviews: Star, jobs: CalendarCheck };
const initialsOf = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("") || "?";

/** Loads a reference skin's own fonts once. */
export function useSkinFonts(skin: SkinId | null | undefined) {
  const url = skin ? SKIN_FONT_URL[skin] : undefined;
  useEffect(() => {
    if (!url || typeof document === "undefined" || document.querySelector(`link[href="${url}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    document.head.appendChild(link);
  }, [url]);
}

/**
 * Scroll-in and pausing. A section rises into place the first time it is seen; anything that moves is
 * paused while it is off screen or the tab is hidden. With reduced motion, in the editor, or where the
 * browser cannot watch the screen, everything is simply shown.
 */
export function useSkinMotion(root: React.RefObject<HTMLElement>, off: boolean, watch: unknown) {
  useEffect(() => {
    const el = root.current;
    if (!el || off) return;
    return skinMotion(el);
  }, [root, off, watch]);
}

/** Which slide of a swipe row is showing, for the dots under it. */
function useSnapIndex(count: number): [React.RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || count < 2) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const kids = Array.from(el.children) as HTMLElement[];
      const left = el.scrollLeft + el.getBoundingClientRect().left;
      let best = 0, gap = Infinity;
      kids.forEach((k, i) => { const d = Math.abs(k.getBoundingClientRect().left + el.scrollLeft - left - parseFloat(getComputedStyle(el).paddingLeft || "0")); if (d < gap) { gap = d; best = i; } });
      // The last slide can never reach the left edge when it is narrower than the row.
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) best = kids.length - 1;
      setAt(best);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [count]);
  return [ref, Math.min(at, Math.max(0, count - 1))];
}
const Dots = ({ count, at }: { count: number; at: number }) => count > 1 ? (
  <div className="sk-dots" aria-hidden>{Array.from({ length: Math.min(count, 8) }, (_, i) => <span key={i} data-on={i === Math.min(at, 7) ? "" : undefined} />)}</div>
) : null;

/** A photo opened full screen, with Left / Right / Escape. */
function Lightbox({ images, at, onAt }: { images: Array<{ url: string; caption?: string }>; at: number; onAt: (i: number | null) => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onAt(null);
      if (e.key === "ArrowRight") onAt((at + 1) % images.length);
      if (e.key === "ArrowLeft") onAt((at - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [at, images.length, onAt]);
  const round: React.CSSProperties = { position: "absolute", width: 44, height: 44, borderRadius: "50%", background: "rgba(255,255,255,.16)", color: "#fff", border: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
  const img = images[at];
  return (
    <div role="dialog" aria-modal="true" aria-label="Photo" onClick={() => onAt(null)}
      style={{ position: "fixed", inset: 0, zIndex: 99999, background: "rgba(0,0,0,.92)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <button type="button" aria-label="Close" onClick={() => onAt(null)} style={{ ...round, top: 16, right: 16 }}><X size={20} /></button>
      {images.length > 1 && <>
        <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); onAt((at - 1 + images.length) % images.length); }} style={{ ...round, left: 12, top: "50%", marginTop: -22 }}><ChevronLeft size={22} /></button>
        <button type="button" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); onAt((at + 1) % images.length); }} style={{ ...round, right: 12, top: "50%", marginTop: -22 }}><ChevronRight size={22} /></button>
      </>}
      <img src={img.url} alt={img.caption || ""} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "90vw", maxHeight: "80vh", objectFit: "contain" }} />
      <p style={{ position: "absolute", bottom: 22, left: 0, right: 0, textAlign: "center", color: "#fff", fontSize: 13, margin: 0 }}>
        {img.caption ? `${img.caption} · ` : ""}{at + 1} / {images.length}
      </p>
    </div>
  );
}

/** The facts strip, also drawn inside Aurora's hero card. */
export function SkinFacts({ facts }: { facts: SkinFact[] }) {
  return (
    <div className="sk-facts-in" style={{ ["--sk-n" as any]: facts.length }}>
      {facts.map((f) => (
        <div key={f.id} className="sk-fact" data-fact={f.id}>
          <div className="sk-fact-v sk-foil" data-long={f.value.length > 9 ? "" : undefined} data-longer={f.value.length > 14 ? "" : undefined}>
            {f.value}{f.unit && <span> {f.unit}</span>}
          </div>
          <div className="sk-fact-l">{f.label}</div>
        </div>
      ))}
    </div>
  );
}

/** Drifting glows behind a skin that has them. Colours are the reference's own until the pro picks theirs. */
export function SkinBackdrop({ look, part, length = 1 }: { look: SkinLook; part: "hero" | "body"; /** How many screens of card there are to light. */ length?: number }) {
  const { skin } = look;
  const own = !look.exact;
  const a = own ? "var(--sk-glow)" : "#2563eb", b = own ? "var(--sk-glow2)" : "#f97316", c = own ? "var(--sk-glow)" : "#7c3aed", d = own ? "var(--sk-glow2)" : "#0ea5e9";
  const blobs: Array<React.CSSProperties> = skin === "glass" || skin === "neon" || skin === "tiles"
    ? part === "hero"
      ? [{ width: 360, height: 360, background: a, top: -120, left: -120 }, { width: 300, height: 300, background: b, top: 160, right: -140, animationDelay: "-6s" }]
      : Array.from({ length: Math.max(2, length) }, (_, i) => i % 2 === 0
        ? { width: 320, height: 320, background: c, top: 360 + i * 360, left: -160, opacity: skin === "glass" && look.tone === "dark" ? 0.4 : undefined }
        : { width: 280, height: 280, background: d, top: 360 + i * 360, right: -140, opacity: skin === "glass" && look.tone === "dark" ? 0.35 : undefined, animationDelay: "-3s" })
    : [];
  return (
    <>
      <div className="sk-mesh" aria-hidden>{blobs.map((style, i) => <div key={i} className="sk-blob" data-sk-motion style={style} />)}</div>
      <div className="sk-grain" aria-hidden />
    </>
  );
}

export default function CardSkin(p: CardSkinProps) {
  const look = skinLook(p.theme);
  const root = useRef<HTMLDivElement>(null);
  useSkinFonts(look?.skin);
  const [shot, setShot] = useState<number | null>(null);
  const [dayAt, setDayAt] = useState(0);
  const [timeAt, setTimeAt] = useState(0);
  const [trustAt, setTrustAt] = useState<TrustTile["id"] | null>(null);
  const sec = (id: string) => p.sections.find((s) => s.id === id);
  const onIds = p.sections.filter((s) => s.enabled).map((s) => s.id).join(",");
  useSkinMotion(root, !!p.editor, `${look?.skin}:${onIds}`);

  const gallery = ((sec("gallery")?.enabled ? sec("gallery")?.content?.images : null) as Array<{ url?: string; caption?: string }> | null ?? []).filter((g) => g?.url) as Array<{ url: string; caption?: string }>;
  const reviewList = React.useMemo(() => {
    const typed = ((sec("testimonials")?.enabled ? sec("testimonials")?.content?.testimonials : null) as Array<{ name?: string; text?: string; role?: string }> | null ?? []).filter((t) => (t?.text ?? "").trim());
    const saved = (p.reviews ?? []).filter((r) => (r.review_text ?? "").trim());
    return [
      ...saved.filter((r) => isCustomerReview(r as any)).map((r) => ({ key: r.id, text: r.review_text!, name: r.reviewer_name || "Customer", customer: true, rating: Math.max(1, Math.min(5, Math.round(r.rating ?? 5))), reply: r.owner_response || "" })),
      ...saved.filter((r) => !isCustomerReview(r as any)).map((r) => ({ key: r.id, text: r.review_text!, name: r.reviewer_name || "", customer: false, rating: 0, reply: r.owner_response || "" })),
      ...typed.map((t, i) => ({ key: `t${i}`, text: t.text!, name: [t.name, t.role].filter(Boolean).join(", "), customer: false, rating: 0, reply: "" })),
    ].slice(0, 6);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.sections, p.reviews]);
  const [revRef, revAt] = useSnapIndex(reviewList.length);
  const [swipeRef, swipeAt] = useSnapIndex(gallery.length);

  if (!look) return null;
  const { skin } = look;
  const shape = SKINS[skin];
  const ownHero = SKIN_HERO_TEMPLATES.includes(look.templateId);
  const company = p.company && p.company.trim() && p.company.trim().toLowerCase() !== p.name.trim().toLowerCase() ? p.company.trim() : "";
  const city = (p.city ?? "").trim();
  const cardItems = ((sec("services")?.enabled ? sec("services")?.content?.items : null) as Array<{ name?: string; description?: string; price?: string }> | null ?? []).filter((s) => (s?.name ?? "").trim());
  const services = (cardItems.length ? cardItems : sec("services")?.enabled ? p.fallbackServices ?? [] : []) as Array<{ name: string; description?: string; price?: string | number | null }>;
  const picks = (p.picks ?? []).filter((d) => d.times.length).slice(0, shape.days);
  const bookingOn = !!sec("booking")?.enabled && (p.editor || !!p.canBook);
  const facts = skinFacts({ city, hours: p.hours, picks: bookingOn ? picks : null, serviceCount: services.length, prefer: skin === "luxe" ? "hours" : "opening" });
  const acts = dockActions(p.actions);
  // Sections the template's own top already draws are not drawn again here.
  const owns = templateForLayout(p.theme.header.layout)?.owns ?? [];

  const head = (id: string, heading?: string | null, em?: string | null) => {
    const [kick, fallback] = skinWords(skin, id);
    const title = (heading ?? "").trim() || fallback;
    return (
      <div className="sk-head">
        {kick && <p className="sk-kick">{kick}</p>}
        {title && <h2 className="sk-h2" data-card-heading>{title}{em && <><br /><span className="sk-h2-em sk-foil">{em}</span></>}</h2>}
      </div>
    );
  };
  const hint = (label: string) => p.editor ? <div className="sk-hint" data-editor-hint><ImagePlus size={16} aria-hidden style={{ flexShrink: 0 }} /> {label}</div> : null;
  /** One skin section. `sid` is the card section it edits, when it has one. */
  const part = (id: string, sid: string | null, body: React.ReactNode, attrs: React.HTMLAttributes<HTMLElement> = {}) => {
    const node = <section key={id} className={`sk-sec sk-${id}`} data-skin-section={id} {...attrs}>{body}</section>;
    return sid && p.wrap ? <React.Fragment key={id}>{p.wrap(sid, node)}</React.Fragment> : node;
  };

  const draw: Record<string, () => React.ReactNode> = {
    about: () => {
      const text = (sec("about")?.content?.text ?? "").trim();
      if (!text && !p.editor) return null;
      return part("about", "about", <>
        {head("about", null, skin === "luxe" ? company || p.name : null)}
        {text ? <p className="sk-p">{text}</p> : hint("Add a few lines about your work")}
        {(city || p.verified) && <div className="sk-chips">{city && <span className="sk-chip">{city}</span>}{p.verified && <span className="sk-chip">Verified pro</span>}</div>}
      </>);
    },
    video_intro: () => p.slots?.video_intro ? part("video_intro", "video_intro", <>{head("video_intro", sec("video_intro")?.content?.videoHeading)}<div className="sk-embed sk-card">{p.slots.video_intro}</div></>) : null,
    services: () => {
      if (!services.length && !p.editor) return null;
      const price = (s: { price?: string | number | null }) => formatServicePrice(s.price as any);
      return part("services", "services", <>
        {head("services")}
        {!services.length ? hint("Add your services") : shape.services === "menu" ? (
          <div className="sk-menu">
            {services.map((s, i) => (
              <div key={i} className="sk-menu-i">
                <div className="sk-menu-row">
                  <span className="sk-menu-n sk-foil" aria-hidden>{skin === "luxe" ? roman(i + 1) : String(i + 1).padStart(2, "0")}</span>
                  <span className="sk-menu-t">{s.name}</span>
                  <span className="sk-menu-dots" aria-hidden />
                  {price(s) && <span className="sk-menu-p">{price(s)}</span>}
                </div>
                {s.description && <p className="sk-menu-d">{s.description}</p>}
              </div>
            ))}
          </div>
        ) : (
          <div className="sk-tilegrid">
            {services.map((s, i) => {
              const Icon = serviceIcon(s.name, s.description ?? "", (s as any).icon);
              const wide = i === 0 && services.length % 2 === 1;
              return (
                <div key={i} className="sk-tile sk-card" data-wide={wide ? "" : undefined}>
                  <span className="sk-ico" data-i={i % 3} aria-hidden><Icon size={20} strokeWidth={2} /></span>
                  <div className="sk-tile-b">
                    <div className="sk-tile-t">{s.name}</div>
                    {s.description && <div className="sk-tile-d">{s.description}</div>}
                    {!wide && price(s) && <div className="sk-tile-p">{price(s)}</div>}
                  </div>
                  {wide && price(s) && <span className="sk-tile-p">{price(s)}</span>}
                </div>
              );
            })}
          </div>
        )}
      </>);
    },
    gallery: () => {
      if (!gallery.length && !p.editor) return null;
      const open = (i: number) => (p.editor ? undefined : () => setShot(i));
      const label = (g: { caption?: string }, i: number) => g.caption ? `Open photo: ${g.caption}` : `Open photo ${i + 1}`;
      return part("gallery", "gallery", <>
        {head("gallery")}
        {!gallery.length ? hint("Add photos of your work") : shape.gallery === "grid" ? (
          <div className="sk-grid" data-n={Math.min(gallery.length, 3)}>
            {gallery.slice(0, 3).map((g, i) => (
              <button type="button" key={i} className="sk-grid-i" aria-label={i === 2 && gallery.length > 3 ? `View all ${gallery.length} photos` : label(g, i)} onClick={open(i)}>
                <img src={g.url} alt={g.caption || ""} loading="lazy" />
                {i === 2 && gallery.length > 3
                  ? <span className="sk-more">View all {gallery.length}</span>
                  : g.caption && (i === 0 || skin !== "luxe") && <span className="sk-cap">{g.caption}</span>}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="sk-swipe sk-snap" ref={swipeRef}>
              {gallery.map((g, i) => (
                <button type="button" key={i} className="sk-swipe-i" aria-label={label(g, i)} onClick={open(i)}>
                  <img src={g.url} alt={g.caption || ""} loading="lazy" />
                  {g.caption && <span className="sk-cap">{g.caption}</span>}
                </button>
              ))}
            </div>
            <Dots count={gallery.length} at={swipeAt} />
          </>
        )}
      </>);
    },
    projects: () => {
      const links = p.projectLinks ?? [];
      const slot = owns.includes("projects") ? null : p.slots?.projects;
      const has = !!slot || links.length > 0;
      if (!has && !(p.editor && sec("projects")?.enabled && !owns.includes("projects"))) return null;
      return part("projects", sec("projects")?.enabled ? "projects" : null, <>
        {head("projects", sec("projects")?.content?.heading)}
        {slot ? <div className="sk-embed">{slot}</div> : !links.length ? hint("Add before and after photos") : null}
        {links.length > 0 && (
          <div className="sk-social">
            {links.map((l) => <a key={l.id} className="sk-soc" href={`/project/${l.id}`}>{l.title}{l.location ? ` · ${l.location}` : ""}</a>)}
          </div>
        )}
      </>);
    },
    quote_calculator: () => p.slots?.quote_calculator
      ? part("quote_calculator", "quote_calculator", <>{head("quote_calculator", sec("quote_calculator")?.content?.heading)}<div className="sk-embed sk-card">{p.slots.quote_calculator}</div></>, { id: "quote-calculator-section" })
      : null,
    reviews: () => {
      const typedOn = !!sec("testimonials")?.enabled;
      if (!reviewList.length && !p.slots?.review_form && !(p.editor && typedOn)) return null;
      return part("reviews", typedOn ? "testimonials" : null, <>
        {shape.reviews === "card" && head("reviews")}
        {!reviewList.length ? (p.slots?.review_form ? null : hint("Reviews from customers and testimonials you add show here")) : (
          <>
            <div className="sk-revs sk-snap" ref={revRef}>
              {reviewList.map((r) => (
                <figure key={r.key} className="sk-rev sk-card" data-review-kind={r.customer ? "customer" : "testimonial"}>
                  <span className="sk-rev-mark sk-foil" aria-hidden>{shape.reviews === "framed" ? "“" : "”"}</span>
                  <p className="sk-kick">{skinWords(skin, "reviews")[0]}</p>
                  {r.customer
                    ? <div className="sk-stars" role="img" aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}</div>
                    : <p className="sk-rev-kind">{TESTIMONIAL_LABEL}</p>}
                  <blockquote className="sk-rev-q">{r.text}</blockquote>
                  {r.name && (
                    <figcaption className="sk-rev-who">
                      <span className="sk-rev-av" aria-hidden>{initialsOf(r.name)}</span>
                      <div><div className="sk-rev-name">{r.name}</div>{r.customer && <div className="sk-rev-sub">Customer review</div>}</div>
                    </figcaption>
                  )}
                  {r.reply && <p className="sk-rev-reply"><b>Reply from the business:</b> {r.reply}</p>}
                </figure>
              ))}
            </div>
            <Dots count={reviewList.length} at={revAt} />
          </>
        )}
        {p.slots?.review_form
          ? <div className="sk-embed sk-card">{p.slots.review_form}</div>
          : p.onLeaveReview && <div className="sk-tools"><button type="button" onClick={p.onLeaveReview}>Leave a review</button></div>}
      </>);
    },
    booking: () => {
      if (!bookingOn) return null;
      const day = picks[Math.min(dayAt, picks.length - 1)];
      const time = day?.times[Math.min(timeAt, day.times.length - 1)];
      const word = skin === "luxe" ? "Reserve" : "Book";
      const dayName = day ? day.dow.charAt(0) + day.dow.slice(1).toLowerCase() : "";
      return part("booking", "booking", <>
        {head("booking", picks.length ? null : sec("booking")?.content?.bookingHeading)}
        {!picks.length ? (
          p.editor && !p.canBook ? hint("Set your hours in Bookings and your open times show here")
            : <div className="sk-panel sk-card"><button type="button" className="sk-btn sk-btn-main sk-shine sk-foilbg" data-book-slot onClick={() => p.onBook?.()}>{sec("booking")?.content?.bookingHeading || "Book an appointment"}</button></div>
        ) : (
          <div className="sk-panel sk-card">
            <div className="sk-days" role="group" aria-label="Day" style={{ ["--sk-n" as any]: picks.length }}>
              {picks.map((d, i) => (
                <button type="button" key={d.iso} className="sk-day" aria-pressed={d === day} aria-label={`${d.dow} ${d.day}`} onClick={() => { setDayAt(i); setTimeAt(0); }}>
                  <span className="sk-day-w">{d.dow}</span><span className="sk-day-n sk-serif sk-g">{d.day}</span>
                </button>
              ))}
            </div>
            <div className="sk-times" role="group" aria-label="Time">
              {day.times.map((t, i) => <button type="button" key={t} className="sk-time" aria-pressed={t === time} onClick={() => setTimeAt(i)}>{t}</button>)}
            </div>
            <button type="button" className="sk-btn sk-btn-main sk-shine sk-foilbg" data-book-slot onClick={() => p.onBook?.({ iso: day.iso, time: time! })}>{word} {dayName} {time}</button>
          </div>
        )}
      </>, { id: "booking-section" });
    },
    contact: () => {
      const c = sec("contact")?.content ?? {};
      const f = p.contact;
      const field = (key: "name" | "phone" | "email" | "message", label: string, placeholder: string, o: { type?: string; area?: boolean; autoComplete?: string } = {}) => (
        <label className="sk-field" data-area={o.area ? "" : undefined}>
          <span className="sk-field-l">{label}</span>
          {o.area
            ? <textarea className="sk-input" rows={2} placeholder={placeholder} value={f?.values[key] ?? ""} readOnly={!f} tabIndex={f ? undefined : -1} onChange={(e) => f?.onChange({ [key]: e.target.value })} />
            : <input className="sk-input" type={o.type ?? "text"} autoComplete={o.autoComplete} placeholder={placeholder} value={f?.values[key] ?? ""} readOnly={!f} tabIndex={f ? undefined : -1} onChange={(e) => f?.onChange({ [key]: e.target.value })} />}
        </label>
      );
      return part("contact", "contact", <>
        {head("contact", c.heading)}
        {c.description && <p className="sk-p">{c.description}</p>}
        {f?.sent ? <div className="sk-sent sk-card" role="status">Message sent<small>We'll be in touch shortly.</small></div> : (
          <div className="sk-form sk-panel sk-card" data-static={f ? undefined : ""}>
            {f && <input className="sk-hp" type="text" name="website_url" value={f.honeypot} onChange={(e) => f.onHoneypot(e.target.value)} autoComplete="off" tabIndex={-1} aria-hidden="true" />}
            {field("name", "Name", "Your name", { autoComplete: "name" })}
            {field("phone", "Phone", "Your number", { type: "tel", autoComplete: "tel" })}
            {field("email", "Email", "you@example.com", { type: "email", autoComplete: "email" })}
            {field("message", "The job", "What do you need done?", { area: true })}
            {f && <ReminderConsent id="reminder-consent-skin" business={company || p.name} checked={f.values.remind === true} onChange={(remind) => f.onChange({ remind })} className="sk-consent" />}
            <button type="button" className="sk-btn sk-btn-send" onClick={f?.onSubmit} disabled={!!f?.submitting}>{f?.submitting ? "Sending…" : skin === "luxe" ? "Send" : "Send request"}</button>
          </div>
        )}
      </>, { id: "contact-form-section" });
    },
    quote_request: () => {
      if (!p.slots?.quote_request && !p.editor) return null;
      return part("quote_request", "quote_request", <>
        {head("quote_request", sec("quote_request")?.content?.heading)}
        {p.slots?.quote_request ? <div className="sk-embed sk-card">{p.slots.quote_request}</div> : <p className="sk-p">Customers fill in a short form here to ask you for a quote.</p>}
      </>, { id: "quote-request-section" });
    },
    photo_quote: () => p.photoQuote
      ? part("photo_quote", null, <>{head("photo_quote", p.photoQuoteHeading)}<div className="sk-embed sk-card">{p.photoQuote}</div></>, { id: "photo-quote-section" })
      : null,
    social: () => {
      const links = ((sec("social")?.content?.links ?? []) as Array<{ platform?: string; url?: string }>).filter((l) => l?.url);
      if (!links.length && !p.editor) return null;
      return part("social", "social", <>
        {head("social")}
        {!links.length ? hint("Add social links") : (
          <div className="sk-social">
            {links.map((l, i) => {
              const key = (l.platform || "website").toLowerCase().replace("/x", "");
              const Icon = SOCIAL[key] ?? Globe;
              const name = (l.platform || "Website").replace(/^./, (ch) => ch.toUpperCase());
              return <a key={i} className="sk-soc" data-social-link={key} href={p.editor ? undefined : l.url} target="_blank" rel="noopener noreferrer"><Icon size={16} aria-hidden />{name}</a>;
            })}
          </div>
        )}
      </>);
    },
  };

  // The pro's own order. Reviews sit where Testimonials is; saved reviews show even when that section is off.
  const order = p.sections.filter((s) => s.enabled && s.id !== "hero" && (s.id === "projects" || !owns.includes(s.id))).map((s) => (s.id === "testimonials" ? "reviews" : s.id));
  if (!order.includes("reviews")) {
    const before = order.findIndex((id) => ["booking", "contact", "quote_request", "social"].includes(id));
    order.splice(before === -1 ? order.length : before, 0, "reviews");
  }
  // Photo quote sits just before the ways to get in touch.
  if (p.photoQuote) {
    const before = order.findIndex((id) => ["booking", "contact", "quote_request", "social"].includes(id));
    order.splice(before === -1 ? order.length : before, 0, "photo_quote");
  }
  if (!order.includes("projects") && p.projectLinks?.length) order.splice(Math.max(0, order.indexOf("reviews")), 0, "projects");
  const drawn = order.filter((id, i) => order.indexOf(id) === i && draw[id]).map((id) => draw[id]()).filter(Boolean);

  // The Trust panel sits right under the facts, before the pro's own sections. Each tile is there only when it is true.
  const tiles = p.trust ?? [];
  const figures = tiles.filter((t) => t.value).length;
  const trustBody = tiles.length > 0 ? (
    <>
      {head("trust")}
      <div className="sk-trust-grid">
        {tiles.map((t) => {
          const Icon = TRUST_ICON[t.id];
          const shared = t.documentShared === true && !!p.onTrustDocument;
          const isDoc = t.id === "licence" || t.id === "insurance";
          const body = (
            <>
              <span className="sk-trust-ico" aria-hidden><Icon size={20} strokeWidth={1.8} /></span>
              <div className="sk-trust-b">
                {t.value
                  ? <p className="sk-trust-t"><span className="sk-trust-v sk-foil sk-grad">{t.value}</span> {t.title}</p>
                  : <p className="sk-trust-t">{t.title}</p>}
                {t.lines.map((l) => <p key={l} className="sk-trust-l" data-verified={l.startsWith("Verified by") ? "" : undefined}>{l}</p>)}
                {!p.editor && isDoc && shared && <p className="sk-trust-l" style={{ textDecoration: "underline" }}>View approved document</p>}
              </div>
              {!p.editor && <ChevronRight className="sk-trust-more" size={16} aria-hidden />}
            </>
          );
          const common = { className: "sk-trust-i sk-card", "data-trust": t.id, "data-figure": t.value ? "" : undefined, "data-wide": !t.value || figures === 1 ? "" : undefined };
          // In the editor the whole panel is one button to Settings; on a card every tile opens its details.
          if (p.editor) return <div key={t.id} {...common}>{body}</div>;
          const label = t.id === "reviews" ? `${t.value} out of 5, ${t.lines[0] ?? ""}. Go to reviews` : `${[t.value, t.title].filter(Boolean).join(" ")}. ${t.lines.join(". ")}. Show details`;
          return (
            <div role="button" tabIndex={0} key={t.id} {...common} aria-label={label} aria-haspopup={t.id === "reviews" ? undefined : "dialog"} style={{ cursor: "pointer" }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}
              onClick={() => {
                if (t.id !== "reviews") { setTrustAt(t.id); return; }
                const to = root.current?.querySelector<HTMLElement>('[data-skin-section="reviews"]');
                if (!to) { setTrustAt(t.id); return; }
                to.setAttribute("data-in", "");
                to.setAttribute("tabindex", "-1");
                const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                to.scrollIntoView?.({ behavior: calm ? "auto" : "smooth", block: "start" });
                to.focus({ preventScroll: true });
              }}>
              {body}
            </div>
          );
        })}
      </div>
    </>
  ) : p.editor && p.trust ? <>{head("trust")}{hint("Add your licence and insurance in Settings, Trust")}</> : null;
  const trustPanel = !trustBody ? null : p.editor && p.onTrust ? (
    <div role="button" tabIndex={0} aria-label="Open Trust settings" data-trust-open style={{ cursor: "pointer" }}
      onClick={p.onTrust} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); p.onTrust!(); } }}>
      <section className="sk-sec sk-trust" data-skin-section="trust">{trustBody}</section>
    </div>
  ) : <section className="sk-sec sk-trust" data-skin-section="trust" aria-label="Trust">{trustBody}</section>;

  const quick = !ownHero ? [
    { id: "vcard", label: "Save contact" }, { id: "share", label: "Share" },
  ] : [];
  const signName = skin === "luxe" ? p.name : company || p.name;
  const signSub = skin === "luxe" ? [company, city] : [p.hours, city];

  return (
    <div ref={root} className={`sk sk-body sk-${skin}${skin === "luxe" || skin === "glass" ? "" : " sk-gen"}`} data-skin={skin} data-tone={look.tone} data-skin-exact={look.exact ? "" : undefined}
      data-editor={p.editor ? "" : undefined} style={look.vars as React.CSSProperties}>
      <SkinBackdrop look={look} part="body" length={Math.ceil(drawn.length / 1.5)} />
      {quick.length > 0 && (
        <div className="sk-quick" data-skin-section="quick" style={{ ["--sk-n" as any]: quick.length }}>
          {quick.map((q) => <button type="button" key={q.id} className="sk-quick-i" data-card-action={q.id} onClick={p.onAction ? () => p.onAction!(q.id) : undefined}>{q.label}</button>)}
        </div>
      )}
      {facts.length > 0 && look.templateId !== "aurora" && (
        <div className="sk-sec sk-facts" data-skin-section="facts"><SkinFacts facts={facts} /></div>
      )}
      {trustPanel}
      {drawn}
      {p.slots?.scan && (
        <section className="sk-sec sk-scan" data-skin-section="scan" id="scan-to-save-section">
          {head("scan")}<div className="sk-embed sk-card">{p.slots.scan}</div>
        </section>
      )}
      <footer className="sk-foot" data-skin-section="footer">
        <div className="sk-rule" aria-hidden><i /><b /><i /></div>
        {p.logoUrl && /^#[0-9a-f]{6}$/i.test(look.bg) && <LogoImg saved={p.logoUrl} background={look.bg} alt={company ? `${company} logo` : "Logo"} className="sk-foot-logo" loading="lazy" />}
        <p className="sk-sign sk-foil sk-grad">{signName}</p>
        {signSub.filter(Boolean).length > 0 && <p className="sk-foot-sub">{signSub.filter(Boolean).join(" · ")}</p>}
        <p className="sk-powered" data-card-powered>
          {p.poweredHref
            ? <a href={p.poweredHref} onClick={p.onPowered}>Powered by&nbsp;<b>guzzl</b>.pro</a>
            : <span>Powered by&nbsp;<b>guzzl</b>.pro</span>}
        </p>
        {p.tools && <div className="sk-tools">{p.tools}</div>}
        {p.footerLinks}
      </footer>
      {acts.length > 0 && (
        <div className="sk-dock" data-skin-section="dock" role="group" aria-label="Quick actions">
          {acts.map((a) => (
            <button type="button" key={a.id} className="sk-dock-b" data-dock-action={a.id} onClick={p.onAction ? () => p.onAction!(a.id, "dock") : undefined}>{DOCK_LABEL[a.id] ?? a.label}</button>
          ))}
        </div>
      )}
      {shot !== null && gallery[shot] && <Lightbox images={gallery} at={shot} onAt={setShot} />}
      {(() => {
        const open = trustAt ? tiles.find((t) => t.id === trustAt) : null;
        if (!open || p.editor) return null;
        const isDoc = open.id === "licence" || open.id === "insurance";
        return (
          <TrustDetailsSheet tile={open} tone={look.tone === "dark" ? "dark" : "light"} onClose={() => setTrustAt(null)}
            onNudge={p.onTrustSettings} canViewShared={isDoc && open.documentShared === true && !!p.onTrustDocument} owner={p.trustDocumentOwner === true}
            onViewDocument={isDoc && p.onTrustDocument ? () => { setTrustAt(null); p.onTrustDocument!(open.id as "licence" | "insurance"); } : undefined} />
        );
      })()}
    </div>
  );
}

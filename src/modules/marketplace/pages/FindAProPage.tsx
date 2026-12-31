import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  ArrowRight, BadgeCheck, CalendarCheck, CreditCard, Droplets, Fan, FileCheck2, HardHat, Home, LocateFixed,
  Loader2, MapPin, PaintRoller, Radio, Search, Snowflake, Sparkles, Sprout, Tag, Trash2, Trees, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import FooterSection from "@/modules/landing/components/FooterSection";
import { useMarketplaceProfessions } from "@/hooks/useMarketplace";
import { POPULAR_TRADES, searchPath } from "@/lib/findAPro";
import InstallHint, { noteFindAProSearch } from "@/components/pwa/InstallHint";
import { SITE_ORIGIN } from "@/lib/siteSchema";
import FindAProHeader from "../components/findapro/FindAProHeader";
import CustomerHeroVisual from "../components/findapro/CustomerHeroVisual";
import CustomerHowItWorks from "../components/findapro/CustomerHowItWorks";
import ProsNearYou from "../components/findapro/ProsNearYou";
import InviteAPro from "../components/findapro/InviteAPro";

const PAGE_TITLE = "Find a Local Pro | Quotes, Booking & Online Payment | guzzl.pro";
const PAGE_DESCRIPTION =
  "Find a local service pro on guzzl.pro. Free for customers: see services and prices, ask for a quote, book a time online and pay your invoice in one place.";
const PAGE_URL = `${SITE_ORIGIN}/marketplace`;

const TRADE_ICONS: Record<string, LucideIcon> = {
  Plumbing: Droplets, Electrical: Zap, Landscaping: Trees, "Snow Removal": Snowflake, Roofing: Home, Cleaning: Sparkles,
  Painting: PaintRoller, Handyman: Wrench, HVAC: Fan, "General Contractor": HardHat, "Lawn Care": Sprout, "Junk Removal": Trash2,
};

// Every tile describes something customers can do in the app today.
const BENEFITS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: BadgeCheck, title: "Free for customers", desc: "Searching, asking for a quote and booking cost you nothing. You only pay the pro for the work." },
  { icon: Tag, title: "See services and prices before you call", desc: "A pro's card lists what they do and the prices they've posted." },
  { icon: CalendarCheck, title: "Book a time online, no phone tag", desc: "Pick an open time on the pro's booking page and you're set." },
  { icon: FileCheck2, title: "Get a written estimate you can approve in one tap", desc: "The estimate opens from a link. No account, no printing." },
  { icon: CreditCard, title: "Pay your invoice online", desc: "Your invoice opens from a link, with a pay button when the pro has set one up." },
  { icon: Radio, title: "\"On duty now\" shows who's working today", desc: "Pros switch it on when they're taking jobs, so you know who to try first." },
];

const FAQ = [
  {
    q: "Is it free for customers?",
    a: "Yes. Searching, asking for a quote, booking a time and opening your estimate or invoice are all free. You only pay the pro for the work they do.",
  },
  {
    q: "How are pros listed?",
    a: "Each pro makes a free guzzl.pro card and confirms their email address before they show up here. Some pros carry a Verified badge. That badge means they confirmed their email, filled in their name and trade, and have had at least one customer contact them through guzzl.pro. We don't check licenses or insurance, so ask the pro about those before work starts.",
  },
  {
    q: "What if no pro answers?",
    a: "We'll help you find one. Your request stays open, and you can check on it any time from the link you get after you send it. If nobody near you is on guzzl.pro yet, leave your email and we'll let you know when a pro joins, or invite a pro you already know.",
  },
  {
    q: "Do I pay through guzzl.pro?",
    a: "You pay the pro, not us. The pro sends you a link to your invoice, which shows what you owe. If the pro has set up online payment, the invoice has a Pay with PayPal or Pay by card button that takes you to PayPal's or Stripe's own page to finish. If you pay another way, such as e-transfer, cash or cheque, tap \"I've sent payment\" so the pro knows to look for it. guzzl.pro never holds your money.",
  },
];

function HeroSearch({ where, setWhere }: { where: string; setWhere: (v: string) => void }) {
  const navigate = useNavigate();
  const [what, setWhat] = useState("");
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const { data: profData } = useMarketplaceProfessions();
  const tradeNames = useMemo(() => profData?.professions.map((p) => p.name) ?? [], [profData]);

  const suggestions = useMemo(() => {
    const all = [...POPULAR_TRADES.map((t) => t.label), ...tradeNames];
    const typed = what.trim().toLowerCase();
    const seen = new Set<string>();
    return all
      .filter((name) => {
        const key = name.toLowerCase();
        if (seen.has(key) || (typed && !key.includes(typed)) || key === typed) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
  }, [what, tradeNames]);

  const useMyLocation = () => {
    if (!navigator.geolocation) { setLocateError("Your browser can't share your location. Type your town instead."); return; }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json&zoom=10`,
            { headers: { "Accept-Language": "en" } },
          );
          const data = await res.json();
          const town = data.address?.city || data.address?.town || data.address?.village || data.address?.county;
          if (town) setWhere(town); else setLocateError("We couldn't work out your town. Type it instead.");
        } catch {
          setLocateError("We couldn't work out your town. Type it instead.");
        }
        setLocating(false);
      },
      () => { setLocating(false); setLocateError("Location is switched off. Type your town instead."); },
      { timeout: 8000 },
    );
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    noteFindAProSearch();
    navigate(searchPath(what, where, tradeNames));
  };

  return (
    <form onSubmit={submit} role="search" className="max-w-3xl">
      <div className="rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-craft)] flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2 text-left">
        <div className="relative flex-1 min-w-0">
          <label htmlFor="find-what" className="sr-only">What do you need?</label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            id="find-what" type="text" autoComplete="off" maxLength={80} placeholder="What do you need?"
            role="combobox" aria-expanded={open && suggestions.length > 0} aria-controls="find-what-list" aria-autocomplete="list"
            value={what} onChange={(e) => { setWhat(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
            className="h-12 w-full rounded-xl bg-transparent pl-10 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          {open && suggestions.length > 0 && (
            <ul id="find-what-list" role="listbox" className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-lg">
              {suggestions.map((name) => (
                <li key={name} role="option" aria-selected={false}>
                  <button
                    type="button" tabIndex={-1}
                    onMouseDown={(e) => { e.preventDefault(); setWhat(name); setOpen(false); }}
                    className="flex min-h-11 w-full items-center px-4 text-left text-sm text-popover-foreground hover:bg-primary/10"
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="hidden sm:block lg:hidden xl:block w-px self-stretch bg-border" aria-hidden="true" />
        <div className="relative flex-1 min-w-0 border-t border-border sm:border-0 lg:border-t xl:border-0">
          <label htmlFor="find-where" className="sr-only">Where?</label>
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            id="find-where" type="text" autoComplete="address-level2" maxLength={80} placeholder="City, ZIP or postal code"
            value={where} onChange={(e) => setWhere(e.target.value)}
            className="h-12 w-full rounded-xl bg-transparent pl-10 pr-12 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          <button
            type="button" onClick={useMyLocation} disabled={locating} aria-label="Use my location"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-11 w-11 inline-flex items-center justify-center rounded-lg text-primary hover:bg-primary/10 disabled:opacity-60"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          </button>
        </div>
        <Button type="submit" size="lg" className="h-12 px-7 rounded-xl text-base">Search</Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" aria-label="Quick trades">
        {[
          ["Plumber", "plumber"], ["Electrician", "electrician"], ["Landscaper", "landscaper"],
          ["Snow removal", "snow-removal"], ["Handyman", "handyman"], ["Cleaning", "cleaner"],
        ].map(([label, slug]) => <Link key={slug} to={`/discover/${slug}`} className="rounded-full border border-primary/20 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{label}</Link>)}
      </div>
      {locateError && <p role="status" className="mt-2 text-sm text-muted-foreground">{locateError}</p>}
    </form>
  );
}

/** Customer-facing "Find a pro" landing page. */
export default function FindAProPage() {
  const [where, setWhere] = useState("");

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <Helmet>
        <title>{PAGE_TITLE}</title>
        <meta name="description" content={PAGE_DESCRIPTION} />
        <link rel="canonical" href={PAGE_URL} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={PAGE_TITLE} />
        <meta property="og:description" content={PAGE_DESCRIPTION} />
        <meta property="og:url" content={PAGE_URL} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={PAGE_TITLE} />
        <meta name="twitter:description" content={PAGE_DESCRIPTION} />
      </Helmet>
      <FindAProHeader />
      <InstallHint />

      {/* 1. Hero */}
      <section className="relative border-b border-border/40">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at 85% 25%, hsl(var(--primary) / 0.16), transparent 65%), radial-gradient(ellipse at 10% 90%, hsl(var(--primary) / 0.08), transparent 60%)" }} aria-hidden="true" />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 py-12 md:py-16 lg:py-20 grid lg:grid-cols-[1.15fr_1fr] items-center gap-10 lg:gap-12">
          <div className="min-w-0">
          <h1 className="text-display text-4xl sm:text-5xl xl:text-6xl mb-5">Find a local pro. Get a quote. Book it.</h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mb-8">
            Free for customers. See prices up front, book online and pay your invoice in one place.
          </p>
          <HeroSearch where={where} setWhere={setWhere} />
          <div className="mt-5">
            <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal py-2.5 px-5 bg-background/80 gap-1.5">
              <Link to="/request-service">
                Describe your job and we'll find you a pro <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </Button>
          </div>
          </div>
          <div className="w-full max-w-[360px] sm:max-w-[440px] lg:max-w-none mx-auto"><CustomerHeroVisual /></div>
        </div>
      </section>

      {/* 2. Why guzzl.pro */}
      <section className="py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <h2 className="text-display text-3xl md:text-4xl text-center mb-10">Why guzzl.pro</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <span className="h-11 w-11 rounded-xl bg-primary/10 text-primary inline-flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-lg font-semibold leading-snug text-foreground mb-1.5">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How it works */}
      <div className="bg-muted/30 border-y border-border/40"><CustomerHowItWorks /></div>

      {/* 4. Popular trades */}
      <section className="py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-8">
            <h2 className="text-display text-3xl md:text-4xl">Popular trades</h2>
            <Link to="/marketplace/services" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              See all services <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {POPULAR_TRADES.map(({ label, slug }) => {
              const Icon = TRADE_ICONS[label] ?? Wrench;
              return (
                <Link
                  key={slug} to={`/discover/${slug}`}
                  className="group rounded-2xl border border-border bg-card p-4 sm:p-6 flex flex-col gap-3 min-h-[120px] hover:border-primary/40 hover:shadow-[var(--shadow-craft)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="h-11 w-11 rounded-xl bg-primary/10 text-primary inline-flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-base sm:text-lg font-semibold text-foreground group-hover:text-primary transition-colors">{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Pros near you */}
      <div className="border-t border-border/40"><ProsNearYou area={where} /></div>

      {/* 6. Invite a pro */}
      <InviteAPro />

      {/* 7. FAQ */}
      <section className="py-16 md:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="text-display text-3xl md:text-4xl text-center mb-8">Questions customers ask</h2>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map(({ q, a }) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left text-base min-h-11">{q}</AccordionTrigger>
                <AccordionContent className="text-[15px] text-muted-foreground leading-relaxed">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* 8. Pro strip */}
      <section className="bg-accent text-accent-foreground">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-center">
          <p className="text-base font-semibold">Are you a pro? Get listed free.</p>
          <Button asChild variant="secondary" className="h-11 gap-1.5">
            <Link to="/">See how it works for pros <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </div>
      </section>

      <FooterSection />
    </div>
  );
}

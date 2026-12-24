import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft } from "lucide-react";
import FooterSection from "@/modules/landing/components/FooterSection";
import { SITE_ORIGIN } from "@/lib/siteSchema";
import { CATEGORIES } from "../data/mockData";
import FindAProHeader from "../components/findapro/FindAProHeader";

/** The full A to Z list of services, moved off the main Find a pro page. */
export default function AllServicesPage() {
  const groups = useMemo(() => {
    const byLetter = new Map<string, { key: string; label: string }[]>();
    [...CATEGORIES]
      .sort((a, b) => a.label.localeCompare(b.label))
      .forEach(({ key, label }) => {
        const letter = /[a-z]/i.test(label[0]) ? label[0].toUpperCase() : "#";
        byLetter.set(letter, [...(byLetter.get(letter) ?? []), { key, label }]);
      });
    return Array.from(byLetter.entries());
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <Helmet>
        <title>All Services | Find a Local Pro | guzzl.pro</title>
        <meta name="description" content="Browse every service on guzzl.pro from A to Z and find a local pro for the job." />
        <link rel="canonical" href={`${SITE_ORIGIN}/marketplace/services`} />
      </Helmet>
      <FindAProHeader />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-14">
        <Link to="/marketplace" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Find a pro
        </Link>
        <h1 className="text-display text-3xl md:text-4xl mt-2 mb-2">All services</h1>
        <p className="text-muted-foreground mb-6">Pick a service to see pros for it.</p>
        <nav aria-label="Jump to a letter" className="flex flex-wrap gap-1 mb-8">
          {groups.map(([letter]) => (
            <a key={letter} href={`#services-${letter}`} className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-border text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary">
              {letter}
            </a>
          ))}
        </nav>
        <div className="space-y-8">
          {groups.map(([letter, items]) => (
            <section key={letter} id={`services-${letter}`} className="scroll-mt-20">
              <h2 className="text-lg font-bold text-primary border-b border-border pb-1 mb-2">{letter}</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6">
                {items.map(({ key, label }) => (
                  <li key={key}>
                    <Link to={`/marketplace/category/${key}`} className="inline-flex min-h-11 sm:min-h-9 items-center text-sm text-foreground/80 hover:text-primary">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
      <FooterSection />
    </div>
  );
}

import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import VerificationBadge from "@/components/trust/VerificationBadge";
import CustomerWaitlist from "@/modules/marketplace/components/CustomerWaitlist";
import { useMarketplaceListings, type MarketplaceListing } from "@/hooks/useMarketplace";
import { prosForArea } from "@/lib/findAPro";

function OnDutyBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
      <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" /> On duty now
    </span>
  );
}

function ProCard({ pro }: { pro: MarketplaceListing }) {
  const initials = (pro.name ?? "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const area = pro.service_area || pro.city;
  const verified = pro.verification_level === "verified" || pro.verification_level === "pro_verified";
  return (
    <article data-testid="pro-card" className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-4 min-w-0">
      <div className="flex items-start gap-3 min-w-0">
        <Avatar className="h-16 w-16 rounded-xl border border-border shrink-0">
          <AvatarImage src={pro.avatar_url ?? undefined} alt={pro.name ?? ""} className="object-cover" />
          <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-semibold">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="font-semibold text-foreground truncate">{pro.name}</h3>
            {verified && <VerificationBadge level={pro.verification_level as any} size="xs" showLabel={false} />}
          </div>
          {pro.company && <p className="text-sm text-muted-foreground truncate">{pro.company}</p>}
          {pro.profession_name && <p className="text-sm font-medium text-foreground truncate">{pro.profession_name}</p>}
          {area && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground min-w-0">
              <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{area}</span>
            </p>
          )}
        </div>
      </div>
      {pro.is_on_duty && <div><OnDutyBadge /></div>}
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button asChild variant="outline" className="h-11"><Link to={`/${pro.handle}`}>View card</Link></Button>
        <Button asChild className="h-11"><Link to={`/${pro.handle}?quote=1`}>Request quote</Link></Button>
      </div>
    </article>
  );
}

/** Real marketplace pros only (the listing query already leaves out demo and unconfirmed accounts). Never padded. */
export default function ProsNearYou({ area }: { area: string }) {
  const { data, isLoading } = useMarketplaceListings({});
  const town = area.trim();
  const { pros, needsHelpBox } = prosForArea(data, town);

  return (
    <section id="pros" className="py-16 md:py-20 scroll-mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-display text-3xl md:text-4xl mb-2">{town.length >= 2 ? `Pros near ${town}` : "Pros near you"}</h2>
          <p className="text-muted-foreground">
            {town.length >= 2
              ? "Real pros with a guzzl.pro card who work in your area."
              : "Real pros with a guzzl.pro card. Type your town in the search above to see who works near you."}
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
          </div>
        ) : (
          <>
            {pros.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pros.map((pro) => <ProCard key={pro.id} pro={pro} />)}
              </div>
            )}
            {needsHelpBox && (
              <div className={`grid gap-4 md:grid-cols-2 ${pros.length > 0 ? "mt-6" : ""}`}>
                <div data-testid="adding-pros-box" className="rounded-2xl border border-primary/20 p-6 flex flex-col justify-center" style={{ background: "var(--panel-blue-gradient)" }}>
                  <h3 className="text-xl font-semibold text-foreground mb-2">We're adding local pros every week.</h3>
                  <p className="text-foreground/80 mb-5">Tell us what you need and we'll find someone for you.</p>
                  <div>
                    <Button asChild className="h-11 gap-1.5">
                      <Link to="/request-service">Describe your job <ArrowRight className="h-4 w-4" /></Link>
                    </Button>
                  </div>
                </div>
                <CustomerWaitlist
                  key={town}
                  area={town.length >= 2 ? town : ""}
                  heading={pros.length > 0 ? "Want to hear when more pros join near you? Leave your email." : undefined}
                  hideInviteLink
                  className="max-w-none mx-0 rounded-2xl"
                />
              </div>
            )}
            {!needsHelpBox && (
              <div className="mt-6">
                <Button asChild variant="outline" className="h-11 gap-1.5">
                  <Link to="/discover">See all pros <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

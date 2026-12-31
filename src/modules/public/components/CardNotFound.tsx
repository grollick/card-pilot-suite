import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import { cleanHandle, rememberWantedHandle } from "@/lib/wantedHandle";

interface CardNotFoundProps {
  /** The first part of the address the visitor opened, e.g. "mikes-plumbing". */
  handle?: string;
  /** True when the address had a second part (an extra card), so the name itself may be taken. */
  extraCard?: boolean;
  /** The pro exists but this card is switched off or is not at this address: same help, no name offer. */
  unavailable?: boolean;
}

/** Shown when there is no card at this address. Search engines are told not to list it. */
export default function CardNotFound({ handle, extraCard, unavailable }: CardNotFoundProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const wanted = extraCard || unavailable ? null : cleanHandle(handle);

  const { data: free } = useQuery({
    queryKey: ["handle-available", wanted],
    enabled: !!wanted,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("is_handle_available", { p_handle: wanted! });
      if (error) throw error;
      return data === true;
    },
  });

  const search = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim().slice(0, 80);
    navigate(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background" data-testid="card-not-found">
      <Helmet>
        <title>{unavailable ? "Card not available | guzzl.pro" : "Card not found | guzzl.pro"}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="px-4 h-14 flex items-center border-b border-border/40">
        <GuzzlLogo />
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-foreground">{unavailable ? "This card isn't available right now" : "We can't find that card"}</h1>
            <p className="text-sm text-muted-foreground">
              {unavailable
                ? "The pro may have taken it offline for now. You can look for another pro below."
                : handle
                ? <>There's no card at <span className="font-medium text-foreground break-all">guzzl.pro/{handle}</span>. The link may have a typo, or the card may have been taken down.</>
                : "The link may have a typo, or the card may have been taken down."}
            </p>
          </div>

          <form onSubmit={search} className="space-y-2 text-left" role="search">
            <label htmlFor="not-found-search" className="text-sm font-medium text-foreground">Looking for a pro?</label>
            <div className="flex gap-2">
              <Input
                id="not-found-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Trade or name, like plumber"
                maxLength={80}
                className="h-11"
              />
              <Button type="submit" className="h-11 gap-2"><Search className="h-4 w-4" />Search</Button>
            </div>
          </form>

          {wanted && free && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="claim-handle">
              <p className="text-sm text-foreground">
                Want this name? <span className="font-semibold break-all">guzzl.pro/{wanted}</span> is free.
              </p>
              <Button asChild className="w-full h-11">
                <Link to={`/onboarding?handle=${encodeURIComponent(wanted)}`} onClick={() => rememberWantedHandle(wanted)}>
                  Create your free card
                </Link>
              </Button>
            </div>
          )}

          <Link to="/" className="inline-block text-sm text-primary hover:underline">Go to the guzzl.pro home page</Link>
        </div>
      </main>
    </div>
  );
}

import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recentCards } from "@/lib/recentCards";

/** Shown when the app is opened with no connection on a page that was not kept for offline use. */
export default function OfflinePage() {
  const cards = recentCards();
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"
      style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))", paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}>
      <div className="w-full max-w-md text-center">
        <WifiOff className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold">You're offline.</h1>
        <p className="mt-2 text-muted-foreground">
          {cards.length ? "Your recently viewed cards are still here." : "Connect to the internet and try again."}
        </p>
        {cards.length > 0 && (
          <ul className="mt-6 space-y-2 text-left" aria-label="Recently viewed cards">
            {cards.map((card) => (
              <li key={card.path}>
                {/* A full page load on purpose: the saved card opens from the device, not from the network. */}
                <a href={card.path} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 min-h-[56px] hover:border-primary/50">
                  {card.photo
                    ? <img src={card.photo} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover bg-muted" />
                    : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">{card.name.slice(0, 1).toUpperCase()}</span>}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{card.name}</span>
                    {card.detail && <span className="block truncate text-sm text-muted-foreground">{card.detail}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <Button className="mt-6 h-11" onClick={() => window.location.reload()}>Try again</Button>
      </div>
    </main>
  );
}

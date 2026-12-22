import { EXAMPLE_CARD_BANNER } from "@/lib/exampleCard";

/** Shown across the top of every demo account's card and business page. */
export default function ExampleCardBanner() {
  return (
    <div
      role="status"
      data-testid="example-card-banner"
      className="sticky top-0 z-50 bg-foreground text-background text-center text-sm font-semibold px-4 py-3"
    >
      {EXAMPLE_CARD_BANNER}
    </div>
  );
}

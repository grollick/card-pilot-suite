import { WifiOff } from "lucide-react";

/** On a card shown from the device with no connection: it is a saved copy, and forms will not send. */
export default function OfflineCardNote() {
  return (
    <div role="status" className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-accent px-4 py-2 text-center text-xs sm:text-sm font-medium text-accent-foreground"
      style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>You're offline. This is the saved copy of this card. Call and text still work; forms and booking need a connection.</span>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { normalizeRefCode } from "@/lib/repeatBusiness";
import { rememberRef } from "@/lib/referralLink";

/**
 * The small line on a card opened through a customer's share link (?ref=CODE):
 * "{First name} sent you. You both get {reward}." The server checks the code and the pro's offer;
 * the name shows only when the person who shared gave one. Nothing shows for a code that is not real.
 */
export default function ReferralBanner() {
  const { handle = "" } = useParams<{ handle: string }>();
  const [searchParams] = useSearchParams();
  const code = normalizeRefCode(searchParams.get("ref"));
  const [line, setLine] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    let live = true;
    if (!handle || !code) return;
    supabase.functions.invoke("card-growth", { body: { action: "ref_info", handle, code } }).then(({ data }) => {
      const info = data as { found?: boolean; banner?: string; code?: string } | null;
      if (!live || !info?.found || !info.banner) return;
      rememberRef(handle, info.code || code);
      setLine(info.banner);
    }).catch(() => null);
    return () => { live = false; };
  }, [handle, code]);

  if (!line || closed) return null;
  return (
    <div role="status" data-testid="referral-banner"
      className="fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] flex w-[min(92vw,28rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg">
      <span className="min-w-0 flex-1 text-center text-balance">{line}</span>
      <button type="button" aria-label="Close" onClick={() => setClosed(true)} className="shrink-0 rounded-full p-1 hover:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

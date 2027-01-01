import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Camera, FileText, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PHOTO_QUOTE_LIMITS } from "@/lib/photoQuote";
import { useDescribePhotoQuote, usePhotoQuotes, useSavePhotoQuoteSummary, type PhotoQuote } from "@/hooks/usePhotoQuotes";

/** The customer's photos, as small pictures that open full size in a new tab. */
export function PhotoQuotePhotos({ quote, size = 88 }: { quote: PhotoQuote; size?: number }) {
  if (!quote.photos.length) return <p className="text-xs text-muted-foreground">The photos could not be opened.</p>;
  return (
    <ul className="flex flex-wrap gap-2" data-photo-quote-photos>
      {quote.photos.map((p, i) => (
        <li key={p.path}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`Open photo ${i + 1} of ${quote.photos.length}`} className="block overflow-hidden rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <img src={p.url} alt={`Customer photo ${i + 1}`} loading="lazy" style={{ width: size, height: size }} className="object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function OneQuote({ quote }: { quote: PhotoQuote }) {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(quote.summary);
  useEffect(() => { setSummary(quote.summary); }, [quote.id, quote.summary]);
  const describe = useDescribePhotoQuote();
  const save = useSavePhotoQuoteSummary();
  const dirty = summary.trim() !== quote.summary.trim();

  return (
    <div className="space-y-3 border-t border-border pt-3 first:border-0 first:pt-0" data-photo-quote-id={quote.id}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-sm font-medium">{quote.service || "Photo quote"}</p>
          <p className="text-xs text-muted-foreground">Sent {format(new Date(quote.created_at), "MMM d, yyyy · h:mm a")}</p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => navigate(`/app/estimates?lead=${quote.lead_id ?? ""}&quote=${quote.id}`)}>
          <FileText className="h-3.5 w-3.5" aria-hidden /> Reply with estimate
        </Button>
      </div>
      <PhotoQuotePhotos quote={quote} />
      {quote.description && <p className="text-sm whitespace-pre-wrap"><span className="text-muted-foreground">Customer wrote:</span> {quote.description}</p>}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Label htmlFor={`pq-summary-${quote.id}`} className="text-xs">Your job summary (only you see this)</Label>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" disabled={describe.isPending}
            onClick={() => describe.mutate(quote.id, { onSuccess: (text) => setSummary(text) })}>
            {describe.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Sparkles className="h-3.5 w-3.5" aria-hidden />} Describe these photos
          </Button>
        </div>
        <Textarea id={`pq-summary-${quote.id}`} rows={3} maxLength={PHOTO_QUOTE_LIMITS.summaryChars} value={summary} onChange={(e) => setSummary(e.target.value)}
          placeholder="What the job looks like, in your words." />
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">The AI draft is a starting point: check it against the photos. It never sets a price and the customer never sees it. Each draft uses one of your monthly AI requests.</p>
          {dirty && <Button size="sm" variant="outline" className="h-8 shrink-0" disabled={save.isPending} onClick={() => save.mutate({ id: quote.id, summary })}>Save</Button>}
        </div>
      </div>
    </div>
  );
}

/** Contact page: the photo quotes this customer sent from the card. Nothing is shown when there are none. */
export default function PhotoQuoteCard({ leadId }: { leadId: string }) {
  const { data: quotes = [] } = usePhotoQuotes(leadId);
  if (!quotes.length) return null;
  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="photo-quote-card" aria-label="Photo quotes">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><Camera className="h-4 w-4 text-primary" aria-hidden /> Photo quote{quotes.length === 1 ? "" : "s"}</h2>
      {quotes.map((q) => <OneQuote key={q.id} quote={q} />)}
    </section>
  );
}

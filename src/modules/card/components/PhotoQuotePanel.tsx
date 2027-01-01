import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { tierAtLeast } from "@/lib/planTiers";
import {
  PHOTO_QUOTE_HEADING, PHOTO_QUOTE_LIMITS, PHOTO_QUOTE_MIN_TIER, PHOTO_QUOTE_NOTE, photoQuoteSettingsOf, withPhotoQuoteSettings,
  type PhotoQuoteSettings,
} from "@/lib/photoQuote";

/**
 * Card editor > Photo quote. On/off and the wording. Saved on the card itself (theme_json.photo_quote).
 * Free shows it locked and nothing appears on the card; the server checks the plan again anyway.
 */
export default function PhotoQuotePanel({ cardId, themeJson, onChange }: { cardId?: string | null; themeJson: unknown; onChange: (next: PhotoQuoteSettings) => void }) {
  const { planKey } = usePlanLimits();
  const saved = photoQuoteSettingsOf(themeJson);
  const [heading, setHeading] = useState(saved.heading);
  const [note, setNote] = useState(saved.note);
  useEffect(() => { setHeading(saved.heading); setNote(saved.note); }, [cardId, saved.heading, saved.note]);
  const save = (patch: Partial<PhotoQuoteSettings>) => onChange(withPhotoQuoteSettings(themeJson, patch));

  if (!tierAtLeast(planKey, PHOTO_QUOTE_MIN_TIER)) {
    return (
      <div className="space-y-3" data-testid="photo-quote-locked">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted"><Lock className="h-3.5 w-3.5 text-muted-foreground" /></span>
          <p className="text-xs text-muted-foreground">
            Customers snap a photo of the job on your card and you reply with an estimate. It comes with Pro and above.
          </p>
        </div>
        <Button asChild size="sm" className="w-full"><Link to="/app/plans">See plans</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="photo-quote-panel">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="photo-quote-on" className="text-sm font-medium">Photo quote on my card</Label>
          <p className="text-[11px] text-muted-foreground">Customers send up to {PHOTO_QUOTE_LIMITS.maxPhotos} photos with their name and number. You get a lead and an alert.</p>
        </div>
        <Switch id="photo-quote-on" checked={saved.enabled} onCheckedChange={(v) => save({ enabled: v })} aria-label="Photo quote on my card" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="photo-quote-heading" className="text-xs">Heading</Label>
        <Input id="photo-quote-heading" value={heading} maxLength={PHOTO_QUOTE_LIMITS.headingChars} placeholder={PHOTO_QUOTE_HEADING}
          onChange={(e) => setHeading(e.target.value)} onBlur={() => { if (heading.trim() !== saved.heading) save({ heading }); }} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="photo-quote-note" className="text-xs">Line under the heading</Label>
        <Input id="photo-quote-note" value={note} maxLength={PHOTO_QUOTE_LIMITS.noteChars} placeholder={PHOTO_QUOTE_NOTE}
          onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note.trim() !== saved.note) save({ note }); }} />
        <p className="text-[10px] text-muted-foreground">Leave either empty to use the wording shown.</p>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Photos are private: only you can open them, in the customer's contact page. Reply from there with an estimate.
      </p>
    </div>
  );
}

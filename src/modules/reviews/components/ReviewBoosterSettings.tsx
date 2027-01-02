import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, HelpCircle, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { tierAtLeast } from "@/lib/planTiers";
import { useReviewSettings, useSaveReviewSettings } from "@/hooks/useReviewBooster";
import {
  DEFAULT_REVIEW_MESSAGE, REVIEW_ASK_GAP_DAYS, REVIEW_DELAYS, REVIEW_LIMITS, REVIEW_MIN_TIER, REVIEW_REMINDERS,
  facebookReviewLink, fillReviewMessage, googleReviewLink, reviewSettingsOf, type ReviewSettings,
} from "@/lib/reviewBooster";

const DELAY_LABEL: Record<number, string> = { 0: "Right away", 2: "2 hours after", 24: "1 day after", 48: "2 days after" };

/**
 * Settings > Reviews. Every customer gets the same ask with the same links: there is no step that
 * sorts happy customers from unhappy ones, here or anywhere else. Free gets the link to send by hand,
 * with the same Google and Facebook buttons on the page;
 * sending it automatically comes with Pro and above, and the server checks the plan again.
 */
export default function ReviewBoosterSettings() {
  const { planKey } = usePlanLimits();
  const { data, isLoading } = useReviewSettings();
  const save = useSaveReviewSettings();
  const [draft, setDraft] = useState<ReviewSettings>(reviewSettingsOf(null));
  const [google, setGoogle] = useState("");
  const [facebook, setFacebook] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  useEffect(() => { if (data) { setDraft(data.settings); setGoogle(data.settings.googleUrl); setFacebook(data.settings.facebookUrl); } }, [data]);

  if (isLoading || !data) return null;
  const paid = tierAtLeast(planKey, REVIEW_MIN_TIER);
  const pageLink = data.handle ? `https://guzzl.pro/review/${data.handle}` : "";

  const commit = (patch: Partial<ReviewSettings>, note?: string) => {
    const next = reviewSettingsOf({ ...draft, ...patch });
    setDraft(next);
    save.mutate(next, { onSuccess: () => { if (note) toast.success(note); } });
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(pageLink); toast.success("Link copied"); }
    catch { toast.error("Couldn't copy. Press and hold the link to copy it."); }
  };
  const saveGoogle = () => {
    const value = google.trim();
    if (value === draft.googleUrl) return;
    if (!value) return commit({ googleUrl: "" }, "Google link removed");
    const clean = googleReviewLink(value);
    if (!clean) { toast.error("That doesn't look like a Google review link. It should start with g.page, google.com/maps or search.google.com/local/writereview."); return; }
    setGoogle(clean);
    commit({ googleUrl: clean }, "Google review link saved");
  };
  const saveFacebook = () => {
    const value = facebook.trim();
    if (value === draft.facebookUrl) return;
    if (!value) return commit({ facebookUrl: "" }, "Facebook link removed");
    const clean = facebookReviewLink(value);
    if (!clean) { toast.error("That doesn't look like a Facebook page link."); return; }
    setFacebook(clean);
    commit({ facebookUrl: clean }, "Facebook link saved");
  };

  const manualLink = (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="review-manual-link">
      <div>
        <p className="text-sm font-semibold">Ask for a review</p>
        <p className="text-xs text-muted-foreground mt-0.5">Send this link to a customer yourself, by text or email. It opens your review page.</p>
      </div>
      {pageLink ? (
        <div className="flex items-center gap-2">
          <Input readOnly value={pageLink} aria-label="Your review page link" onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" size="sm" variant="outline" onClick={copyLink} className="shrink-0 gap-1.5"><Copy className="h-3.5 w-3.5" /> Copy</Button>
        </div>
      ) : <p className="text-xs text-muted-foreground">Publish your card to get your link.</p>}
    </div>
  );

  const linkFields = (
    <>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="review-google" className="text-xs">Your Google review link</Label>
            <button type="button" className="text-muted-foreground hover:text-foreground" aria-label="How to find your Google review link" aria-expanded={showHelp} onClick={() => setShowHelp((v) => !v)}>
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
          <Input id="review-google" inputMode="url" value={google} placeholder="https://g.page/r/.../review" onChange={(e) => setGoogle(e.target.value)} onBlur={saveGoogle} />
          {showHelp && (
            <p className="text-[11px] text-muted-foreground" data-testid="review-google-help">
              Search for your business on Google while signed in to the account that manages it. Choose "Ask for reviews" (or "Get more reviews"), then copy the link. It starts with g.page, google.com/maps or search.google.com/local/writereview.
            </p>
          )}
          {!draft.googleUrl && <p className="text-[11px] text-muted-foreground">Without it, customers can still leave a review on your card.</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="review-facebook" className="text-xs">Facebook page link (optional)</Label>
          <Input id="review-facebook" inputMode="url" value={facebook} placeholder="https://www.facebook.com/yourpage/reviews" onChange={(e) => setFacebook(e.target.value)} onBlur={saveFacebook} />
        </div>
    </>
  );

  if (!paid) {
    return (
      <div className="space-y-4">
        {manualLink}
        <div className="rounded-xl border border-border bg-card p-4 space-y-4" data-testid="review-page-links">
          <div>
            <p className="text-sm font-semibold">Buttons on your review page</p>
            <p className="text-xs text-muted-foreground mt-0.5">Add your Google link and customers get a "Leave a Google review" button next to the review on your card.</p>
          </div>
          {linkFields}
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="review-booster-locked">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted"><Lock className="h-3.5 w-3.5 text-muted-foreground" /></span>
            <div>
              <p className="text-sm font-semibold">Ask automatically after every job</p>
              <p className="text-xs text-muted-foreground mt-0.5">When you mark a job or booking completed, the customer gets one email asking for a review, with your Google review link. It comes with Pro and above.</p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline"><Link to="/app/plans">See plans</Link></Button>
        </div>
      </div>
    );
  }

  const preview = fillReviewMessage(draft.message, { firstName: "Sam", business: data.business });

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4 space-y-4" data-testid="review-booster-settings">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Label htmlFor="review-on" className="text-sm font-semibold">Ask for a review after every job</Label>
            <p className="text-xs text-muted-foreground mt-0.5">When you mark a job or booking completed, the customer gets one email. Every customer gets the same ask.</p>
          </div>
          <Switch id="review-on" aria-label="Ask for a review after every job" checked={draft.enabled} disabled={save.isPending}
            onCheckedChange={(on) => commit({ enabled: on }, on ? "Review requests are on" : "Review requests are off")} />
        </div>

        {linkFields}

        <div className="space-y-1.5">
          <Label htmlFor="review-message" className="text-xs">Your message</Label>
          <Textarea id="review-message" rows={3} maxLength={REVIEW_LIMITS.messageChars} defaultValue={draft.message} key={`m-${draft.message}`}
            onBlur={(e) => { const v = e.target.value.trim() || DEFAULT_REVIEW_MESSAGE; if (v !== draft.message) commit({ message: v }, "Message saved"); }} />
          <p className="text-[10px] text-muted-foreground">{"{first_name}"} becomes the customer's first name and {"{business}"} becomes your business name.</p>
          <div className="rounded-lg border border-border bg-muted/40 p-3" data-testid="review-message-preview">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Example</p>
            <p className="text-sm mt-1 whitespace-pre-line">{preview}</p>
            <p className="text-[11px] text-muted-foreground mt-2">Then one button: "Leave a review". Your business name, your contact details and an unsubscribe link are added to every email.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Send by</Label>
            <Select value="email" disabled>
              <SelectTrigger aria-label="Send by"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="email">Email</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">When</Label>
            <Select value={String(draft.delayHours)} onValueChange={(v) => commit({ delayHours: Number(v) })}>
              <SelectTrigger aria-label="When to send"><SelectValue /></SelectTrigger>
              <SelectContent>{REVIEW_DELAYS.map((h) => <SelectItem key={h} value={String(h)}>{DELAY_LABEL[h]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">One reminder</Label>
            <Select value={String(draft.reminderDays)} onValueChange={(v) => commit({ reminderDays: Number(v) })}>
              <SelectTrigger aria-label="Reminder"><SelectValue /></SelectTrigger>
              <SelectContent>{REVIEW_REMINDERS.map((d) => <SelectItem key={d} value={String(d)}>{d === 0 ? "Off" : `After ${d} days`}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Text messages aren't set up on guzzl.pro yet, so requests go by email. A customer is asked at most once every {REVIEW_ASK_GAP_DAYS} days, only if they have an email on file, and never after they unsubscribe. The reminder is skipped once they open your review page.
        </p>
      </div>
      {manualLink}
    </div>
  );
}

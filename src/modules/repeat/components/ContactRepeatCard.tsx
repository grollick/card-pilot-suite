import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { shareLinkFor, useContactRepeat, useCustomerReferrals, useMarkReward, useStopReminders } from "@/hooks/useRepeatBusiness";
import { CONSENT_SOURCE_LABEL, consentSourceOf } from "@/lib/repeatBusiness";

/** On a contact's page: whether they agreed to reminders, their share link, and any referral with the reward noted. */
export default function ContactRepeatCard({ leadId }: { leadId: string }) {
  const { data: consent } = useContactRepeat(leadId);
  const { data: referrals } = useCustomerReferrals(leadId);
  const stop = useStopReminders(leadId);
  const mark = useMarkReward();
  const [busy, setBusy] = useState(false);

  const copyLink = async () => {
    setBusy(true);
    try {
      const res = await shareLinkFor(leadId);
      if (!res.active || !res.link) { toast.info("Customer referrals are off. Switch them on in Settings, under Repeat business."); return; }
      await navigator.clipboard.writeText(res.link);
      toast.success("Share link copied. Send it to this customer.");
    } catch { toast.error("Couldn't get the link. Please try again."); }
    finally { setBusy(false); }
  };
  const source = consentSourceOf(consent?.reminder_consent_source);

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="contact-repeat-card">
      <p className="text-sm font-semibold">Repeat business</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground" data-testid="contact-consent">
          {consent?.reminder_consent_at
            ? `Agreed to reminders on ${new Date(consent.reminder_consent_at).toLocaleDateString()}${source ? ` (${CONSENT_SOURCE_LABEL[source]})` : ""}.`
            : "Has not agreed to reminders, so none are sent. Only the customer can tick that box."}
        </p>
        {consent?.reminder_consent_at && <Button type="button" size="sm" variant="outline" disabled={stop.isPending} onClick={() => stop.mutate()}>Stop reminders</Button>}
      </div>
      <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={copyLink}><Copy className="h-3.5 w-3.5" /> Copy their share link</Button>
      {!!referrals?.length && (
        <ul className="space-y-2 border-t border-border pt-3">
          {referrals.map((r) => {
            const isReferrer = r.referrer_lead_id === leadId;
            const other = isReferrer ? r.friend?.name || "a new customer" : r.referrer?.name || "a customer";
            const otherId = isReferrer ? r.referred_lead_id : r.referrer_lead_id;
            const at = isReferrer ? r.referrer_rewarded_at : r.friend_rewarded_at;
            return (
              <li key={r.id} className="text-xs space-y-1.5" data-testid="contact-referral">
                <p>{isReferrer ? "Referred " : "Referred by "}<Link to={`/app/contacts/${otherId}`} className="font-medium underline underline-offset-4">{other}</Link>. Reward you offered: {r.reward_text}</p>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4" style={{ accentColor: "hsl(var(--primary))" }} checked={!!at} disabled={mark.isPending}
                    onChange={(e) => mark.mutate({ id: r.id, who: isReferrer ? "referrer" : "friend", given: e.target.checked })} />
                  Reward given
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

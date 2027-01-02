import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { tierAtLeast } from "@/lib/planTiers";
import { useCardResults, useCustomerReferrals, useMarkReward, useRepeatSettings, useSaveReferralSettings } from "@/hooks/useRepeatBusiness";
import type { CardResults } from "@/lib/cardResults";
import { REFERRAL_LIMITS, REPEAT_MIN_TIER, consentLabel, referralBanner, type CustomerReferralSettings } from "@/lib/repeatBusiness";

/**
 * Settings > Repeat business: service reminders (set per service under Bookings) and the pro's
 * customer referral offer. Both come with Pro and above; the server checks the plan again.
 * The pro gives the referral reward themselves: guzzl.pro never pays it.
 */
export default function RepeatBusinessSettings() {
  const { planKey } = usePlanLimits();
  const paid = tierAtLeast(planKey, REPEAT_MIN_TIER);
  const { data, isLoading } = useRepeatSettings();
  const { data: results } = useCardResults();
  const { data: referrals } = useCustomerReferrals();
  const save = useSaveReferralSettings();
  const mark = useMarkReward();
  const [draft, setDraft] = useState<CustomerReferralSettings>({ enabled: false, reward: "", expiresOn: "" });
  const [reward, setReward] = useState("");
  useEffect(() => { if (data) { setDraft(data.referral); setReward(data.referral.reward); } }, [data]);

  if (isLoading || !data) return null;

  if (!paid) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="repeat-locked">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted"><Lock className="h-3.5 w-3.5 text-muted-foreground" /></span>
          <div>
            <p className="text-sm font-semibold">Service reminders and customer referrals</p>
            <p className="text-xs text-muted-foreground mt-0.5">Remind customers when their next service is due, and give customers a share link so a friend and they both get a reward from you. Both come with Pro and above.</p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline"><Link to="/app/plans">See plans</Link></Button>
      </div>
    );
  }

  const commit = (patch: Partial<CustomerReferralSettings>, note?: string) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    save.mutate(next, { onSuccess: () => { if (note) toast.success(note); } });
  };
  const saveReward = () => {
    const value = reward.replace(/\s+/g, " ").trim().slice(0, REFERRAL_LIMITS.rewardChars);
    if (value === draft.reward) return;
    setReward(value);
    commit({ reward: value, enabled: value ? draft.enabled : false }, value ? "Reward saved" : "Reward removed. Referrals are off.");
  };
  const full = results && results.locked === false ? (results as CardResults) : null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="reminder-summary">
        <div>
          <p className="text-sm font-semibold">Service reminders</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Set "Remind customers" on a service and each customer gets one email when their next one is due, with a Book button. Only customers who ticked the reminders box themselves are ever sent one.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[
            { label: "Customers who said yes", value: data.consenting },
            { label: "Services with a reminder", value: data.servicesWithReminder },
            { label: "Reminders sent", value: full ? full.remindersSent.all : 0 },
            { label: "Bookings from a reminder", value: full ? full.bookingsFromReminders.all : 0 },
          ].map((s) => (
            <div key={s.label} className="rounded-lg bg-muted/50 p-2.5">
              <p className="text-lg font-bold">{s.value}</p>
              <p className="text-[11px] text-muted-foreground leading-tight">{s.label}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">
          The box on your booking form, photo quote, contact form and review page reads: "{consentLabel(data.business)}". It is never ticked for the customer, and contacts you add yourself are never sent reminders. Every email has an unsubscribe link.
        </p>
        <p className="text-xs">Set them in <Link to="/app/bookings" className="font-medium underline underline-offset-4">Bookings</Link>, on the Services tab, under each service.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4" data-testid="customer-referral-settings">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Label htmlFor="cref-on" className="text-sm font-semibold">Share and you both save</Label>
            <p className="text-xs text-muted-foreground mt-0.5">Each customer gets a personal link to your card. When a friend books or sends a request through it, both are noted in your contacts with the reward.</p>
          </div>
          <Switch id="cref-on" aria-label="Customer referrals" checked={draft.enabled} disabled={save.isPending || !draft.reward}
            onCheckedChange={(on) => commit({ enabled: on }, on ? "Customer referrals are on" : "Customer referrals are off")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cref-reward" className="text-xs">Reward for both (you write it, you give it)</Label>
          <Input id="cref-reward" maxLength={REFERRAL_LIMITS.rewardChars} value={reward} placeholder="$20 off your next job" onChange={(e) => setReward(e.target.value)} onBlur={saveReward} />
          {!draft.reward && <p className="text-[11px] text-muted-foreground">Add a reward to switch referrals on.</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cref-expiry" className="text-xs">Ends on (optional)</Label>
          <Input id="cref-expiry" type="date" className="w-44" value={draft.expiresOn} onChange={(e) => commit({ expiresOn: e.target.value }, e.target.value ? "End date saved" : "End date removed")} />
        </div>
        <p className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs" data-testid="cref-honour-note">
          You honour this reward yourself. guzzl.pro does not pay it, take it off an invoice or keep track of money for it. Tick "Reward given" below once you have.
        </p>
        {draft.reward && (
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Example</p>
            <p className="text-sm mt-1">{referralBanner({ firstName: "Sam", reward: draft.reward })}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Shown at the top of your card when a friend opens a customer's link. Get a customer's link from their contact page, or they get it on your review page after a job.</p>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="customer-referral-list">
        <p className="text-sm font-semibold">Friends sent by your customers</p>
        {!referrals?.length ? (
          <p className="text-xs text-muted-foreground">None yet. They show here when a new customer books or sends a request through a customer's link.</p>
        ) : (
          <ul className="divide-y divide-border">
            {referrals.map((r) => (
              <li key={r.id} className="py-3 space-y-2">
                <p className="text-sm">
                  <Link to={`/app/contacts/${r.referrer_lead_id}`} className="font-medium underline-offset-4 hover:underline">{r.referrer?.name || "A customer"}</Link>
                  {" sent "}
                  <Link to={`/app/contacts/${r.referred_lead_id}`} className="font-medium underline-offset-4 hover:underline">{r.friend?.name || "a new customer"}</Link>
                  <span className="text-muted-foreground"> · {new Date(r.created_at).toLocaleDateString()}</span>
                </p>
                <p className="text-xs text-muted-foreground">Reward you offered: {r.reward_text}</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {([["referrer", r.referrer?.name || "the customer", r.referrer_rewarded_at], ["friend", r.friend?.name || "the friend", r.friend_rewarded_at]] as const).map(([who, name, at]) => (
                    <label key={who} className="flex items-center gap-2 text-xs">
                      <input type="checkbox" className="h-4 w-4" style={{ accentColor: "hsl(var(--primary))" }} checked={!!at} disabled={mark.isPending}
                        onChange={(e) => mark.mutate({ id: r.id, who, given: e.target.checked })} />
                      Reward given to {name}
                    </label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

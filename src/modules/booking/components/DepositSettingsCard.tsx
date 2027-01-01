import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useDepositSettings, useSaveDepositSettings } from "@/hooks/useDeposits";
import { tierAtLeast } from "@/lib/planTiers";
import { DEPOSIT_LIMITS, DEPOSIT_MIN_TIER, DEPOSIT_NEEDS_LINK, depositFor, depositSettingsOf, formatDeposit, type DepositSettings } from "@/lib/deposits";

/** Where the pro saves their PayPal.Me or Stripe Payment Link. */
export const PAYMENT_LINK_SETTINGS = "/app/settings?tab=profile#get-paid-online";

/**
 * Bookings > Ask for a deposit. The customer pays the pro directly through the pro's own payment
 * link; guzzl.pro never holds the money. Free shows it locked; the server checks the plan again.
 */
export default function DepositSettingsCard() {
  const { planKey } = usePlanLimits();
  const { data, isLoading } = useDepositSettings();
  const save = useSaveDepositSettings();
  const [draft, setDraft] = useState<DepositSettings>(depositSettingsOf(null));
  const [value, setValue] = useState("");
  useEffect(() => { if (data) { setDraft(data.settings); setValue(data.settings.value ? String(data.settings.value) : ""); } }, [data]);

  if (!tierAtLeast(planKey, DEPOSIT_MIN_TIER)) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="deposit-locked">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted"><Lock className="h-3.5 w-3.5 text-muted-foreground" /></span>
          <div>
            <p className="text-sm font-semibold">Ask for a deposit</p>
            <p className="text-xs text-muted-foreground mt-0.5">Hold a booked time with a deposit paid straight to you through your own PayPal or Stripe link. It comes with Pro and above.</p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline"><Link to="/app/plans">See plans</Link></Button>
      </div>
    );
  }
  if (isLoading || !data) return null;

  const commit = (patch: Partial<DepositSettings>, note?: string) => {
    const next = depositSettingsOf({ ...draft, ...patch });
    setDraft(next);
    save.mutate(next, { onSuccess: () => { if (note) toast.success(note); } });
  };
  const example = depositFor({ ...draft, enabled: true }, { price: 200 });
  const needsLink = !data.hasLink;

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4" data-testid="deposit-settings">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="deposit-on" className="text-sm font-semibold">Ask for a deposit</Label>
          <p className="text-xs text-muted-foreground mt-0.5">Customers pay you directly through your own payment link. guzzl.pro never holds the money.</p>
        </div>
        <Switch id="deposit-on" aria-label="Ask for a deposit" checked={draft.enabled && !needsLink} disabled={needsLink || save.isPending}
          onCheckedChange={(on) => commit({ enabled: on }, on ? "Deposits are on" : "Deposits are off")} />
      </div>

      {needsLink ? (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 flex items-center justify-between gap-3 flex-wrap" data-testid="deposit-needs-link">
          <p className="text-sm font-medium">{DEPOSIT_NEEDS_LINK}</p>
          <Button asChild size="sm"><Link to={PAYMENT_LINK_SETTINGS}>Add payment link</Link></Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Deposit type</Label>
              <Select value={draft.mode} onValueChange={(mode) => commit({ mode: mode as DepositSettings["mode"] })}>
                <SelectTrigger aria-label="Deposit type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed amount ($)</SelectItem>
                  <SelectItem value="percent">Percent of the service price (%)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deposit-value" className="text-xs">{draft.mode === "percent" ? "Percent" : "Amount in dollars"}</Label>
              <Input id="deposit-value" type="number" min={0} max={draft.mode === "percent" ? 100 : DEPOSIT_LIMITS.maxAmount} step={draft.mode === "percent" ? 1 : 0.01} inputMode="decimal"
                value={value} placeholder={draft.mode === "percent" ? "25" : "50"}
                onChange={(e) => setValue(e.target.value)} onBlur={() => { if (Number(value || 0) !== draft.value) commit({ value: Number(value || 0) }); }} />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground" data-testid="deposit-example">
            {draft.value > 0
              ? <>Example: a $200 service asks for a {formatDeposit(example)} deposit. {draft.mode === "percent" ? "A service with no price asks for no deposit." : "A deposit is never more than the service price."}</>
              : "Set an amount to start asking for deposits."} You can set a different deposit on each service in the Services tab.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="deposit-text" className="text-xs">What customers read (optional)</Label>
            <Input id="deposit-text" maxLength={DEPOSIT_LIMITS.textChars} defaultValue={draft.text} key={`t-${draft.text}`} placeholder="A $50 deposit holds this time."
              onBlur={(e) => { if (e.target.value.trim() !== draft.text) commit({ text: e.target.value }); }} />
            <p className="text-[10px] text-muted-foreground">Leave empty to use the line shown. The amount is always stated.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deposit-policy" className="text-xs">Your cancellation and refund policy</Label>
            <Textarea id="deposit-policy" rows={3} maxLength={DEPOSIT_LIMITS.policyChars} defaultValue={draft.policy} key={`p-${draft.policy}`}
              placeholder="Example: Deposits are refunded in full if you cancel at least 48 hours before your booking."
              onBlur={(e) => { if (e.target.value.trim() !== draft.policy) commit({ policy: e.target.value }); }} />
            <p className="text-[10px] text-muted-foreground">Shown to customers before they pay. This is your policy: guzzl.pro does not handle refunds.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="deposit-hours" className="text-xs">Remind me if not received within (hours)</Label>
              <Input id="deposit-hours" type="number" min={DEPOSIT_LIMITS.minReminderHours} max={DEPOSIT_LIMITS.maxReminderHours} defaultValue={draft.reminderHours} key={`h-${draft.reminderHours}`}
                onBlur={(e) => { const n = Number(e.target.value); if (n && n !== draft.reminderHours) commit({ reminderHours: n }); }} />
            </div>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-2.5">
              <span className="text-xs">Cancel the booking automatically after that time<br /><span className="text-muted-foreground">Off: the time stays held until you decide.</span></span>
              <Switch aria-label="Cancel the booking automatically" checked={draft.autoCancel} onCheckedChange={(on) => commit({ autoCancel: on })} />
            </label>
          </div>
        </>
      )}
    </div>
  );
}

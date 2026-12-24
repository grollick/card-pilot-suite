import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SIGNUP_PATH } from "@/lib/authMode";
import { checkWaitlistInput } from "@/lib/waitlist";
import { cn } from "@/lib/utils";

interface CustomerWaitlistProps {
  trade?: string | null;
  area?: string | null;
  email?: string | null;
  /** Used where some real pros are already showing, so "no pros here yet" would be untrue. */
  heading?: string;
  /** Hide the invite link where the page has its own invite section. */
  hideInviteLink?: boolean;
  className?: string;
}

/** Shown when no real pro matches a customer's trade and area. Saves the sign-up; sends no email. */
export default function CustomerWaitlist({ trade, area, email, heading, hideInviteLink, className }: CustomerWaitlistProps) {
  const [form, setForm] = useState({ email: email ?? "", trade: trade ?? "", area: area ?? "" });
  const [website, setWebsite] = useState(""); // honeypot: people never see or fill this
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const checked = checkWaitlistInput(form);
    if (checked.ok === false) { setError(checked.error); return; }
    setError(null);
    if (website) { setDone(true); return; }
    setBusy(true);
    const { error: rpcError } = await supabase.rpc("join_customer_waitlist", {
      p_email: checked.value.email, p_trade: checked.value.trade, p_area: checked.value.area,
    });
    setBusy(false);
    if (rpcError) { setError("We couldn't save that. Please try again."); return; }
    setDone(true);
  };

  return (
    <section data-testid="customer-waitlist" className={cn("mx-auto w-full max-w-md rounded-xl border border-border bg-card p-5 text-left", className)}>
      <h3 className="text-base font-semibold text-foreground">
        {heading ?? "No guzzl.pro pros here yet. Leave your email and we'll let you know when one joins."}
      </h3>
      {done ? (
        <p role="status" className="mt-4 text-sm text-foreground">Thanks. You're on the list.</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <div className="space-y-1">
            <Label htmlFor="waitlist-email">Email</Label>
            <Input id="waitlist-email" type="email" autoComplete="email" className="h-11" maxLength={255}
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="waitlist-trade">Trade</Label>
            <Input id="waitlist-trade" className="h-11" maxLength={80} placeholder="Plumber, electrician, barber"
              value={form.trade} onChange={(e) => setForm({ ...form, trade: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="waitlist-area">City, ZIP or postal code</Label>
            <Input id="waitlist-area" className="h-11" maxLength={80} autoComplete="postal-code"
              value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
          </div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden"
            value={website} onChange={(e) => setWebsite(e.target.value)} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? "Saving…" : "Let me know"}</Button>
        </form>
      )}
      {!hideInviteLink && <p className="mt-3 text-center text-sm">
        <Link to={SIGNUP_PATH} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
          Know a good pro? Invite them to guzzl.pro
        </Link>
      </p>}
    </section>
  );
}

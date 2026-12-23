import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Mail, Link2, MessageSquare, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import ConfirmEmailBanner from "@/components/ConfirmEmailBanner";
import { useEmailConfirmation } from "@/hooks/useEmailConfirmation";

export interface SendContact { name?: string | null; email?: string | null; phone?: string | null }
export interface SendResult { url: string; emailQueued: boolean; customerEmail: string | null }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "estimate" or "invoice": used in the messages. */
  noun: "estimate" | "invoice";
  leadId?: string | null;
  /** The contact, when the caller already has it loaded. */
  contact?: SendContact | null;
  /** Shown when the contact has no email address. */
  noEmailText: string;
  /** A link can be shared without a contact (invoices). Estimates need one. */
  allowWithoutContact?: boolean;
  /** Asks the server to email the customer or to make the link. The server picks the recipient. */
  send: (channel: "email" | "link") => Promise<SendResult>;
}

/** One "Send to customer" dialog for estimates and invoices: email, copy link, text, or sent another way. */
export default function SendToCustomerDialog({
  open, onOpenChange, noun, leadId, contact, noEmailText, allowWithoutContact = false, send,
}: Props) {
  const [manualLink, setManualLink] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "email" | "link" | "sms" | "manual">(null);
  useEffect(() => { if (!open) setManualLink(null); }, [open]);
  const { unconfirmed } = useEmailConfirmation();

  const { data: fetched } = useQuery({
    queryKey: ["send-dialog-contact", leadId],
    enabled: open && !!leadId && !contact,
    queryFn: async () => {
      const { data } = await supabase.from("leads").select("name,email,phone").eq("id", leadId!).maybeSingle();
      return data;
    },
  });
  const { data: business } = useQuery({
    queryKey: ["send-dialog-business"],
    enabled: open,
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return "";
      const { data } = await supabase.from("profiles").select("company,name").eq("id", user.id).maybeSingle();
      return data?.company || data?.name || "";
    },
  });

  const lead = contact ?? fetched ?? null;
  const email = lead?.email?.trim() || "";
  const phone = lead?.phone?.trim() || "";
  const firstName = (lead?.name || "").trim().split(/\s+/)[0] || "there";
  const Noun = noun === "invoice" ? "Invoice" : "Estimate";
  const linkError = "Couldn't make the link. Please try again.";
  const emailError = "The email could not be sent. You can still copy the link.";

  const handleEmail = async () => {
    setBusy("email");
    try {
      const r = await send("email");
      if (r.emailQueued) { toast.success(`${Noun} on its way to ${r.customerEmail}.`); onOpenChange(false); }
      else toast.error(emailError);
    } catch {
      toast.error(emailError);
    } finally { setBusy(null); }
  };

  const handleCopy = async () => {
    setBusy("link");
    try {
      let url: string;
      try {
        url = (await send("link")).url;
      } catch {
        toast.error(linkError);
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied.");
      } catch {
        // The browser blocked the clipboard; show the link so it can be copied by hand.
        setManualLink(url);
      }
    } finally { setBusy(null); }
  };

  const handleText = async () => {
    setBusy("sms");
    try {
      const r = await send("link");
      const msg = `Hi ${firstName}, here is your ${noun} from ${business || "us"}: ${r.url}`;
      window.location.href = `sms:${phone}?&body=${encodeURIComponent(msg)}`;
    } catch {
      toast.error(linkError);
    } finally { setBusy(null); }
  };

  const handleManual = async () => {
    setBusy("manual");
    try {
      await send("link");
      toast.success("Marked as sent.");
      onOpenChange(false);
    } catch {
      toast.error(`Couldn't update the ${noun}. Please try again.`);
    } finally { setBusy(null); }
  };

  const blocked = !leadId && !allowWithoutContact;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Send to customer</DialogTitle>
          {leadId && <DialogDescription>{lead?.name || "Customer"}</DialogDescription>}
        </DialogHeader>
        {unconfirmed ? (
          <ConfirmEmailBanner className="mb-0" note={`You can send this ${noun} once your email is confirmed.`} />
        ) : blocked ? (
          <p className="text-sm text-muted-foreground">Pick a contact for this {noun} first.</p>
        ) : (
          <div className="space-y-2">
            {email ? (
              <Button className="w-full min-h-11 justify-start gap-2" onClick={handleEmail} disabled={!!busy}>
                {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                <span className="truncate">Email it to {email}</span>
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground rounded-md border border-border p-3">{noEmailText}</p>
            )}
            <Button variant="outline" className="w-full min-h-11 justify-start gap-2" onClick={handleCopy} disabled={!!busy}>
              {busy === "link" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
              Copy link
            </Button>
            {phone && (
              <Button variant="outline" className="w-full min-h-11 justify-start gap-2" onClick={handleText} disabled={!!busy}>
                {busy === "sms" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
                Text the link
              </Button>
            )}
            {manualLink && (
              <div className="space-y-1.5 pt-1">
                <p className="text-sm text-foreground">Copy this link and send it to your customer.</p>
                <input
                  readOnly
                  value={manualLink}
                  autoFocus
                  ref={(el) => el?.select()}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full min-h-11 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  aria-label={`${Noun} link`}
                />
              </div>
            )}
            <button
              className="w-full min-h-11 text-sm text-muted-foreground underline-offset-2 hover:underline"
              onClick={handleManual}
              disabled={!!busy}
            >
              I sent it another way
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

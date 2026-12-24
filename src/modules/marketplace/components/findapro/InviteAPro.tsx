import { useState } from "react";
import { Copy, MessageSquareText, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteMessage, smsLink } from "@/lib/findAPro";

/**
 * Lets a customer write an invite for a pro they know and send it themselves.
 * Nothing typed here leaves the page: guzzl.pro sends no message and keeps no details.
 */
export default function InviteAPro() {
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const message = inviteMessage(name, trade);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Message copied. Paste it wherever you talk to them.");
    } catch {
      toast.error("Couldn't copy. Press and hold the message to copy it.");
    }
  };
  const share = async () => {
    try { await navigator.share({ text: message }); } catch { /* closed without sharing */ }
  };

  return (
    <section className="py-16 md:py-20 bg-muted/30 border-y border-border/40">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 grid gap-8 md:grid-cols-2 md:items-center">
        <div>
          <h2 className="text-display text-3xl md:text-4xl mb-3">Know a great pro? Invite them.</h2>
          <p className="text-muted-foreground leading-relaxed">
            If your plumber, cleaner or handyman isn't here yet, send them this message. Their card is free, and next time you can book them online.
          </p>
          <p className="text-sm text-muted-foreground mt-3">
            You send it yourself. We don't contact them and we don't keep what you type here.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 min-w-0">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="invite-name">Their name (optional)</Label>
              <Input id="invite-name" className="h-11" maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="invite-trade">Their trade (optional)</Label>
              <Input id="invite-trade" className="h-11" maxLength={60} autoComplete="off" placeholder="Plumbing, cleaning" value={trade} onChange={(e) => setTrade(e.target.value)} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Your message</p>
            <p data-testid="invite-message" className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-foreground leading-relaxed break-words select-all">
              {message}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="h-11 flex-1 min-w-[110px] gap-1.5" onClick={copy}><Copy className="h-4 w-4" /> Copy</Button>
            <Button asChild variant="outline" className="h-11 flex-1 min-w-[110px] gap-1.5">
              <a href={smsLink(message)}><MessageSquareText className="h-4 w-4" /> Text</a>
            </Button>
            {canShare && (
              <Button type="button" variant="outline" className="h-11 flex-1 min-w-[110px] gap-1.5" onClick={share}><Share2 className="h-4 w-4" /> Share</Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

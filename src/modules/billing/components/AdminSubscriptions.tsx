import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { tierName } from "@/lib/planTiers";
import { useAdminPlanSubscriptions, useAdminSubscriptionAction } from "../hooks";

type Act = { action: "admin_confirm" | "admin_reject" | "admin_end"; id: string; label: string };
const TITLES = { admin_confirm: "Confirm this plan?", admin_reject: "Reject this subscription?", admin_end: "End this plan?" };
const DESCS = {
  admin_confirm: "This switches the plan on for this account and emails them.",
  admin_reject: "Their plan stays as it is.",
  admin_end: "This puts the account back on Free. Cancel it in PayPal too.",
};

export function usePendingSubscriptionCount() {
  const { data } = useAdminPlanSubscriptions();
  return (data ?? []).filter(r => r.status === "pending").length;
}

export default function AdminSubscriptions() {
  const { data: rows = [], isLoading } = useAdminPlanSubscriptions();
  const act = useAdminSubscriptionAction();
  const [pending, setPending] = useState<Act | null>(null);
  const [note, setNote] = useState("");

  const run = async () => {
    if (!pending) return;
    try {
      await act.mutateAsync({ action: pending.action, id: pending.id, note: note.trim() || undefined });
      toast.success("Done.");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setPending(null); setNote("");
  };

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
        Check each new one against the Subscriptions list in PayPal before you confirm it.
      </p>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No subscriptions yet.</p>
      ) : (
        <div className="space-y-3">
          {rows.map(r => (
            <div key={r.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">{r.accountName || "No name"}</p>
                  <p className="text-sm text-muted-foreground break-all">{r.accountEmail || "No email"}</p>
                </div>
                <Badge variant={r.status === "pending" ? "default" : "secondary"} className="capitalize">{r.status}</Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                <span><span className="text-muted-foreground">Plan: </span>{tierName(r.plan_key)}{r.product === "founders" ? " (founders)" : ""}</span>
                <span><span className="text-muted-foreground">Price: </span>${Number(r.price_usd ?? 0)}/mo</span>
                <span><span className="text-muted-foreground">Verified: </span>{r.verified ? "Yes" : "No"}</span>
                <span><span className="text-muted-foreground">Date: </span>{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <code className="text-sm font-mono break-all">{r.paypal_subscription_id}</code>
                <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label="Copy PayPal subscription number"
                  onClick={() => { navigator.clipboard.writeText(r.paypal_subscription_id); toast.success("Copied"); }}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              {r.admin_note && <p className="text-sm text-muted-foreground">Note: {r.admin_note}</p>}
              <div className="flex flex-wrap gap-2">
                {r.status === "pending" && (<>
                  <Button className="min-h-11" onClick={() => setPending({ action: "admin_confirm", id: r.id, label: "Confirm" })}>Confirm</Button>
                  <Button variant="outline" className="min-h-11" onClick={() => setPending({ action: "admin_reject", id: r.id, label: "Reject" })}>Reject</Button>
                </>)}
                {r.status === "active" && (
                  <Button variant="outline" className="min-h-11" onClick={() => setPending({ action: "admin_end", id: r.id, label: "End plan" })}>End plan</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!pending} onOpenChange={(o) => { if (!o) { setPending(null); setNote(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending ? TITLES[pending.action] : ""}</AlertDialogTitle>
            <AlertDialogDescription>{pending ? DESCS[pending.action] : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          {pending && pending.action !== "admin_confirm" && (
            <Textarea placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} maxLength={500} />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Go back</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" disabled={act.isPending} onClick={(e) => { e.preventDefault(); run(); }}>
              {pending?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

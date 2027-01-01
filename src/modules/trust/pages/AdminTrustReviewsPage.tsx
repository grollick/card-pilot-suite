import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trustApi } from "@/hooks/useTrust";
import { TRUST_KIND_LABEL, cleanRegistryUrl } from "@/lib/trust";
import { TrustDocumentViewer } from "../components/TrustSettings";

const ACTION: Record<string, string> = { submitted: "Sent for review", approved: "Approved", sent_back: "Sent back", removed: "Removed by the pro" };
const proName = (p: any) => p ? [p.name, p.company].filter(Boolean).join(" · ") || p.handle || "Unnamed pro" : "Account removed";
const when = (iso: string) => new Date(iso).toLocaleString();

function RegistryLink({ value }: { value: unknown }) {
  const url = cleanRegistryUrl(value);
  return url ? <a className="block break-all text-xs text-primary underline" href={url} target="_blank" rel="noreferrer">Registry checked: {url}</a> : null;
}

function QueueItem({ row }: { row: any }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [document, setDocument] = useState<{ url: string; path: string; title: string } | null>(null);
  const [registryUrl, setRegistryUrl] = useState("");
  const registry = cleanRegistryUrl(registryUrl);
  const [sendingBack, setSendingBack] = useState(false);
  const done = () => { qc.invalidateQueries({ queryKey: ["trust-admin"] }); };
  const decide = useMutation({
    mutationFn: (approve: boolean) => trustApi({ action: "admin_decide", itemId: row.id, approve, reason: approve ? undefined : reason.trim(), registryUrl: approve ? registry || undefined : undefined }),
    onSuccess: (_d, approve) => { toast.success(approve ? "Approved. The pro has been told." : "Sent back. The pro has been told."); done(); },
    onError: (e: any) => { toast.error(e.message); done(); },
  });
  const open = useMutation({
    mutationFn: () => trustApi({ action: "admin_document", itemId: row.id }),
    onSuccess: (d) => { setDocument({ url: d.url, path: row.approved_document_path || row.document_path || new URL(d.url).pathname, title: `${TRUST_KIND_LABEL[row.kind as "licence" | "insurance"]} document` }); },
    onError: (e: any) => toast.error(e.message),
  });
  const licence = row.kind === "licence";
  return (
    <article className="min-w-0 rounded-xl border border-border bg-card p-4 space-y-3" data-trust-queue-item={row.id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{TRUST_KIND_LABEL[row.kind as "licence" | "insurance"]}: {proName(row.pro)}</h3>
          <p className="text-xs text-muted-foreground">{row.pro?.handle ? `guzzl.pro/${row.pro.handle}` : ""}{row.pro?.city ? ` · ${row.pro.city}` : ""} · sent {when(row.submitted_at)}</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => open.mutate()} disabled={open.isPending}><FileText className="h-4 w-4" aria-hidden />View document</Button>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {licence && <div><dt className="text-xs text-muted-foreground">Licence number</dt><dd className="break-words">{row.reference_number}</dd></div>}
        <div><dt className="text-xs text-muted-foreground">{licence ? "Issued by" : "Provider"}</dt><dd className="break-words">{row.issuer}</dd></div>
        {licence ? <div><dt className="text-xs text-muted-foreground">Province or state</dt><dd className="break-words">{row.region}</dd></div>
          : <div><dt className="text-xs text-muted-foreground">Policy type</dt><dd className="break-words">{row.policy_type}</dd></div>}
        <div><dt className="text-xs text-muted-foreground">Expires</dt><dd>{row.expires_on || "No expiry date"}</dd></div>
      </dl>
      <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
        <Label htmlFor={`registry-${row.id}`}>Registry lookup URL <span className="font-normal text-muted-foreground">(required to approve)</span></Label>
        <Input id={`registry-${row.id}`} type="url" inputMode="url" maxLength={2000} value={registryUrl} onChange={(e) => setRegistryUrl(e.target.value)} placeholder="https://registry.example/lookup/..." />
        <p className="text-xs text-muted-foreground">Paste the public page you used to check this document. It is saved in History.</p>
        {registryUrl && !registry ? <p role="alert" className="text-xs text-destructive">Use a full http:// or https:// address.</p> : null}
      </div>
      {sendingBack ? (
        <div className="space-y-2">
          <Label htmlFor={`reason-${row.id}`}>What needs to change? The pro sees this.</Label>
          <Textarea id={`reason-${row.id}`} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The photo is cut off. Please send the whole certificate." />
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" disabled={!reason.trim() || decide.isPending} onClick={() => decide.mutate(false)}>Send back</Button>
            <Button variant="ghost" onClick={() => setSendingBack(false)} disabled={decide.isPending}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={decide.isPending || !registry} onClick={() => decide.mutate(true)}>Approve</Button>
          <Button variant="outline" disabled={decide.isPending} onClick={() => setSendingBack(true)}>Send back with a reason</Button>
        </div>
      )}
      <TrustDocumentViewer document={document} onClose={() => setDocument(null)} />
    </article>
  );
}

/** Admin > Trust reviews. The server checks the admin or founder role on every call; this page only shows what it answers. */
export default function AdminTrustReviewsPage() {
  const queue = useQuery({ queryKey: ["trust-admin", "queue"], queryFn: () => trustApi({ action: "admin_queue" }), retry: false, refetchInterval: 60000 });
  const history = useQuery({ queryKey: ["trust-admin", "history"], queryFn: () => trustApi({ action: "admin_history" }), retry: false });
  return (
    <div className="max-w-4xl min-w-0 space-y-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-6 w-6 text-primary" aria-hidden />
        <div><h1 className="text-2xl font-bold">Trust reviews</h1><p className="text-sm text-muted-foreground">Check each licence and insurance document before it shows on a card.</p></div>
      </div>
      <Link className="text-sm text-primary underline" to="/app/admin">Back to admin</Link>

      <section className="space-y-3" aria-labelledby="trust-queue">
        <h2 id="trust-queue" className="font-semibold">Waiting for review{queue.data?.rows ? ` (${queue.data.rows.length})` : ""}</h2>
        {queue.isError ? <p role="alert">Only an active admin or founder can review trust documents.</p>
          : queue.isLoading ? <p role="status">Loading…</p>
          : !queue.data?.rows?.length ? <p className="text-sm text-muted-foreground">Nothing is waiting.</p>
          : queue.data.rows.map((row: any) => <QueueItem key={row.id} row={row} />)}
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-3" aria-labelledby="trust-history">
        <h2 id="trust-history" className="font-semibold">History</h2>
        {history.isError ? <p role="alert">History didn't load.</p>
          : history.isLoading ? <p role="status">Loading…</p>
          : !history.data?.rows?.length ? <p className="text-sm text-muted-foreground">No decisions yet.</p>
          : (
            <ul className="divide-y divide-border text-sm">
              {history.data.rows.map((r: any) => (
                <li key={r.id} className="py-2" data-trust-log={r.action}>
                  <span className="font-medium">{ACTION[r.action] ?? r.action}</span>: {TRUST_KIND_LABEL[r.kind as "licence" | "insurance"] ?? r.kind} for {proName(r.pro)}
                  {r.reason ? <span className="block text-muted-foreground break-words">Reason: {r.reason}</span> : null}
                  <RegistryLink value={r.registry_url} />
                  <span className="block text-xs text-muted-foreground">{when(r.created_at)} · by {r.action === "submitted" || r.action === "removed" ? "the pro" : r.actor || "an admin"}</span>
                </li>
              ))}
            </ul>
          )}
      </section>
    </div>
  );
}

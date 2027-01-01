import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Loader2, Lock, ShieldCheck, Umbrella } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { ownDocumentUrl, useMyTrustItems, useTrustMutation } from "@/hooks/useTrust";
import {
  TRUST_KIND_LABEL, TRUST_STATUS_LABEL, TRUST_UPGRADE_TEXT, cleanTrustFields, monthYear, planHasTrust, trustStatus, trustToday,
  type TrustItem, type TrustKind, type TrustStatus,
} from "@/lib/trust";
import { TRUST_ACCEPT, TRUST_TYPES_TEXT, trustFileProblem, uploadTrustDocument } from "@/lib/trustUpload";

const TONE: Record<TrustStatus, string> = {
  none: "bg-muted text-muted-foreground",
  waiting: "bg-secondary text-secondary-foreground",
  checked: "bg-primary text-primary-foreground",
  needs_changes: "bg-destructive text-destructive-foreground",
  expired: "bg-destructive text-destructive-foreground",
};
export function TrustStatusBadge({ status }: { status: TrustStatus }) {
  return <span data-trust-status={status} className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[status]}`}>{TRUST_STATUS_LABEL[status]}</span>;
}

const BLANK = { reference_number: "", issuer: "", region: "", policy_type: "", expires_on: "" };

export function TrustDocumentViewer({ document, onClose, publicCopy = false }: { document: { url: string; path: string; title: string } | null; onClose: () => void; publicCopy?: boolean }) {
  return <Dialog modal={false} open={!!document} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="w-[calc(100%_-_2rem)] max-w-4xl max-h-[90dvh] overflow-auto">
      <DialogTitle>{document?.title || "Trust document"}</DialogTitle>
      <DialogDescription>{publicCopy ? "Approved copy shared by this pro. The guzzl.pro stamp records our review, not a guarantee from the issuer." : "Private document. Only you and guzzl.pro's reviewers can open it."}</DialogDescription>
      {document && <>
        {/\.pdf$/i.test(document.path) ? <iframe title="Trust document PDF" src={document.url} className="h-[60dvh] w-full rounded-lg border border-border" />
          : <img src={document.url} alt={document.title} className="max-h-[65dvh] w-full object-contain rounded-lg" onError={(e) => { e.currentTarget.alt = "Preview unavailable. Use Open document in a new tab below."; }} />}
        <a href={document.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">Open document in a new tab</a>
      </>}
    </DialogContent>
  </Dialog>;
}

function TrustItemCard({ kind, item, userId }: { kind: TrustKind; item?: TrustItem; userId: string }) {
  const status = trustStatus(item);
  const save = useTrustMutation();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(BLANK);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [document, setDocument] = useState<{ url: string; path: string; title: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const licence = kind === "licence";
  const word = licence ? "licence" : "insurance";
  const open = editing || status === "none" || status === "needs_changes" || status === "expired";

  useEffect(() => {
    setValues(item ? {
      reference_number: item.reference_number ?? "", issuer: item.issuer ?? "", region: item.region ?? "",
      policy_type: item.policy_type ?? "", expires_on: status === "expired" ? "" : item.expires_on ?? "",
    } : BLANK);
    setFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, item?.submitted_at]);

  const set = (key: keyof typeof BLANK) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    const problem = f ? trustFileProblem(f) : null;
    if (problem) { toast.error(problem); e.target.value = ""; setFile(null); return; }
    setFile(f);
  };
  const submit = async () => {
    const clean = cleanTrustFields(kind, values, trustToday());
    if (clean.ok === false) { toast.error(clean.error); return; }
    // A new document is needed the first time, and whenever the old one has expired.
    if (!file && (!item || status === "expired")) { toast.error(`Add a photo or PDF of your ${licence ? "licence" : "certificate"}.`); return; }
    setBusy(true);
    try {
      const documentPath = file ? await uploadTrustDocument(file, userId, kind) : undefined;
      await save.mutateAsync({ action: "save", kind, fields: values, documentPath });
      setEditing(false); setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      toast.success(`Sent for review. We'll let you know when your ${word} is checked.`);
    } catch (e: any) {
      toast.error(e?.message || "That didn't save. Please try again.");
    } finally { setBusy(false); }
  };
  const view = async () => {
    setViewing(true);
    try {
      const path = item!.approved_document_path || item!.document_path;
      setDocument({ url: await ownDocumentUrl(path), path, title: `${TRUST_KIND_LABEL[kind]} document` });
    }
    catch (e: any) { toast.error(e?.message || "The document could not be opened."); }
    finally { setViewing(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Remove your ${word} and its document? It comes off your card.`)) return;
    try { await save.mutateAsync({ action: "remove", kind }); toast.success("Removed."); }
    catch (e: any) { toast.error(e?.message || "That didn't work. Please try again."); }
  };
  const Icon = licence ? ShieldCheck : Umbrella;
  const id = (name: string) => `trust-${kind}-${name}`;

  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-5 space-y-4" data-trust-card={kind} aria-labelledby={id("title")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={id("title")} className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" aria-hidden />{TRUST_KIND_LABEL[kind]}</h3>
        <TrustStatusBadge status={status} />
      </div>

      {status === "needs_changes" && item?.review_reason && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <strong>What to change:</strong> {item.review_reason}
        </p>
      )}
      {status === "expired" && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">This expired and no longer shows on your card. Add the new date and document.</p>}
      {status === "waiting" && <p className="text-sm text-muted-foreground">We're checking this. It shows on your card once it's checked.</p>}

      {item && !open && (
        <div className="space-y-3 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {licence && <div><dt className="text-xs text-muted-foreground">Licence number</dt><dd className="break-words">{item.reference_number}</dd></div>}
            <div><dt className="text-xs text-muted-foreground">{licence ? "Issued by" : "Provider"}</dt><dd className="break-words">{item.issuer}</dd></div>
            {licence && item.region && <div><dt className="text-xs text-muted-foreground">Province or state</dt><dd className="break-words">{item.region}</dd></div>}
            {!licence && item.policy_type && <div><dt className="text-xs text-muted-foreground">Policy type</dt><dd className="break-words">{item.policy_type}</dd></div>}
            <div><dt className="text-xs text-muted-foreground">Expires</dt><dd>{item.expires_on ? monthYear(item.expires_on) + ` (${item.expires_on})` : "No expiry date"}</dd></div>
          </dl>
          {status === "checked" && <label className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
            <span>
              <span className="block font-medium">Let visitors view my approved {word} document</span>
              <span className="block text-xs text-muted-foreground">Shares the whole stamped copy on your public card, including any names, addresses and licence or policy numbers in it. Your original stays private. Turning this off stops new views; an already opened link can work for up to one minute.</span>
              {!item.approved_document_path && <span className="block text-xs text-muted-foreground">A stamped approved copy is needed before you can share.</span>}
            </span>
            <Switch aria-label={`Let visitors view my approved ${word} document`} checked={item.share_document === true}
              disabled={save.isPending || !item.approved_document_path}
              onCheckedChange={(share) => save.mutate({ action: "share_document", kind, share }, { onError: (e: any) => toast.error(e?.message || "That didn't save.") })} />
          </label>}
          {licence && (
            <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <span>
                <span className="block font-medium">Show the last 3 characters on my card</span>
                <span className="block text-xs text-muted-foreground">The tile hides your full number. A document you choose to share may contain it.</span>
              </span>
              <Switch aria-label="Show the last 3 characters of my licence number on my card" checked={item.show_last3} disabled={save.isPending}
                onCheckedChange={(v) => save.mutate({ action: "display", showLast3: v }, { onError: (e: any) => toast.error(e?.message || "That didn't save.") })} />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={view} disabled={viewing}><FileText className="h-4 w-4" aria-hidden />{viewing ? "Opening…" : "View my document"}</Button>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Update</Button>
            <Button variant="ghost" size="sm" onClick={remove} disabled={save.isPending}>Remove</Button>
          </div>
        </div>
      )}

      {open && (
        <div className="space-y-3">
          {item && status === "checked" && <p className="text-sm text-muted-foreground">Changing anything sends it back for review, and it comes off your card until it's checked again.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {licence && <div><Label htmlFor={id("number")}>Licence number</Label><Input id={id("number")} maxLength={40} value={values.reference_number} onChange={set("reference_number")} autoComplete="off" /></div>}
            <div><Label htmlFor={id("issuer")}>{licence ? "Issued by" : "Insurance provider"}</Label><Input id={id("issuer")} maxLength={80} value={values.issuer} onChange={set("issuer")} placeholder={licence ? "e.g. Skilled Trades Ontario" : "e.g. your insurer's name"} /></div>
            {licence
              ? <div><Label htmlFor={id("region")}>Province or state</Label><Input id={id("region")} maxLength={60} value={values.region} onChange={set("region")} placeholder="e.g. Ontario" /></div>
              : <div><Label htmlFor={id("policy")}>Policy type</Label><Input id={id("policy")} maxLength={60} value={values.policy_type} onChange={set("policy_type")} placeholder="e.g. Liability" /></div>}
            <div><Label htmlFor={id("expires")}>Expiry date{licence ? " (optional)" : ""}</Label><Input id={id("expires")} type="date" min={trustToday()} value={values.expires_on} onChange={set("expires_on")} /></div>
          </div>
          <div>
            <Label htmlFor={id("file")}>{licence ? "Photo or PDF of the licence" : "Photo or PDF of the certificate"}</Label>
            <Input id={id("file")} ref={fileRef} type="file" accept={TRUST_ACCEPT} onChange={pick} className="h-auto py-2" />
            <p className="mt-1 text-xs text-muted-foreground">
              {item && status !== "expired" ? "Leave empty to keep the document you already sent. " : ""}Use {TRUST_TYPES_TEXT}. Kept private: only you and guzzl.pro's reviewers can open it.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={submit} disabled={busy} className="gap-2">{busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{busy ? "Sending…" : "Send for review"}</Button>
            {item && <Button variant="outline" onClick={view} disabled={viewing}>{viewing ? "Opening…" : "View my document"}</Button>}
            {item && editing && <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Cancel</Button>}
            {item && !editing && <Button variant="ghost" onClick={remove} disabled={busy || save.isPending}>Remove</Button>}
          </div>
        </div>
      )}
      <TrustDocumentViewer document={document} onClose={() => setDocument(null)} />
    </section>
  );
}

/** Settings > Trust. Paid plans add a licence and insurance for review; Free sees it locked. */
export default function TrustSettings() {
  const { user } = useAuth();
  const { planKey } = usePlanLimits();
  const paid = planHasTrust(planKey);
  const { data: items, isLoading, isError } = useMyTrustItems(paid);
  const of = (kind: TrustKind) => items?.find((i) => i.kind === kind);

  return (
    <div className="min-w-0 space-y-4" data-trust-settings>
      <div>
        <h2 className="text-lg font-semibold">Trust</h2>
        <p className="text-sm text-muted-foreground">Add your licence and insurance. Once we've checked them, your card shows "Licence checked" and "Insured" to customers.</p>
      </div>
      {!paid ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center space-y-3" data-trust-locked>
          <Lock className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
          <p className="font-semibold">The Trust panel is locked on Free</p>
          <p className="text-sm text-muted-foreground">{TRUST_UPGRADE_TEXT}</p>
          <Button asChild><Link to="/app/plans">See plans</Link></Button>
        </div>
      ) : isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading…</p>
      ) : isError || !user ? (
        <p role="alert" className="text-sm">Your trust details didn't load. Refresh the page to try again.</p>
      ) : (
        <>
          <TrustItemCard kind="licence" item={of("licence")} userId={user.id} />
          <TrustItemCard kind="insurance" item={of("insurance")} userId={user.id} />
          <p className="text-xs text-muted-foreground">
            The panel shows on cards using a Premium design. Your customer rating appears there with 3 or more customer reviews, and jobs booked with 5 or more confirmed bookings made through your card. A booking counts once the customer taps "Yes, this was me" in their booking email.
            We remind you 30 and 7 days before anything expires.
          </p>
        </>
      )}
    </div>
  );
}

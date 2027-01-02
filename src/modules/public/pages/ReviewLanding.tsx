import ReminderConsent from "@/components/ReminderConsent";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { REVIEW_LIMITS, type ReviewOption } from "@/lib/reviewBooster";

interface PageData { found: boolean; business?: string; example?: boolean; heading?: string; options?: ReviewOption[]; privateLabel?: string }

/**
 * guzzl.pro/review/{handle}: the page a review request links to. No login.
 * Every visitor sees the same thing: equal buttons for a public review, and a private message
 * offered underneath. There is no star rating first and nothing is hidden from anyone.
 */
export default function ReviewLanding() {
  const { handle = "" } = useParams<{ handle: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("t") || null;
  const loadedAt = useRef(Date.now());
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ name: "", contact: "", message: "", website: "" });
  // The reminders box starts empty: the customer ticks it themselves or no reminder is ever sent.
  const [remindMe, setRemindMe] = useState(false);
  const [remindSaved, setRemindSaved] = useState(false);
  // The customer's own share link, when the pro runs "Share and you both save" and they came from their email.
  const { data: share } = useQuery({
    queryKey: ["review-share", handle, token],
    enabled: !!handle && !!token,
    retry: false,
    queryFn: async () => {
      const { data } = await supabase.functions.invoke("card-growth", { body: { action: "share_link", handle, token } });
      return (data ?? null) as { active?: boolean; link?: string; reward?: string } | null;
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["review-page", handle, token],
    enabled: !!handle,
    retry: 1,
    queryFn: async (): Promise<PageData> => {
      const { data, error } = await supabase.functions.invoke("review-booster", { body: { action: "page", handle, token } });
      if (error) throw error;
      return data as PageData;
    },
  });
  useEffect(() => { loadedAt.current = Date.now(); }, [handle]);

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" /></div>;
  }
  if (!data?.found) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
        <Helmet><title>Review page not found | guzzl.pro</title><meta name="robots" content="noindex" /></Helmet>
        <h1 className="text-xl font-semibold">We couldn't find that page</h1>
        <p className="text-sm text-muted-foreground">The link may be old or mistyped.</p>
        <Button asChild variant="outline"><Link to="/discover">Find a pro</Link></Button>
      </div>
    );
  }

  const record = (kind: ReviewOption["kind"]) => {
    if (token) void supabase.functions.invoke("review-booster", { body: { action: "click", handle, token, kind } }).catch(() => null);
  };
  const send = async () => {
    if (data.example) { toast.info("This is an example page. Nothing is sent."); return; }
    if (!form.message.trim()) { toast.error("Please write your message."); return; }
    if (!token && !form.name.trim()) { toast.error("Please add your name."); return; }
    if (!token && !form.contact.trim()) { toast.error("Add a phone number or an email so they can reply."); return; }
    setSending(true);
    const contact = form.contact.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const { data: result, error } = await supabase.functions.invoke("review-booster", {
      body: {
        action: "message", handle, token, message: form.message.trim(),
        name: form.name.trim() || null, email: isEmail ? contact : null, phone: !isEmail && contact ? contact : null,
        remindMe, website: form.website, elapsedMs: Date.now() - loadedAt.current,
      },
    });
    setSending(false);
    if (error || !(result as { ok?: boolean })?.ok) { toast.error("We couldn't send that. Please try again."); return; }
    setSent(true);
  };

  const options = data.options ?? [];
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/40 flex flex-col">
      <Helmet><title>{data.heading} | guzzl.pro</title><meta name="robots" content="noindex" /></Helmet>
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-10 sm:py-16">
        {data.example && (
          <p className="mb-4 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-medium text-center" data-testid="review-example">Example page. This business isn't real.</p>
        )}
        <h1 className="text-2xl font-bold text-center text-balance">{data.heading}</h1>
        <p className="text-sm text-muted-foreground text-center mt-2">A short review helps other people find a good local pro.</p>

        <div className={`mt-8 grid gap-3 ${options.length > 1 ? "grid-cols-2" : "grid-cols-1"}`} data-testid="review-options">
          {options.map((o, i) => {
            const cls = `flex min-h-[72px] items-center justify-center rounded-xl bg-primary px-3 py-3 text-center text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${options.length === 3 && i === 2 ? "col-span-2" : ""}`;
            return o.kind === "card"
              ? <Link key={o.kind} to={o.href} className={cls} data-review-option={o.kind} onClick={() => record(o.kind)}>{o.label}</Link>
              : <a key={o.kind} href={o.href} target="_blank" rel="noopener noreferrer" className={cls} data-review-option={o.kind} onClick={() => record(o.kind)}>{o.label}</a>;
          })}
        </div>

        <div className="mt-8 text-center">
          {!open && !sent && (
            <button type="button" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground" data-testid="review-private-toggle" onClick={() => setOpen(true)}>
              {data.privateLabel}
            </button>
          )}
          {sent && <p className="text-sm font-medium" role="status" data-testid="review-private-sent">Your message was sent privately. Only {data.business} can read it.</p>}
        </div>

        {open && !sent && (
          <div className="mt-4 rounded-xl border border-border bg-card p-4 space-y-3 text-left" data-testid="review-private-form">
            <p className="text-sm font-semibold">{data.privateLabel}</p>
            <p className="text-xs text-muted-foreground">This goes only to {data.business}. It is not posted anywhere.</p>
            {!token && (
              <>
                <div className="space-y-1"><Label htmlFor="rv-name" className="text-xs">Your name</Label>
                  <Input id="rv-name" maxLength={REVIEW_LIMITS.nameChars} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></div>
                <div className="space-y-1"><Label htmlFor="rv-contact" className="text-xs">Phone or email</Label>
                  <Input id="rv-contact" maxLength={255} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></div>
              </>
            )}
            <div className="space-y-1"><Label htmlFor="rv-message" className="text-xs">Your message</Label>
              <Textarea id="rv-message" rows={4} maxLength={REVIEW_LIMITS.privateMessageChars} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
            {!token && <ReminderConsent id="reminder-consent-review" business={data.business} checked={remindMe} onChange={setRemindMe} className="text-muted-foreground" />}
            {/* Left empty by people; filled in by robots. */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
            <Button type="button" onClick={send} disabled={sending} className="w-full">{sending ? "Sending..." : "Send privately"}</Button>
          </div>
        )}
        {token && !data.example && (
          <div className="mt-8 rounded-xl border border-border bg-card p-4 space-y-3 text-left" data-testid="review-extras">
            {remindSaved
              ? <p className="text-sm" role="status" data-testid="review-remind-saved">Done. {data.business} can send you reminders. Every one has an unsubscribe link.</p>
              : <ReminderConsent id="reminder-consent-review-link" business={data.business} checked={remindMe} onChange={(on) => {
                  setRemindMe(on);
                  if (!on) return;
                  void supabase.functions.invoke("review-booster", { body: { action: "consent", handle, token } })
                    .then(({ data: r }) => { if ((r as { ok?: boolean })?.ok) setRemindSaved(true); else { setRemindMe(false); toast.error("We couldn't save that. Please try again."); } });
                }} className="text-muted-foreground" />}
            {share?.active && share.link && (
              <div className="border-t border-border pt-3 space-y-2" data-testid="review-share">
                <p className="text-sm font-semibold">Share and you both save</p>
                <p className="text-xs text-muted-foreground">Send a friend your link. When they book or send a request through it, you both get: {share.reward}. The reward comes from {data.business}.</p>
                <div className="flex items-center gap-2">
                  <Input readOnly value={share.link} aria-label="Your share link" onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" size="sm" variant="outline" className="shrink-0" onClick={async () => {
                    try { await navigator.clipboard.writeText(share.link!); toast.success("Link copied"); } catch { toast.error("Couldn't copy. Press and hold the link to copy it."); }
                  }}>Copy</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <footer className="py-6 text-center text-xs text-muted-foreground">
        <a href="https://guzzl.pro" className="hover:text-foreground">Powered by guzzl.pro</a>
      </footer>
    </div>
  );
}

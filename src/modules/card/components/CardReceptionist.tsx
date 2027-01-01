import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Loader2, MessageSquareText, Phone, MessageSquare, Send, Sparkles, UserRound, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fillOn } from "@/lib/cardInk";
import { captureLead, getVisitorMeta } from "@/lib/captureLead";
import {
  RECEPTIONIST_LIMITS, defaultGreeting, firstNameOf, quickQuestions, receptionistSettingsOf,
  type ReceptionistAction, type ReceptionistMode,
} from "@/lib/receptionist";

/**
 * The AI receptionist on a card: a floating button that opens a chat sheet. Everything the
 * assistant knows is loaded on the server from the card id; this component only sends the
 * customer's words. It is labelled as AI wherever the customer sees it.
 */

interface Turn { role: "user" | "assistant"; content: string; actions?: ReceptionistAction[]; serviceId?: string | null }
interface Status { mode: ReceptionistMode; greeting: string | null; suggestions: string[]; actions: ReceptionistAction[] }

const ACTION_META: Record<ReceptionistAction, { label: string; icon: typeof Phone }> = {
  book: { label: "Book a time", icon: CalendarClock },
  details: { label: "Leave my details", icon: UserRound },
  call: { label: "Call", icon: Phone },
  text: { label: "Text", icon: MessageSquare },
};

async function call(body: Record<string, unknown>): Promise<{ data: any; status: number }> {
  const { data, error } = await supabase.functions.invoke("card-receptionist", { body });
  if (!error) return { data, status: 200 };
  const res = (error as any).context instanceof Response ? ((error as any).context as Response) : null;
  const detail = res ? await res.clone().json().catch(() => null) : null;
  return { data: detail ?? { error: "Something went wrong. Please try again." }, status: res?.status ?? 500 };
}

const INK = "#0B1220";
const MUTED = "#475569";
const LINE = "#E2E8F0";
const field: CSSProperties = {
  width: "100%", boxSizing: "border-box", border: `1px solid ${LINE}`, borderRadius: 10, padding: "10px 12px",
  fontSize: 16, color: INK, background: "#FFFFFF", outline: "none", fontFamily: "inherit",
};

/** Name, phone or email, and the question. Used by the chat's "Leave my details" and by the message-only mode. */
function DetailsForm({ firstName, fill, busy, sent, error, onSubmit, submitLabel }: {
  firstName: string; fill: { background: string; color: string }; busy: boolean; sent: boolean; error: string | null;
  onSubmit: (v: { name: string; phone: string; email: string; question: string; website: string; elapsedMs: number }) => void;
  submitLabel: string;
}) {
  const [v, setV] = useState({ name: "", phone: "", email: "", question: "", website: "" });
  const opened = useRef(Date.now());
  if (sent) {
    return <p role="status" data-testid="receptionist-sent" style={{ margin: 0, fontSize: 14, color: INK, fontWeight: 600 }}>Sent. {firstName} will get back to you.</p>;
  }
  const ready = v.name.trim() && (v.phone.trim() || v.email.trim());
  return (
    <form
      data-testid="receptionist-details-form"
      onSubmit={(e) => { e.preventDefault(); if (ready && !busy) onSubmit({ ...v, elapsedMs: Date.now() - opened.current }); }}
      style={{ display: "grid", gap: 8 }}
    >
      <label style={{ fontSize: 12, color: MUTED, display: "grid", gap: 4 }}>Your name
        <input aria-label="Your name" required maxLength={120} autoComplete="name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} style={field} />
      </label>
      <label style={{ fontSize: 12, color: MUTED, display: "grid", gap: 4 }}>Phone
        <input aria-label="Phone" type="tel" maxLength={40} autoComplete="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} style={field} />
      </label>
      <label style={{ fontSize: 12, color: MUTED, display: "grid", gap: 4 }}>Email
        <input aria-label="Email" type="email" maxLength={255} autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} style={field} />
      </label>
      <label style={{ fontSize: 12, color: MUTED, display: "grid", gap: 4 }}>Your question
        <textarea aria-label="Your question" rows={2} maxLength={1000} value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} style={{ ...field, resize: "vertical" }} />
      </label>
      {/* Hidden from people; robots fill it in. */}
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })}
        style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} name="website" />
      <p style={{ margin: 0, fontSize: 11, color: MUTED }}>A phone number or an email is needed so {firstName} can reach you.</p>
      {error && <p role="alert" style={{ margin: 0, fontSize: 12, color: "#B91C1C" }}>{error}</p>}
      <button type="submit" disabled={!ready || busy}
        style={{ border: 0, borderRadius: 10, padding: "12px 14px", fontSize: 14, fontWeight: 700, cursor: ready && !busy ? "pointer" : "default", opacity: ready && !busy ? 1 : 0.55, ...fill }}>
        {busy ? "Sending…" : submitLabel}
      </button>
    </form>
  );
}

export interface ReceptionistChatProps {
  cardId: string;
  ownerId: string;
  handle?: string | null;
  firstName: string;
  business: string;
  greeting: string;
  suggestions: string[];
  /** Buttons this card can offer. */
  available: ReceptionistAction[];
  accent: string;
  /** The pro's own preview: nothing is saved or counted, and the buttons only explain themselves. */
  test?: boolean;
  onBook?: (serviceId: string | null) => void;
  onCall?: () => void;
  onText?: () => void;
  /** The month's conversations ran out mid-visit: the parent swaps to the message form. */
  onCapReached?: () => void;
  onClose?: () => void;
}

/** The chat itself: header that says it is AI, the messages, quick questions, buttons and the input. */
export function ReceptionistChat(p: ReceptionistChatProps) {
  const fill = useMemo(() => fillOn(p.accent), [p.accent]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState<number>(RECEPTIONIST_LIMITS.messagesPerChat);
  const [notice, setNotice] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [lead, setLead] = useState<{ busy: boolean; sent: boolean; error: string | null }>({ busy: false, sent: false, error: null });
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [turns, busy, details]);

  const send = async (text: string) => {
    const message = text.replace(/\s+/g, " ").trim().slice(0, RECEPTIONIST_LIMITS.messageChars);
    if (!message || busy || left <= 0) return;
    setNotice(null);
    setDraft("");
    const before = turns;
    setTurns([...before, { role: "user", content: message }]);
    setBusy(true);
    const { data, status } = await call(p.test
      ? { action: "chat", cardId: p.cardId, message, test: true, history: before.map(({ role, content }) => ({ role, content })) }
      : { action: "chat", cardId: p.cardId, chatId, message });
    setBusy(false);
    if (data?.mode === "message" || data?.mode === "off") { p.onCapReached?.(); return; }
    if (typeof data?.reply !== "string") {
      // Never a broken chat: the question stays on screen and the customer can still leave details.
      setNotice(status === 429 ? data?.error ?? "Please try again in a little while." : "That didn't go through. Try again, or leave your details.");
      return;
    }
    if (data.chatId) setChatId(data.chatId);
    if (typeof data.left === "number") setLeft(data.left);
    else if (p.test) setLeft((n) => Math.max(0, n - 1));
    if (data.code === "chat_full") setLeft(0);
    setTurns((t) => [...t, { role: "assistant", content: data.reply, actions: Array.isArray(data.actions) ? data.actions : [], serviceId: data.serviceId ?? null }]);
  };

  const act = (a: ReceptionistAction, serviceId: string | null) => {
    if (a === "details") { setDetails(true); return; }
    if (p.test) { setNotice(`On your card, this button ${a === "book" ? "opens your booking page" : a === "call" ? "calls you" : "texts you"}.`); return; }
    if (a === "book") p.onBook?.(serviceId);
    else if (a === "call") p.onCall?.();
    else p.onText?.();
  };

  const submitLead = async (v: { name: string; phone: string; email: string; question: string; website: string; elapsedMs: number }) => {
    if (p.test) { setLead({ busy: false, sent: true, error: null }); return; }
    setLead({ busy: true, sent: false, error: null });
    try {
      if (chatId) {
        const { data, status } = await call({ action: "lead", cardId: p.cardId, chatId, name: v.name, phone: v.phone || null, email: v.email || "", question: v.question, website: v.website, elapsedMs: v.elapsedMs });
        if (status !== 200 || !data?.ok) throw new Error(data?.error || "We couldn't save your details. Please try again.");
      } else if (!v.website) {
        // No chat yet: the card's normal message path.
        await captureLead({
          ownerId: p.ownerId, name: v.name, email: v.email || null, phone: v.phone || null, source: "card_form",
          activityType: "form_submitted", activityTitle: "Message left through your card",
          activityDescription: v.question || null, handle: p.handle ?? null, metaJson: getVisitorMeta(),
        });
      }
      setLead({ busy: false, sent: true, error: null });
    } catch (e: any) {
      setLead({ busy: false, sent: false, error: e?.message || "We couldn't save your details. Please try again." });
    }
  };

  const bubble = (mine: boolean): CSSProperties => ({
    maxWidth: "86%", padding: "9px 12px", borderRadius: 14, fontSize: 14, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
    alignSelf: mine ? "flex-end" : "flex-start",
    ...(mine ? fill : { background: "#F1F5F9", color: INK }),
  });

  return (
    <div data-testid="receptionist-chat" style={{ display: "flex", flexDirection: "column", minHeight: 0, height: "100%", background: "#FFFFFF", color: INK, fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "14px 14px 12px", borderBottom: `1px solid ${LINE}` }}>
        <span aria-hidden style={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 10, flex: "none", ...fill }}><Sparkles size={17} /></span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>AI assistant for {p.business}{p.test ? " · Example" : ""}</p>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: MUTED }}>Answers come from {p.firstName}'s card.{p.test ? " Test chat: nothing is saved or counted." : ""}</p>
        </div>
        {p.onClose && (
          <button type="button" aria-label="Close assistant" onClick={p.onClose}
            style={{ border: 0, background: "transparent", color: MUTED, cursor: "pointer", width: 44, height: 44, margin: "-8px -8px -8px 0", display: "grid", placeItems: "center" }}>
            <X size={20} />
          </button>
        )}
      </div>

      <div role="log" aria-live="polite" aria-label="Chat with the AI assistant" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={bubble(false)}>{p.greeting}</div>
        {turns.length === 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
            {p.suggestions.map((q) => (
              <button key={q} type="button" data-testid="receptionist-suggestion" onClick={() => send(q)} disabled={busy}
                style={{ border: `1px solid ${LINE}`, background: "#FFFFFF", color: INK, borderRadius: 999, padding: "9px 12px", fontSize: 13, cursor: "pointer", textAlign: "left" }}>
                {q}
              </button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div data-role={t.role} style={bubble(t.role === "user")}>{t.content}</div>
            {t.role === "assistant" && !!t.actions?.length && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {t.actions.filter((a) => p.available.includes(a)).map((a) => {
                  const M = ACTION_META[a];
                  return (
                    <button key={a} type="button" data-receptionist-action={a} onClick={() => act(a, t.serviceId ?? null)}
                      style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${LINE}`, background: "#FFFFFF", color: INK, borderRadius: 10, padding: "10px 12px", minHeight: 44, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                      <M.icon size={15} aria-hidden /> {M.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
        {busy && <div style={{ ...bubble(false), display: "inline-flex", alignItems: "center", gap: 8, color: MUTED }}><Loader2 size={14} className="animate-spin" aria-hidden /> Checking {p.firstName}'s card…</div>}
        {notice && <p role="status" style={{ margin: 0, fontSize: 12, color: MUTED }}>{notice}</p>}
        {details && (
          <div style={{ border: `1px solid ${LINE}`, borderRadius: 14, padding: 12, marginTop: 4 }}>
            <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700 }}>Leave your details for {p.firstName}</p>
            <DetailsForm firstName={p.firstName} fill={fill} busy={lead.busy} sent={lead.sent} error={lead.error} onSubmit={submitLead} submitLabel={`Send to ${p.firstName}`} />
            {p.test && lead.sent && <p style={{ margin: "6px 0 0", fontSize: 11, color: MUTED }}>Test only: no contact was created.</p>}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div style={{ borderTop: `1px solid ${LINE}`, padding: "10px 12px calc(env(safe-area-inset-bottom, 0px) + 10px)" }}>
        {left <= 0 ? (
          <p style={{ margin: "0 0 8px", fontSize: 12, color: MUTED }}>That's the end of this chat. {details ? "" : `Leave your details and ${p.firstName} will get back to you.`}</p>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); send(draft); }} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <input aria-label="Ask a question" placeholder={`Ask ${p.firstName}'s assistant…`} value={draft} maxLength={RECEPTIONIST_LIMITS.messageChars}
              onChange={(e) => setDraft(e.target.value)} disabled={busy} style={{ ...field, flex: 1 }} />
            <button type="submit" aria-label="Send" disabled={busy || !draft.trim()}
              style={{ border: 0, borderRadius: 10, width: 44, height: 44, flex: "none", display: "grid", placeItems: "center", cursor: "pointer", opacity: busy || !draft.trim() ? 0.55 : 1, ...fill }}>
              <Send size={17} aria-hidden />
            </button>
          </form>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginTop: 6 }}>
          <p style={{ margin: 0, fontSize: 11, color: MUTED }}>AI answers can be wrong. {p.firstName} confirms prices and times.</p>
          {!details && (
            <button type="button" data-testid="receptionist-leave-details" onClick={() => setDetails(true)}
              style={{ border: 0, background: "transparent", color: INK, fontSize: 12, fontWeight: 600, textDecoration: "underline", cursor: "pointer", padding: "6px 0", whiteSpace: "nowrap" }}>
              Leave my details
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export interface CardReceptionistProps {
  cardId?: string | null;
  ownerId: string;
  handle?: string | null;
  name?: string | null;
  business?: string | null;
  themeJson: unknown;
  accent: string;
  published: boolean;
  isDemo?: boolean;
  isOwner?: boolean;
  /** Names of the pro's services, for the opening questions while the server's list loads. */
  serviceNames?: string[];
  onBook?: (serviceId: string | null) => void;
  onCall?: () => void;
  onText?: () => void;
}

/**
 * The floating button and its sheet on a public card. It shows only when the pro switched the
 * assistant on AND the server says the plan includes it. When the month's conversations are used
 * up the same button becomes "Leave a message": a plain form, never a broken chat.
 */
export default function CardReceptionist(p: CardReceptionistProps) {
  const settings = receptionistSettingsOf(p.themeJson);
  const wanted = !!p.cardId && settings.enabled && p.published && !p.isDemo;
  const { data: status } = useQuery({
    queryKey: ["receptionist-status", p.cardId],
    enabled: wanted,
    staleTime: 60_000,
    retry: 1,
    queryFn: async (): Promise<Status> => {
      const { data } = await call({ action: "status", cardId: p.cardId });
      return { mode: data?.mode === "chat" || data?.mode === "message" ? data.mode : "off", greeting: data?.greeting ?? null, suggestions: Array.isArray(data?.suggestions) ? data.suggestions : [], actions: Array.isArray(data?.actions) ? data.actions : ["details"] };
    },
  });
  const [open, setOpen] = useState(false);
  const [capped, setCapped] = useState(false);
  const [msg, setMsg] = useState<{ busy: boolean; sent: boolean; error: string | null }>({ busy: false, sent: false, error: null });
  const fill = useMemo(() => fillOn(p.accent), [p.accent]);
  const firstName = firstNameOf(p.name);
  const business = (p.business || p.name || "this business").trim();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!wanted || !status || status.mode === "off") return null;
  const mode: ReceptionistMode = capped ? "message" : status.mode;
  const label = mode === "chat" ? `Ask ${firstName}'s assistant` : `Leave a message for ${firstName}`;

  const sendMessage = async (v: { name: string; phone: string; email: string; question: string; website: string; elapsedMs: number }) => {
    if (v.website || v.elapsedMs < 2000) { setMsg({ busy: false, sent: true, error: null }); return; }
    setMsg({ busy: true, sent: false, error: null });
    try {
      await captureLead({
        ownerId: p.ownerId, name: v.name, email: v.email || null, phone: v.phone || null, source: "card_form",
        activityType: "form_submitted", activityTitle: "Message left through your card",
        activityDescription: v.question || null, handle: p.handle ?? null, metaJson: getVisitorMeta(),
      });
      setMsg({ busy: false, sent: true, error: null });
    } catch (e: any) {
      setMsg({ busy: false, sent: false, error: e?.message || "We couldn't send that. Please try again." });
    }
  };

  return (
    <>
      {!open && (
        <button type="button" className="rcp-fab" data-testid="receptionist-button" data-receptionist-mode={mode} onClick={() => setOpen(true)}
          style={{ ...fill, border: 0, borderRadius: 999, padding: "0 16px 0 12px", minHeight: 48, display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, fontFamily: "Inter, system-ui, sans-serif", cursor: "pointer", boxShadow: "0 10px 30px -8px rgba(2,6,23,.45), 0 0 0 1px rgba(255,255,255,.18)" }}>
          {mode === "chat" ? <Sparkles size={17} aria-hidden /> : <MessageSquareText size={17} aria-hidden />}
          <span>{label}</span>
          {mode === "chat" && <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".06em", border: "1px solid currentColor", borderRadius: 6, padding: "1px 5px" }}>AI</span>}
        </button>
      )}
      {open && (
        <div className="rcp-sheet" role="dialog" aria-modal="false" aria-label={mode === "chat" ? `AI assistant for ${business}` : `Leave a message for ${firstName}`} data-testid="receptionist-sheet">
          {mode === "chat" ? (
            <ReceptionistChat
              cardId={p.cardId!} ownerId={p.ownerId} handle={p.handle} firstName={firstName} business={business}
              greeting={status.greeting || settings.greeting || defaultGreeting(firstName)}
              suggestions={status.suggestions.length ? status.suggestions : quickQuestions(p.serviceNames ?? [])}
              available={status.actions} accent={p.accent} test={p.isOwner}
              onBook={p.onBook} onCall={p.onCall} onText={p.onText}
              onCapReached={() => setCapped(true)} onClose={() => setOpen(false)}
            />
          ) : (
            <div data-testid="receptionist-message-form" style={{ display: "flex", flexDirection: "column", height: "100%", background: "#FFFFFF", color: INK, fontFamily: "Inter, system-ui, sans-serif" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 14px 12px", borderBottom: `1px solid ${LINE}` }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, flex: 1 }}>Leave a message for {firstName}</p>
                <button type="button" aria-label="Close" onClick={() => setOpen(false)}
                  style={{ border: 0, background: "transparent", color: MUTED, cursor: "pointer", width: 44, height: 44, margin: "-8px -8px -8px 0", display: "grid", placeItems: "center" }}><X size={20} /></button>
              </div>
              <div style={{ padding: 14, overflowY: "auto" }}>
                <DetailsForm firstName={firstName} fill={fill} busy={msg.busy} sent={msg.sent} error={msg.error} onSubmit={sendMessage} submitLabel={`Send to ${firstName}`} />
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

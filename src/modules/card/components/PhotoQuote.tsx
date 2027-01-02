import ReminderConsent from "@/components/ReminderConsent";
import { refFor } from "@/lib/referralLink";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, Check, ImagePlus, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cardInkOf, fillOn } from "@/lib/cardInk";
import type { ResolvedCardTheme } from "@/lib/cardTokens";
import { compressPhotos } from "@/lib/photoCompress";
import { EXAMPLE_CARD_FORM_MESSAGE } from "@/lib/exampleCard";
import {
  PHOTO_QUOTE_BUTTON, PHOTO_QUOTE_HEADING, PHOTO_QUOTE_LIMITS, PHOTO_QUOTE_NOTE, photoQuoteSettingsOf,
} from "@/lib/photoQuote";

/** True when the server says this card takes photo quotes (switched on, and the plan includes it). */
export function usePhotoQuoteOn(cardId: string | null | undefined, themeJson: unknown, published: boolean) {
  const wanted = photoQuoteSettingsOf(themeJson).enabled;
  const { data } = useQuery({
    queryKey: ["photo-quote-status", cardId],
    enabled: !!cardId && wanted && published,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data: res, error } = await supabase.functions.invoke("photo-quote", { body: { action: "status", cardId } });
      return !error && res?.on === true;
    },
  });
  return wanted && published && data === true;
}

async function errorOf(error: unknown): Promise<{ message?: string; code?: string }> {
  const ctx = (error as { context?: Response })?.context;
  const detail = ctx && typeof ctx.clone === "function" ? await ctx.clone().json().catch(() => null) : null;
  return { message: typeof detail?.error === "string" ? detail.error : undefined, code: detail?.code };
}

interface Props {
  theme: ResolvedCardTheme;
  cardId: string;
  business: string;
  themeJson: unknown;
  /** The pro's own service names, for the optional pick. */
  services: string[];
  /** The card's handle: the pro's bookable services are added to the pick. */
  handle?: string;
  isDemo?: boolean;
  /** The editor's preview: the block is drawn, nothing can be sent. */
  preview?: boolean;
  /** Premium designs draw their own heading above the block. */
  hideHeading?: boolean;
}

/**
 * "Send a photo, get a quote" on a public card. The customer takes or picks up to 5 photos, which are
 * shrunk in the browser and sent to a private folder only this pro can open, then leaves their details.
 */
export default function PhotoQuote({ theme, cardId, business, themeJson, services: listed, handle, isDemo, preview, hideHeading }: Props) {
  // A visitor reads the pro's bookable services the same way the booking page does.
  const { data: bookable = [] } = useQuery({
    queryKey: ["photo-quote-services", handle],
    enabled: !!handle && !preview,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.rpc("get_services_by_handle", { p_handle: handle! });
      return ((data ?? []) as { name: string | null }[]).map((s) => String(s.name ?? "").trim()).filter(Boolean);
    },
  });
  const services = Array.from(new Set([...bookable, ...listed]));
  const settings = photoQuoteSettingsOf(themeJson);
  const ink = cardInkOf(theme);
  const fill = fillOn(theme.palette.primary);
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", email: "", service: "", description: "" });
  const [website, setWebsite] = useState("");
  // Starts empty: the customer ticks it themselves or no reminder is ever sent.
  const [remindMe, setRemindMe] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [openedAt] = useState(() => Date.now());
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { photos.forEach((p) => URL.revokeObjectURL(p.url)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!picked.length) return;
    setError("");
    setPhotos((prev) => {
      const room = PHOTO_QUOTE_LIMITS.maxPhotos - prev.length;
      if (picked.length > room) setError(`You can send up to ${PHOTO_QUOTE_LIMITS.maxPhotos} photos.`);
      return [...prev, ...picked.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file) }))];
    });
  };
  const remove = (i: number) => setPhotos((prev) => { URL.revokeObjectURL(prev[i].url); return prev.filter((_, n) => n !== i); });

  const send = async () => {
    if (preview) return;
    if (isDemo) { setError(EXAMPLE_CARD_FORM_MESSAGE); return; }
    if (!photos.length) { setError("Add at least one photo."); return; }
    if (!form.name.trim()) { setError("Please enter your name."); return; }
    if (!form.phone.trim() && !form.email.trim()) { setError("Add a phone number or an email so they can reach you."); return; }
    setError("");
    setState("sending");
    try {
      const small = await compressPhotos(photos.map((p) => p.file));
      const guard = { website, elapsedMs: Date.now() - openedAt };
      const started = await supabase.functions.invoke("photo-quote", { body: { action: "start", cardId, count: small.length, ...guard } });
      if (started.error) throw started.error;
      const spots = (started.data?.uploads ?? []) as { path: string; token: string }[];
      // A robot is answered as if it worked and gets nowhere to upload to.
      if (!started.data?.requestId || spots.length !== small.length) { setState("sent"); return; }
      for (let i = 0; i < small.length; i++) {
        const { error: upErr } = await supabase.storage.from("quote-photos").uploadToSignedUrl(spots[i].path, spots[i].token, small[i], { contentType: "image/jpeg" });
        if (upErr) throw upErr;
      }
      const sent = await supabase.functions.invoke("photo-quote", {
        body: {
          action: "send", cardId, requestId: started.data.requestId, ticket: started.data.ticket, expires: started.data.expires, count: small.length,
          name: form.name.trim(), phone: form.phone.trim() || null, email: form.email.trim() || null,
          service: form.service || null, description: form.description.trim() || null, remindMe, ref: refFor(handle), ...guard,
        },
      });
      if (sent.error) throw sent.error;
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      setPhotos([]);
      setState("sent");
    } catch (err) {
      const detail = await errorOf(err);
      setError((err as Error)?.message === "too_big" ? "Those photos are too big together. Please send fewer photos." : detail.message || "We couldn't send that. Please try again.");
      setState("idle");
    }
  };

  const radius = theme.radii.button;
  const field: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: radius, border: `1px solid ${ink.secondary}55`,
    background: "transparent", color: ink.primary, fontSize: 16, fontFamily: "inherit", outline: "none",
  };
  const label: React.CSSProperties = { display: "block", fontSize: 12, fontWeight: 600, color: ink.secondary, marginBottom: 4 };
  const main: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", minHeight: 48, padding: "12px 16px",
    borderRadius: radius, border: "none", background: fill.background, color: fill.color, fontSize: 16, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
  };
  const second: React.CSSProperties = { ...main, background: "transparent", color: ink.primary, border: `1px solid ${ink.secondary}66`, fontWeight: 600, minHeight: 44, fontSize: 14 };

  if (state === "sent") {
    return (
      <div data-photo-quote="sent" role="status" style={{ textAlign: "center", padding: "20px 8px", color: ink.primary }}>
        <Check aria-hidden style={{ width: 28, height: 28, margin: "0 auto 8px", color: ink.primary }} />
        <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Photos sent</p>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: ink.secondary }}>{business} has your photos and will get back to you about a quote.</p>
      </div>
    );
  }

  const busy = state === "sending";
  return (
    <div data-photo-quote={photos.length ? "form" : "start"} style={{ color: ink.primary, display: "flex", flexDirection: "column", gap: 12 }}>
      {!hideHeading && <h2 data-card-heading style={{ margin: 0, fontSize: 20, fontWeight: 700, color: ink.primary }}>{settings.heading || PHOTO_QUOTE_HEADING}</h2>}
      <p style={{ margin: 0, fontSize: 14, color: ink.secondary }}>{settings.note || PHOTO_QUOTE_NOTE}</p>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={add} data-photo-input="camera" />
      <input ref={uploadRef} type="file" accept="image/*" multiple hidden onChange={add} data-photo-input="upload" />

      {photos.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 8 }}>
          {photos.map((p, i) => (
            <li key={p.url} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", border: `1px solid ${ink.secondary}44` }}>
              <img src={p.url} alt={`Photo ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              <button type="button" aria-label={`Remove photo ${i + 1}`} disabled={busy} onClick={() => remove(i)}
                style={{ position: "absolute", top: 4, right: 4, width: 28, height: 28, borderRadius: 999, border: "none", background: "rgba(11,18,32,.78)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" }}>
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {photos.length < PHOTO_QUOTE_LIMITS.maxPhotos && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button type="button" style={photos.length ? second : main} disabled={busy || preview} onClick={() => cameraRef.current?.click()}>
            <Camera size={18} aria-hidden /> {photos.length ? "Take another photo" : PHOTO_QUOTE_BUTTON}
          </button>
          <button type="button" style={second} disabled={busy || preview} onClick={() => uploadRef.current?.click()}>
            <ImagePlus size={16} aria-hidden /> {photos.length ? "Add photos from this device" : "Upload photos instead"}
          </button>
        </div>
      )}

      {photos.length > 0 && (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{ display: "flex", flexDirection: "column", gap: 10 }} noValidate>
          {services.length > 0 && (
            <div>
              <label htmlFor="pq-service" style={label}>What is it for? (optional)</label>
              <select id="pq-service" value={form.service} disabled={busy} onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))} style={{ ...field, appearance: "auto" }}>
                <option value="">Not sure</option>
                {services.slice(0, 30).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="pq-details" style={label}>What's the problem? (optional)</label>
            <textarea id="pq-details" rows={3} maxLength={PHOTO_QUOTE_LIMITS.descriptionChars} value={form.description} disabled={busy}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} style={{ ...field, resize: "vertical" }} placeholder="A few words help. Where is it, how long has it been like this?" />
          </div>
          <div>
            <label htmlFor="pq-name" style={label}>Your name</label>
            <input id="pq-name" autoComplete="name" maxLength={PHOTO_QUOTE_LIMITS.nameChars} value={form.name} disabled={busy} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} style={field} />
          </div>
          <div>
            <label htmlFor="pq-phone" style={label}>Phone</label>
            <input id="pq-phone" type="tel" autoComplete="tel" maxLength={50} value={form.phone} disabled={busy} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} style={field} />
          </div>
          <div>
            <label htmlFor="pq-email" style={label}>or Email</label>
            <input id="pq-email" type="email" autoComplete="email" maxLength={255} value={form.email} disabled={busy} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} style={field} />
          </div>
          <ReminderConsent id="reminder-consent-photo" business={business} checked={remindMe} onChange={setRemindMe} disabled={busy} style={{ color: ink.secondary }} />
          {/* Hidden from people; a robot that fills it in is ignored. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden value={website} onChange={(e) => setWebsite(e.target.value)} style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
          <button type="submit" style={{ ...main, opacity: busy ? 0.7 : 1 }} disabled={busy || preview}>
            {busy ? <><Loader2 size={18} className="animate-spin" aria-hidden /> Sending your photos…</> : `Send ${photos.length} photo${photos.length === 1 ? "" : "s"} for a quote`}
          </button>
        </form>
      )}
      {error && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: ink.primary }}>{error}</p>}
    </div>
  );
}

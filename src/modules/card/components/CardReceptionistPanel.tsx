import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, Lock, Minus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useReceptionistUsage } from "@/hooks/useReceptionistUsage";
import {
  RECEPTIONIST_LIMITS, defaultGreeting, firstNameOf, quickQuestions, receptionistSettingsOf, withReceptionistSettings,
  type ReceptionistAction, type ReceptionistSettings,
} from "@/lib/receptionist";
import { ReceptionistChat } from "./CardReceptionist";

/** What the assistant can read from this card, so the pro knows what to fill in. */
export function receptionistSources(input: {
  services: { name: string; hasPrice: boolean }[]; hasHours: boolean; area: string; about: string; notes: string;
}): { label: string; detail: string; ok: boolean }[] {
  const priced = input.services.filter((s) => s.hasPrice).length;
  return [
    { label: "Services and prices", ok: input.services.length > 0, detail: input.services.length ? `${input.services.length} listed, ${priced} with a price` : "None listed yet" },
    { label: "Hours and booking", ok: input.hasHours, detail: input.hasHours ? "From your booking hours" : "No hours set" },
    { label: "Service area", ok: !!input.area, detail: input.area || "Not set" },
    { label: "About you", ok: !!input.about, detail: input.about ? "From your card" : "Not written yet" },
    { label: "Your extra notes", ok: !!input.notes, detail: input.notes ? "Added below" : "None yet" },
  ];
}

/**
 * Card editor > AI assistant. On/off, the greeting, extra notes and a test chat. Saved on the card
 * itself (theme_json.receptionist). Free shows it locked; the server checks the plan again anyway.
 */
export default function CardReceptionistPanel({ cardId, themeJson, profile, sections, accent, onChange }: {
  cardId?: string | null;
  themeJson: unknown;
  profile: { id?: string; name?: string | null; company?: string | null; city?: string | null; service_area?: string | null; phone?: string | null; handle?: string | null } | null | undefined;
  sections: { id: string; enabled: boolean; content?: Record<string, any> }[];
  accent: string;
  onChange: (next: ReceptionistSettings) => void;
}) {
  const { user } = useAuth();
  const saved = receptionistSettingsOf(themeJson);
  const { data: usage, isLoading } = useReceptionistUsage();
  const [greeting, setGreeting] = useState(saved.greeting);
  const [notes, setNotes] = useState(saved.notes);
  const [testing, setTesting] = useState(false);
  useEffect(() => { setGreeting(saved.greeting); setNotes(saved.notes); }, [cardId, saved.greeting, saved.notes]);

  const { data: info } = useQuery({
    queryKey: ["receptionist-sources", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const [svc, hrs] = await Promise.all([
        supabase.from("booking_services").select("name, price").eq("user_id", user!.id).eq("active", true).limit(30),
        supabase.from("availability_rules").select("id", { count: "exact", head: true }).eq("user_id", user!.id),
      ]);
      return { bookable: svc.data ?? [], hasHours: (hrs.count ?? 0) > 0 };
    },
  });

  const firstName = firstNameOf(profile?.name);
  const business = (profile?.company || profile?.name || "your business").trim();
  const on = (id: string) => sections.find((s) => s.id === id && s.enabled);
  const listed: any[] = Array.isArray(on("services")?.content?.items) ? on("services")!.content!.items : [];
  const services = [
    ...(info?.bookable ?? []).map((s: any) => ({ name: s.name as string, hasPrice: s.price != null && Number(s.price) > 0 })),
    ...listed.filter((s) => s?.name).map((s) => ({ name: String(s.name), hasPrice: !!String(s.price ?? "").trim() })),
  ];
  const sources = receptionistSources({
    services, hasHours: !!info?.hasHours, area: (profile?.service_area || profile?.city || "").trim(),
    about: String(on("about")?.content?.text ?? "").trim(), notes: saved.notes,
  });
  const unpriced = services.filter((s) => !s.hasPrice).length;
  const available: ReceptionistAction[] = [...(info?.hasHours && on("booking") ? ["book" as const] : []), "details", ...(profile?.phone ? ["call" as const, "text" as const] : [])];
  const save = (patch: Partial<ReceptionistSettings>) => onChange(withReceptionistSettings(themeJson, patch));

  if (isLoading) return <p className="text-xs text-muted-foreground">Loading…</p>;

  if (!usage || usage.cap <= 0) {
    return (
      <div className="space-y-3" data-testid="receptionist-locked">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted"><Lock className="h-3.5 w-3.5 text-muted-foreground" /></span>
          <p className="text-xs text-muted-foreground">
            An AI assistant on your card answers customers' questions from your own card info, any hour, and passes you their details. It comes with Pro and above.
          </p>
        </div>
        <Button asChild size="sm" className="w-full"><Link to="/app/plans">See plans</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="receptionist-panel">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="receptionist-on" className="text-sm font-medium">AI assistant on my card</Label>
          <p className="text-[11px] text-muted-foreground">Customers see an "Ask {firstName}'s assistant" button, labelled as AI.</p>
        </div>
        <Switch id="receptionist-on" checked={saved.enabled} onCheckedChange={(v) => save({ enabled: v })} aria-label="AI assistant on my card" />
      </div>
      <p className="text-[11px] text-muted-foreground" data-testid="receptionist-usage">
        {usage.conversations} of {usage.cap} conversations used this month. After that the button becomes "Leave a message for {firstName}".
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="receptionist-greeting" className="text-xs">Greeting</Label>
        <Input id="receptionist-greeting" value={greeting} maxLength={RECEPTIONIST_LIMITS.greetingChars} placeholder={defaultGreeting(firstName)}
          onChange={(e) => setGreeting(e.target.value)} onBlur={() => { if (greeting.trim() !== saved.greeting) save({ greeting }); }} />
        <p className="text-[10px] text-muted-foreground">Leave empty to use the line shown. The chat always says it is an AI assistant.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="receptionist-notes" className="text-xs">Extra notes for the assistant (optional)</Label>
        <Textarea id="receptionist-notes" rows={4} value={notes} maxLength={RECEPTIONIST_LIMITS.notesChars}
          placeholder={"I don't do commercial jobs.\nEmergency callouts are $150."}
          onChange={(e) => setNotes(e.target.value)} onBlur={() => { if (notes.trim() !== saved.notes) save({ notes }); }} />
        <p className="text-[10px] text-muted-foreground">{notes.length}/{RECEPTIONIST_LIMITS.notesChars}. Customers can be told anything you write here. Good for common questions and answers.</p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium">What your assistant uses</p>
        <ul className="space-y-1">
          {sources.map((s) => (
            <li key={s.label} className="flex items-start gap-2 text-[11px]">
              {s.ok ? <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" /> : <Minus className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />}
              <span><span className="font-medium text-foreground">{s.label}:</span> <span className="text-muted-foreground">{s.detail}</span></span>
            </li>
          ))}
          <li className="flex items-start gap-2 text-[11px]">
            <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
            <span className="text-muted-foreground">Also: whether you're on duty, and a licence or insurance that guzzl.pro has checked.</span>
          </li>
        </ul>
        {(unpriced > 0 || services.length === 0) && (
          <p className="rounded-lg bg-primary/5 p-2 text-[11px] text-foreground" data-testid="receptionist-nudge">
            {services.length === 0
              ? "Add your services so the assistant has something to answer from."
              : `${unpriced} ${unpriced === 1 ? "service has" : "services have"} no price. Add prices and the assistant can answer "how much?". Without one it never guesses: it offers to pass the question to you.`}
          </p>
        )}
      </div>

      <Button type="button" variant="outline" size="sm" className="w-full" disabled={!cardId} onClick={() => setTesting(true)}>
        <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Test your assistant
      </Button>
      {!cardId && <p className="text-[10px] text-muted-foreground">Save your card once to test the assistant.</p>}

      <Dialog open={testing} onOpenChange={setTesting} modal={false}>
        <DialogContent className="w-[calc(100%_-_2rem)] max-w-md gap-0 overflow-hidden p-0" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader className="sr-only">
            <DialogTitle>Test your assistant</DialogTitle>
            <DialogDescription>An example chat with your card's AI assistant. Nothing is saved or counted.</DialogDescription>
          </DialogHeader>
          <div className="h-[min(560px,75dvh)]">
            {testing && cardId && profile?.id && (
              <ReceptionistChat
                cardId={cardId} ownerId={profile.id} handle={profile.handle} firstName={firstName} business={business}
                greeting={saved.greeting || defaultGreeting(firstName)} suggestions={quickQuestions(services.map((s) => s.name))}
                available={available} accent={accent} test
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

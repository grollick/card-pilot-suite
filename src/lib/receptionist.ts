// The AI receptionist's shared rules: limits, the card's saved settings and the opening questions.
// Mirrored byte-for-byte in supabase/functions/card-receptionist/shared.ts (parity test), so the
// browser and the server never disagree on a limit.

/** Hard limits, enforced on the server and shown in the browser. */
export const RECEPTIONIST_LIMITS = {
  /** Longest message a customer can send. */
  messageChars: 500,
  /** Customer messages in one chat. */
  messagesPerChat: 12,
  /** Customer messages per visitor per hour, across every card. */
  visitorMessagesPerHour: 20,
  greetingChars: 240,
  notesChars: 1500,
} as const;

/** The lowest plan that includes the assistant. Free never has it. */
export const RECEPTIONIST_MIN_TIER = "pro" as const;

/** Buttons the assistant can offer under an answer. Never free text. */
export type ReceptionistAction = "book" | "details" | "call" | "text";
/** What a visitor gets: the chat, a plain message form (month's allowance used), or nothing. */
export type ReceptionistMode = "chat" | "message" | "off";

export interface ReceptionistSettings { enabled: boolean; greeting: string; notes: string }

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The card's saved assistant settings (theme_json.receptionist). Nothing saved means off. */
export function receptionistSettingsOf(themeJson: unknown): ReceptionistSettings {
  const raw = themeJson && typeof themeJson === "object" ? (themeJson as Record<string, unknown>).receptionist : null;
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    enabled: r.enabled === true,
    greeting: text(r.greeting, RECEPTIONIST_LIMITS.greetingChars),
    notes: text(r.notes, RECEPTIONIST_LIMITS.notesChars),
  };
}

/** The settings to save back on the card after a change. */
export function withReceptionistSettings(themeJson: unknown, patch: Partial<ReceptionistSettings>): ReceptionistSettings {
  const next = { ...receptionistSettingsOf(themeJson), ...patch };
  return {
    enabled: next.enabled === true,
    greeting: text(next.greeting, RECEPTIONIST_LIMITS.greetingChars),
    notes: text(next.notes, RECEPTIONIST_LIMITS.notesChars),
  };
}

/** "Mike Reynolds" -> "Mike". Falls back to a neutral word, never an invented name. */
export function firstNameOf(name: unknown): string {
  const first = typeof name === "string" ? name.trim().split(/\s+/)[0] ?? "" : "";
  return first.slice(0, 40) || "this pro";
}

/** The assistant's opening line when the pro has not written one. It always says it is an AI. */
export function defaultGreeting(firstName: string): string {
  return `Hi, I'm ${firstName}'s AI assistant. Ask me about services, prices or booking.`;
}

/** Three quick questions built from the pro's own services. */
export function quickQuestions(services: readonly string[]): string[] {
  const names = services.map((s) => text(s, 40)).filter(Boolean);
  if (names.length === 0) return ["What services do you offer?", "Do you work in my area?", "How do I book?"];
  const second = names[1] ?? names[0];
  return [`Do you do ${names[0].toLowerCase()}?`, `How much for ${second.toLowerCase()}?`, "Do you work in my area?"];
}

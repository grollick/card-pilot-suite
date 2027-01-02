import { supabase } from "@/integrations/supabase/client";
import { FREE_CONTACT_CODE, FREE_CONTACT_MESSAGE } from "@/lib/freeLimits";
import { EXAMPLE_CARD_CODE, EXAMPLE_CARD_FORM_MESSAGE } from "@/lib/exampleCard";
import { refFor } from "@/lib/referralLink";

interface CaptureLeadParams {
  ownerId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  source?: string;
  activityType?: string;
  activityTitle?: string;
  activityDescription?: string | null;
  handle?: string | null;
  metaJson?: Record<string, unknown>;
  /** The customer ticked "Send me reminders" themselves. Never set for them. */
  remindMe?: boolean;
  /** Quote form details: saved by the server with the lead. */
  quote?: { projectType?: string | null; budget?: string | null; location?: string | null; timeline?: string | null; description?: string | null; photoUrls: string[] };
}

interface CaptureLeadResult {
  lead_id: string;
  notificationRequest?: import("@/lib/push").RequestProof | null;
  is_existing: boolean;
  stage_id: string | null;
}

/**
 * Captures through the public server endpoint, which schedules follow-ups and notifies the owner.
 * Handles: contact matching (email/phone), pipeline assignment,
 * activity logging, analytics events, and daily_metrics updates.
 */
export async function captureLead(params: CaptureLeadParams): Promise<CaptureLeadResult | null> {
  const { data, error } = await supabase.functions.invoke("create-booking", {
    // The share code the visitor arrived with, if any; the server decides whether it counts.
    body: { action: "capture_lead", ...params, remindMe: params.remindMe === true, ref: refFor(params.handle), email: params.email || null, phone: params.phone || null },
  });

  if (error) {
    const response = (error as any).context instanceof Response ? (error as any).context as Response : null;
    const detail = response ? await response.clone().json().catch(() => null) : null;
    if (detail?.code === FREE_CONTACT_CODE) throw new Error(FREE_CONTACT_MESSAGE);
    if (detail?.code === EXAMPLE_CARD_CODE) throw new Error(EXAMPLE_CARD_FORM_MESSAGE);
    console.error("capture_lead error:", error.message);
    throw new Error(`capture_lead failed: ${error.message}`);
  }

  return data as unknown as CaptureLeadResult;
}

/** Collect visitor attribution metadata from the current page */
export function getVisitorMeta(): Record<string, string> {
  const url = new URL(window.location.href);
  return {
    referrer: document.referrer || "",
    utm_source: url.searchParams.get("utm_source") || "",
    utm_medium: url.searchParams.get("utm_medium") || "",
    utm_campaign: url.searchParams.get("utm_campaign") || "",
    user_agent: navigator.userAgent || "",
    screen: `${screen.width}x${screen.height}`,
    capture_url: window.location.href,
  };
}

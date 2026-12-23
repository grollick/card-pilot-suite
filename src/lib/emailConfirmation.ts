import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const CONFIRM_EMAIL_BANNER = "Confirm your email to go live in the marketplace";
export const CONFIRM_EMAIL_FINISH_TITLE = "Your card is ready to share";
export const CONFIRM_EMAIL_FINISH_NOTE = "Confirm your email to appear in the marketplace";
export const RESEND_WAIT_SECONDS = 60;

export type ConfirmationRequest =
  | { status: "sent" }
  | { status: "confirmed" }
  | { status: "wait"; seconds: number }
  | { status: "failed" };

/** Asks the server for a confirmation email. The server sends it to the account's own address only. */
export async function requestConfirmationEmail(): Promise<ConfirmationRequest> {
  const { data, error } = await supabase.functions.invoke("email-confirmation", { body: { action: "send" } });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      if (body?.code === "too_soon") return { status: "wait", seconds: Number(body.retryAfterSeconds) || RESEND_WAIT_SECONDS };
    }
    return { status: "failed" };
  }
  if (data?.confirmed) return { status: "confirmed" };
  return data?.sent ? { status: "sent" } : { status: "failed" };
}

/** Uses the one-time link from the email. */
export async function confirmEmailWithToken(token: string): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke("email-confirmation", { body: { action: "confirm", token } });
  return !error && data?.confirmed === true;
}

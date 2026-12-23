import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

// A pro who has not confirmed their email can share their card by link, but is not listed,
// is not matched to marketplace jobs, and cannot send estimates or invoices to customers.
export const EMAIL_UNCONFIRMED_CODE = "email_unconfirmed";
export const EMAIL_UNCONFIRMED_MESSAGE = "Confirm your email to send this to customers.";

/** True when this account still has to confirm its email address. */
export async function isEmailUnconfirmed(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await client.from("profiles").select("email_confirmed_at").eq("id", userId).maybeSingle();
  return !!data && !data.email_confirmed_at;
}

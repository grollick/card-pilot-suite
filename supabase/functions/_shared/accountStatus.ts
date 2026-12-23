import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

// A suspended account keeps its sign-in until the session ends, so every server action
// that reads customer data or reaches a customer checks this first.
export const ACCOUNT_SUSPENDED_CODE = "account_suspended";
export const ACCOUNT_SUSPENDED_MESSAGE = "This account is suspended.";

/** True when this account has been suspended. */
export async function isAccountSuspended(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await client.from("profiles").select("is_suspended").eq("id", userId).maybeSingle();
  return !!data?.is_suspended;
}

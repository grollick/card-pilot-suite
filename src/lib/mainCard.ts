import { supabase } from "@/integrations/supabase/client";

/**
 * Saves setup values onto the account's main card, creating that card when the account has none.
 * An account can hold several cards, so the main one is found first rather than matched by owner.
 */
export async function saveMainCard(userId: string, values: Record<string, unknown>) {
  const { data: rows, error } = await supabase
    .from("cards")
    .select("id")
    .eq("user_id", userId)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) return { error };
  const existing = rows?.[0];
  if (existing) {
    const { error: updateError } = await supabase.from("cards").update(values as any).eq("id", existing.id);
    return { error: updateError };
  }
  const { error: insertError } = await supabase.from("cards").insert({ user_id: userId, is_primary: true, ...values } as any);
  return { error: insertError };
}

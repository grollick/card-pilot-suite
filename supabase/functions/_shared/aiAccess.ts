import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { tierAtLeast, tierName, tierOf, KEY_FOR_TIER, type PlanTier } from "./planTiers.ts";

/** Monthly AI requests included in each tier (-1 = unlimited). */
export const AI_MONTHLY_LIMITS: Record<PlanTier, number> = { free: 5, pro: 50, ultra: 500, agency: -1 };

export type AiDenial = { code: "PLAN_REQUIRED" | "AI_LIMIT_REACHED"; error: string };
export type AiAccess = { tier: PlanTier; denied: AiDenial | null };

function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

/** The account's plan as the server sees it (beta access included). Never taken from the request. */
export async function effectiveTier(userId: string): Promise<PlanTier> {
  const db = adminClient();
  const { data, error } = await db.rpc("get_effective_plan", { p_user_id: userId });
  if (!error && data && typeof (data as any).plan === "string") return tierOf((data as any).plan);
  const { data: profile } = await db.from("profiles").select("plan").eq("id", userId).maybeSingle();
  return tierOf(profile?.plan);
}

/**
 * Server-side gate for AI features: checks the plan a feature needs and,
 * unless countUsage is false, spends one request from the monthly AI allowance.
 */
export async function checkAiAccess(
  userId: string,
  opts: { minTier?: PlanTier; countUsage?: boolean } = {},
): Promise<AiAccess> {
  const tier = await effectiveTier(userId);
  if (opts.minTier && !tierAtLeast(KEY_FOR_TIER[tier], opts.minTier)) {
    return { tier, denied: { code: "PLAN_REQUIRED", error: `This tool is part of the ${tierName(KEY_FOR_TIER[opts.minTier])} plan and above.` } };
  }
  if (opts.countUsage === false) return { tier, denied: null };
  const limit = AI_MONTHLY_LIMITS[tier];
  const { data, error } = await adminClient().rpc("check_and_increment_ai_usage", { p_user_id: userId, p_limit: limit });
  if (error || !(data as any)?.allowed) {
    if (error) console.error("AI usage check failed", error.message);
    return { tier, denied: { code: "AI_LIMIT_REACHED", error: `You've used this month's AI requests (${limit}). They reset next month, or a bigger plan gives you more.` } };
  }
  return { tier, denied: null };
}

export function aiDeniedResponse(denied: AiDenial, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(denied), { status: 403, headers: { ...cors, "Content-Type": "application/json" } });
}

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { timingSafeEqual } from "node:crypto";
import { crossedWindow } from "../_shared/noBacklog.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Only the scheduler (its managed secret) or this project's own server code may run this.
  // The old schedule carried a fixed key that stopped matching, so every run was refused.
  const bearer = new TextEncoder().encode((req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""));
  const expected = new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "");
  const fromServer = expected.length > 0 && bearer.length === expected.length && timingSafeEqual(bearer, expected);
  if (!fromServer && authenticateCronRequest(req)) {
    console.warn("REFUSED_RUN: the caller's key did not match");
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get all enabled lead_idle rules
    const { data: rules, error: rulesErr } = await supabase
      .from("automation_rules")
      .select("*")
      .eq("trigger_type", "lead_idle")
      .eq("enabled", true);

    if (rulesErr) throw rulesErr;
    if (!rules || rules.length === 0) {
      return new Response(JSON.stringify({ message: "No idle rules", executed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let totalExecuted = 0;
    const now = Date.now();

    // Group rules by user
    const rulesByUser = new Map<string, typeof rules>();
    for (const rule of rules) {
      const arr = rulesByUser.get(rule.user_id) ?? [];
      arr.push(rule);
      rulesByUser.set(rule.user_id, arr);
    }

    for (const [userId, userRules] of rulesByUser) {
      // No backlog: a rule acts only on contacts that reached its idle mark in the last 24 hours.
      // Contacts that went idle earlier (while this check was down, or before the rule existed) are
      // left alone, and a contact gets the action once instead of again every day.
      for (const rule of userRules) {
        const requiredDays = Number((rule.trigger_config as any).idle_days ?? 7);
        const window = crossedWindow(requiredDays, now);
        const { data: idleLeads } = await supabase
          .from("leads")
          .select("id, name, last_activity_at")
          .eq("user_id", userId)
          .eq("status", "open")
          .gte("last_activity_at", window.from)
          .lte("last_activity_at", window.to)
          .limit(100);

        for (const lead of idleLeads ?? []) {

          // Call the run-automations function for this lead
          const res = await fetch(
            `${Deno.env.get("SUPABASE_URL")}/functions/v1/run-automations`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
              },
              body: JSON.stringify({
                userId,
                triggerType: "lead_idle",
                context: {
                  contactId: lead.id,
                  contactName: lead.name,
                },
              }),
            }
          );

          if (res.ok) {
            const result = await res.json();
            totalExecuted += result.executed ?? 0;
          }
        }
      }
    }

    return new Response(JSON.stringify({ executed: totalExecuted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

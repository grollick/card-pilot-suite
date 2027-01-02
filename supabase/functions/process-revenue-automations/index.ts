import { escapeHtml } from "../_shared/auth.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { automationRunProblem } from "../_shared/ownership.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { timingSafeEqual } from "node:crypto";
import { crossedWindow, dueInLastDay, lateCutoff } from "../_shared/noBacklog.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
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

    const now = new Date();
    let totalProcessed = 0;
    let totalScheduled = 0;

    // ═══════════════════════════════════════════
    // 1. Process scheduled automation_runs that are due
    // ═══════════════════════════════════════════
    // No backlog: a run more than 24 hours past its time is marked skipped, never carried out late.
    const { data: missedRuns } = await supabase
      .from("automation_runs")
      .update({ status: "skipped", executed_at: now.toISOString() })
      .eq("status", "scheduled")
      .lt("scheduled_for", lateCutoff(now.getTime()))
      .select("id");
    if (missedRuns?.length) console.log("Automation runs skipped as too old", missedRuns.length);

    const { data: dueRuns } = await supabase
      .from("automation_runs")
      .select("*, automation_rules(*)")
      .eq("status", "scheduled")
      .lte("scheduled_for", now.toISOString())
      .gte("scheduled_for", lateCutoff(now.getTime()))
      .limit(50);

    for (const run of dueRuns ?? []) {
      const rule = run.automation_rules;
      // Checked again row by row, so nothing older than a day can slip through.
      if (!dueInLastDay(run.scheduled_for, now.getTime())) {
        await supabase.from("automation_runs").update({ status: "skipped", executed_at: now.toISOString() }).eq("id", run.id);
        continue;
      }
      if (!rule || !rule.enabled) {
        await supabase
          .from("automation_runs")
          .update({ status: "skipped", executed_at: now.toISOString() })
          .eq("id", run.id);
        continue;
      }

      // Every record a run names must belong to the run's own account.
      const problem = await automationRunProblem(supabase, run);
      if (problem) {
        console.warn(`Run ${run.id} skipped: ${problem}`);
        await supabase
          .from("automation_runs")
          .update({ status: "skipped", executed_at: now.toISOString() })
          .eq("id", run.id);
        continue;
      }

      const config = rule.action_config as Record<string, any>;
      const meta = run.meta_data as Record<string, any>;
      const contactName = meta?.contact_name ?? "Customer";

      try {
        if (rule.action_type === "send_email" && config.template_id) {
          // Fetch template
          const { data: template } = await supabase
            .from("email_templates")
            .select("subject, body")
            .eq("id", config.template_id)
            .eq("user_id", run.user_id)
            .maybeSingle();

          if (template && meta?.contact_email) {
            // Replace template variables
            const vars: Record<string, string> = {
              "{{first_name}}": contactName.split(" ")[0],
              "{{name}}": contactName,
              "{{business_name}}": meta?.business_name ?? "",
              "{{service_name}}": meta?.service_name ?? "",
              "{{booking_link}}": meta?.booking_link ?? "",
              "{{promotion_text}}": meta?.promotion_text ?? "",
            };

            let subject = template.subject;
            let body = template.body;
            for (const [k, v] of Object.entries(vars)) {
              subject = subject.replaceAll(k, String(v).replace(/[\r\n<>]/g, " "));
              // Values come from customers and public forms: always escaped before they enter the HTML body.
              body = body.replaceAll(k, escapeHtml(v));
            }

            // Send via send-email function
            await supabase.functions.invoke("send-email", {
              body: {
                to: meta.contact_email,
                subject,
                html: body,
                email_type: rule.trigger_type,
                lead_id: run.contact_id,
              },
            });
          }
        }

        if (rule.action_type === "create_task" && run.contact_id) {
          const title = (config.title ?? "Follow up")
            .replace("{name}", contactName);

          await supabase.from("tasks").insert({
            user_id: run.user_id,
            lead_id: run.contact_id,
            title,
            type: config.type ?? "follow_up",
            priority: config.priority ?? "medium",
            due_date: new Date().toISOString().split("T")[0],
            status: "open",
            created_by_user_id: run.user_id,
            assigned_to_user_id: run.user_id,
          });
        }

        if (rule.action_type === "log_activity" && run.contact_id) {
          await supabase.from("contact_activities").insert({
            user_id: run.user_id,
            lead_id: run.contact_id,
            activity_type: config.activity_type ?? "automation",
            title: (config.title ?? "Automation triggered").replace("{name}", contactName),
            description: config.description ?? `Automation: ${rule.trigger_type}`,
            occurred_at: now.toISOString(),
          });
        }

        // Log activity for all successful runs
        if (run.contact_id) {
          await supabase.from("contact_activities").insert({
            user_id: run.user_id,
            lead_id: run.contact_id,
            activity_type: "automation_executed",
            title: `Auto: ${rule.trigger_type} → ${rule.action_type}`,
            description: meta?.description ?? null,
            occurred_at: now.toISOString(),
          });
        }

        await supabase
          .from("automation_runs")
          .update({ status: "executed", executed_at: now.toISOString() })
          .eq("id", run.id);

        totalProcessed++;
      } catch (err) {
        console.error(`Run ${run.id} failed:`, err);
        await supabase
          .from("automation_runs")
          .update({
            status: "failed",
            executed_at: now.toISOString(),
            meta_data: { ...meta, error: err.message },
          })
          .eq("id", run.id);
      }
    }

    // ═══════════════════════════════════════════
    // 2. Scan for rebooking reminders (completed bookings needing follow-up)
    // ═══════════════════════════════════════════
    const { data: rebookRules } = await supabase
      .from("automation_rules")
      .select("*")
      .eq("trigger_type", "customer_ready_to_rebook")
      .eq("enabled", true);

    for (const rule of rebookRules ?? []) {
      const triggerConfig = rule.trigger_config as Record<string, any>;
      const daysSince = triggerConfig.days_since_completed ?? 30;
      // No backlog: only bookings that reached the mark in the last 24 hours, never every older one.
      const rebookWindow = crossedWindow(Number(daysSince), now.getTime());

      const { data: eligibleBookings } = await supabase
        .from("bookings")
        .select("id, user_id, lead_id, customer_name, customer_email, service_id, booking_services(name)")
        .eq("user_id", rule.user_id)
        .eq("status", "completed")
        .gte("end_datetime", rebookWindow.from)
        .lte("end_datetime", rebookWindow.to)
        .not("lead_id", "is", null)
        .limit(20);

      for (const booking of eligibleBookings ?? []) {
        // Check if we already scheduled a run for this booking+rule
        const { count } = await supabase
          .from("automation_runs")
          .select("id", { count: "exact", head: true })
          .eq("automation_id", rule.id)
          .eq("booking_id", booking.id);

        if ((count ?? 0) > 0) continue;

        // Schedule the run
        await supabase.from("automation_runs").insert({
          automation_id: rule.id,
          user_id: rule.user_id,
          contact_id: booking.lead_id,
          booking_id: booking.id,
          status: "scheduled",
          scheduled_for: now.toISOString(),
          meta_data: {
            contact_name: booking.customer_name,
            contact_email: booking.customer_email,
            service_name: (booking.booking_services as any)?.name ?? "",
            description: `Rebooking reminder: ${daysSince} days since last service`,
          },
        });
        totalScheduled++;
      }
    }

    // ═══════════════════════════════════════════
    // 3. Scan for win-back campaigns (inactive contacts)
    // ═══════════════════════════════════════════
    const { data: winbackRules } = await supabase
      .from("automation_rules")
      .select("*")
      .eq("trigger_type", "contact_inactive")
      .eq("enabled", true);

    for (const rule of winbackRules ?? []) {
      const triggerConfig = rule.trigger_config as Record<string, any>;
      const inactiveDays = triggerConfig.inactive_days ?? 60;
      // No backlog: only contacts that reached the mark in the last 24 hours, never every older one.
      const quietWindow = crossedWindow(Number(inactiveDays), now.getTime());

      const { data: inactiveContacts } = await supabase
        .from("leads")
        .select("id, name, email, last_activity_at")
        .eq("user_id", rule.user_id)
        .eq("status", "open")
        .gte("last_activity_at", quietWindow.from)
        .lte("last_activity_at", quietWindow.to)
        .limit(20);

      for (const contact of inactiveContacts ?? []) {
        const { count } = await supabase
          .from("automation_runs")
          .select("id", { count: "exact", head: true })
          .eq("automation_id", rule.id)
          .eq("contact_id", contact.id)
          .in("status", ["scheduled", "executed"]);

        if ((count ?? 0) > 0) continue;

        await supabase.from("automation_runs").insert({
          automation_id: rule.id,
          user_id: rule.user_id,
          contact_id: contact.id,
          status: "scheduled",
          scheduled_for: now.toISOString(),
          meta_data: {
            contact_name: contact.name,
            contact_email: contact.email,
            description: `Win-back: ${inactiveDays} days inactive`,
          },
        });
        totalScheduled++;
      }
    }

    return new Response(
      JSON.stringify({ processed: totalProcessed, scheduled: totalScheduled }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("process-revenue-automations error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

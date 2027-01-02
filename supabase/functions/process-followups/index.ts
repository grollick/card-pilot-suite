import { escapeHtml } from "../_shared/auth.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { BUSINESS_CONTACT_EMAIL, customerReplyTo } from "../_shared/contact.ts";
import { REVIEW_TRIGGER } from "../_shared/reviewBooster.ts";
import { REMINDER_TRIGGER } from "../_shared/repeatBusiness.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { timingSafeEqual } from "node:crypto";
import { followupCutoff, followupDue, followupSkipReason } from "./due.ts";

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

    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const cutoff = followupCutoff(now);

    // No backlog: a follow-up more than 24 hours past its send time is marked skipped, never sent late.
    const { data: missed, error: missedErr } = await supabase
      .from("scheduled_followups")
      .update({ status: "skipped", sent_at: nowIso })
      .eq("status", "pending")
      .not("trigger_type", "in", `(${REVIEW_TRIGGER},${REMINDER_TRIGGER})`)
      .lt("send_at", cutoff)
      .select("id");
    if (missedErr) throw missedErr;
    const missedCount = missed?.length ?? 0;
    if (missedCount) console.log("Follow-ups skipped as too old to send", missedCount);

    // Fetch pending followups that are due
    const { data: followups, error: fetchErr } = await supabase
      .from("scheduled_followups")
      .select("*")
      .eq("status", "pending")
      // Review requests and service reminders have their own senders and rules; they are never sent from here.
      .not("trigger_type", "in", `(${REVIEW_TRIGGER},${REMINDER_TRIGGER})`)
      .lte("send_at", nowIso)
      .gte("send_at", cutoff)
      .order("send_at")
      .limit(50);

    if (fetchErr) throw fetchErr;
    if (!followups || followups.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0, missed: missedCount }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let sent = 0;
    let failed = 0;
    let skipped = 0;
    const skip = async (id: string, reason: string) => {
      console.log("Follow-up skipped", { id, reason });
      await supabase.from("scheduled_followups").update({ status: "skipped", sent_at: new Date().toISOString() }).eq("id", id);
      skipped++;
    };

    for (const followup of followups) {
      try {
        // Get card owner's profile for sender info
        const { data: profile } = await supabase
          .from("profiles")
          .select("name, company, email, handle, followup_enabled, followup_subject, followup_body, is_suspended, email_confirmed_at, is_demo")
          .eq("id", followup.user_id)
          .single();

        // Checked again row by row, so nothing older than a day can slip through.
        if (followupDue(followup.send_at, now) !== "send") { await skip(followup.id, "too_old"); continue; }

        // A suspended, unconfirmed or demo account does not email customers, and nobody who
        // unsubscribed, bounced or is a demo account is emailed.
        const recipient = (followup.recipient_email || "").trim().toLowerCase();
        const [{ data: blocked }, { data: demoRecipient }] = recipient
          ? await Promise.all([
              supabase.from("suppressed_emails").select("id").eq("email", recipient).limit(1),
              supabase.from("profiles").select("id").eq("email", recipient).eq("is_demo", true).limit(1),
            ])
          : [{ data: null }, { data: null }];
        const reason = followupSkipReason({
          proFound: !!profile, enabled: !!profile?.followup_enabled, proSuspended: !!profile?.is_suspended,
          proConfirmed: !!profile?.email_confirmed_at, proIsDemo: !!profile?.is_demo,
          email: recipient, recipientIsDemo: !!demoRecipient?.length, suppressed: !!blocked?.length,
        });
        if (!profile || reason) { await skip(followup.id, reason || "account"); continue; }

        // The contact must be the account's own.
        if (followup.lead_id) {
          const { data: ownLead } = await supabase
            .from("leads").select("id").eq("id", followup.lead_id).eq("user_id", followup.user_id).maybeSingle();
          if (!ownLead) {
            await supabase
              .from("scheduled_followups")
              .update({ status: "skipped", sent_at: new Date().toISOString() })
              .eq("id", followup.id);
            continue;
          }
        }

        // Get step-specific template if step_id exists, else fall back to profile defaults
        let subject = profile.followup_subject || "Thanks for connecting!";
        let body = profile.followup_body || "Thanks for reaching out!";
        let selectedVariantId = null;

        if (followup.step_id) {
          // A step, and the wording under it, must be the account's own.
          const { data: ownStep } = await supabase
            .from("followup_steps")
            .select("id")
            .eq("id", followup.step_id)
            .eq("user_id", followup.user_id)
            .maybeSingle();
          if (!ownStep) {
            await supabase
              .from("scheduled_followups")
              .update({ status: "skipped", sent_at: new Date().toISOString() })
              .eq("id", followup.id);
            continue;
          }
          // First try to get variants for A/B testing
          const { data: variants } = await supabase
            .from("followup_variants")
            .select("id, subject, body, weight")
            .eq("step_id", followup.step_id)
            .order("variant_key");

          if (variants && variants.length > 0) {
            // Weighted random selection
            const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);
            if (totalWeight > 0) {
              let random = Math.random() * totalWeight;
              
              for (const variant of variants) {
                random -= variant.weight;
                if (random <= 0) {
                  subject = variant.subject;
                  body = variant.body;
                  selectedVariantId = variant.id;
                  break;
                }
              }
            }
          } else {
            // Fall back to default step template if no variants
            const { data: step } = await supabase
              .from("followup_steps")
              .select("subject, body")
              .eq("id", followup.step_id)
              .single();
            if (step) {
              subject = step.subject;
              body = step.body;
            }
          }
        }

        // Replace template variables
        const recipientFirstName = (followup.recipient_name || "there").split(" ")[0];
        const variables: Record<string, string> = {
          "{{name}}": followup.recipient_name || "there",
          "{{first_name}}": recipientFirstName,
          "{{sender_name}}": profile.name || "Your contact",
          "{{sender_email}}": profile.email || "",
          "{{card_link}}": profile.handle ? `https://guzzl.pro/${profile.handle}` : "",
          "{{step_number}}": String(followup.step_number || 1),
        };

        // The template is plain text written by the pro: escape it so no markup reaches the customer's inbox.
        body = escapeHtml(body);

        for (const [key, value] of Object.entries(variables)) {
          subject = subject.replaceAll(key, String(value).replace(/[\r\n]/g, " "));
          // Values come from customers and public forms: always escaped before they enter the HTML body.
          body = body.replaceAll(key, escapeHtml(value));
        }

        // Convert body line breaks to HTML
        const htmlBody = body.replace(/\n/g, "<br>");

        const emailHtml = `
          <div style="max-width:520px;margin:0 auto;">
            <h2 style="color:#4361ee;margin:0 0 16px;">${escapeHtml(subject)}</h2>
            <div style="color:#374151;line-height:1.7;">
              ${htmlBody}
            </div>
            <p style="color:#374151;margin:24px 0 0;">
              — ${escapeHtml(profile.name || "")}
            </p>
          </div>
        `;

        // Sent from guzzl.pro's verified address with the pro's name; replies go to the pro.
        const senderName = (profile.company || profile.name || "").trim();
        const outcome = await sendManagedTemplateEmail(
          supabase as any,
          "pro-message",
          recipient,
          `followup-${followup.id}`,
          { subject, html: emailHtml, senderName: senderName || undefined },
          {
            fromName: senderName ? `${senderName.slice(0, 40)} via guzzl.pro` : undefined,
            replyTo: profile.email ? customerReplyTo(profile.email) : BUSINESS_CONTACT_EMAIL,
            proUserId: followup.user_id,
            metadata: { user_id: followup.user_id, email_type: "follow_up", followup_id: followup.id },
          },
        );

        if (outcome.status === "suppressed") {
          // The address bounced or the person unsubscribed: nothing is sent and nothing is retried.
          await supabase
            .from("scheduled_followups")
            .update({ status: "skipped", sent_at: new Date().toISOString() })
            .eq("id", followup.id);
          continue;
        }
        if (outcome.status === "failed") {
          console.error("Follow-up not sent", followup.id, outcome.error instanceof Error ? outcome.error.message : outcome.error);
          await supabase
            .from("scheduled_followups")
            .update({ status: "failed" })
            .eq("id", followup.id);
          failed++;
          continue;
        }

        // Mark as sent and record which variant was used
        await supabase
          .from("scheduled_followups")
          .update({ 
            status: "sent", 
            sent_at: new Date().toISOString(),
            variant_id: selectedVariantId 
          })
          .eq("id", followup.id);

        // Log activity on the lead
        if (followup.lead_id) {
          await supabase.from("contact_activities").insert({
            user_id: followup.user_id,
            lead_id: followup.lead_id,
            activity_type: "email",
            title: "Auto follow-up email sent",
            description: `Subject: ${subject} | To: ${followup.recipient_email}`,
            occurred_at: new Date().toISOString(),
          });
        }

        sent++;
      } catch (err) {
        console.error("Error processing followup", followup.id, err);
        await supabase
          .from("scheduled_followups")
          .update({ status: "failed" })
          .eq("id", followup.id);
        failed++;
      }
    }

    return new Response(
      JSON.stringify({ processed: followups.length, sent, failed, skipped, missed: missedCount }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("process-followups error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

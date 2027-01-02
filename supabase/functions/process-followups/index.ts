import { escapeHtml } from "../_shared/auth.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { BUSINESS_CONTACT_EMAIL, customerReplyTo } from "../_shared/contact.ts";
import { REVIEW_TRIGGER } from "../_shared/reviewBooster.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Auth guard: only allow calls with service role key (cron-only endpoint)
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  if (token !== Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) {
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

    // Fetch pending followups that are due
    const { data: followups, error: fetchErr } = await supabase
      .from("scheduled_followups")
      .select("*")
      .eq("status", "pending")
      // Review requests have their own sender and rules (review-booster); they are never sent from here.
      .neq("trigger_type", REVIEW_TRIGGER)
      .lte("send_at", new Date().toISOString())
      .limit(50);

    if (fetchErr) throw fetchErr;
    if (!followups || followups.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let sent = 0;
    let failed = 0;

    for (const followup of followups) {
      try {
        // Get card owner's profile for sender info
        const { data: profile } = await supabase
          .from("profiles")
          .select("name, company, email, handle, followup_enabled, followup_subject, followup_body, is_suspended, email_confirmed_at")
          .eq("id", followup.user_id)
          .single();

        // A suspended or unconfirmed account does not email customers.
        if (!profile || !profile.followup_enabled || !followup.recipient_email || profile.is_suspended || !profile.email_confirmed_at) {
          await supabase
            .from("scheduled_followups")
            .update({ status: "skipped", sent_at: new Date().toISOString() })
            .eq("id", followup.id);
          continue;
        }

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
          followup.recipient_email,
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
      JSON.stringify({ processed: followups.length, sent, failed }),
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

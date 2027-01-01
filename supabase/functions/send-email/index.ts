import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { cleanEmailHtml } from "./sanitize.ts";
import {
  isEmail, limitRefusal, limitsFor, MARKETING_EMAIL_CODE, MARKETING_EMAIL_MESSAGE, MARKETING_EMAIL_TYPES,
  NOT_A_CUSTOMER_CODE, NOT_A_CUSTOMER_MESSAGE, reachedOutFirst, recipientsOf, senderNameFor,
} from "./limits.ts";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { EmailAPIError } from "npm:@lovable.dev/email-js@0.17.0";
import { BUSINESS_CONTACT_EMAIL } from "../_shared/contact.ts";
import { EMAIL_UNCONFIRMED_CODE, EMAIL_UNCONFIRMED_MESSAGE } from "../_shared/emailConfirmed.ts";
import { ACCOUNT_SUSPENDED_CODE, ACCOUNT_SUSPENDED_MESSAGE } from "../_shared/accountStatus.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// One message to one person, sent from guzzl.pro's own verified address (notify.guzzl.pro).
// The caller never picks the sender: the server sets the name, the address and the reply address.
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ── Auth check: require authenticated user or service_role ──
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const isServiceRole = token === serviceRoleKey;
    let userId: string | undefined;
    if (!isServiceRole) {
      const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
      userId = claimsData?.claims?.sub as string | undefined;
      if (claimsError || !userId) return json({ error: "Unauthorized" }, 401);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Missing required fields: to, subject, html" }, 400);
    }
    // `from` in the request is ignored on purpose.
    const { to, subject, html, reply_to, email_type, lead_id } = body ?? {};

    if (!to || typeof subject !== "string" || !subject.trim() || typeof html !== "string" || !html) {
      return json({ error: "Missing required fields: to, subject, html" }, 400);
    }
    const recipients = recipientsOf(to);
    if (!recipients) return json({ error: "Enter a valid email address." }, 400);

    const emailType = typeof email_type === "string" && email_type.trim() ? email_type.trim().slice(0, 40) : "custom";
    if (MARKETING_EMAIL_TYPES.has(emailType)) {
      return json({ error: MARKETING_EMAIL_MESSAGE, code: MARKETING_EMAIL_CODE }, 422);
    }

    // ── HTML sanitization: keep plain formatting only (allow-list of tags, attributes and link types) ──
    const sanitizedHtml = cleanEmailHtml(html);
    if (!sanitizedHtml.trim()) return json({ error: "The email has no content to send." }, 400);

    const svcClient = createClient(supabaseUrl, serviceRoleKey);
    let fromName: string | undefined;
    let replyTo: string = isEmail(reply_to) ? reply_to.trim() : BUSINESS_CONTACT_EMAIL;
    let senderLabel: string | undefined;
    const firstContact = new Set<string>();

    if (userId) {
      const { data: profile } = await svcClient
        .from("profiles")
        .select("name, company, email, email_confirmed_at, is_suspended")
        .eq("id", userId)
        .maybeSingle();
      if (!profile) return json({ error: "Unauthorized" }, 401);
      if (profile.is_suspended) return json({ error: ACCOUNT_SUSPENDED_MESSAGE, code: ACCOUNT_SUSPENDED_CODE }, 403);
      if (!profile.email_confirmed_at) return json({ error: EMAIL_UNCONFIRMED_MESSAGE, code: EMAIL_UNCONFIRMED_CODE }, 403);

      // Admins can email anyone; everyone else only their own contacts who got in touch first.
      const { data: adminRole } = await svcClient
        .from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle();

      if (!adminRole) {
        for (const recipient of recipients) {
          const { data: matches } = await svcClient
            .from("leads").select("id, source, from_customer").eq("user_id", userId)
            .ilike("email", recipient.replace(/([%_\\])/g, "\\$1")).limit(50);
          if (!matches?.length) return json({ error: "Recipient not found in your contacts" }, 403);
          // A typed-in contact is not enough: the person must have reached out first (the server records that).
          if (!matches.some(reachedOutFirst)) return json({ error: NOT_A_CUSTOMER_MESSAGE, code: NOT_A_CUSTOMER_CODE }, 403);
        }
      }

      // ── Limits: per hour, per day, and how many people this account emails for the first time in a day ──
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const mine = () =>
        svcClient.from("email_send_log").select("id", { count: "exact", head: true })
          .eq("metadata->>user_id", userId).in("status", ["sent", "suppressed"]);
      const [hour, day, fresh, earlier] = await Promise.all([
        mine().gte("created_at", hourAgo),
        mine().gte("created_at", dayAgo),
        mine().gte("created_at", dayAgo).eq("metadata->>first_contact", "true"),
        svcClient.from("email_send_log").select("recipient_email")
          .eq("metadata->>user_id", userId).in("status", ["sent", "suppressed"]).in("recipient_email", recipients).limit(1000),
      ]);
      if (hour.error || day.error || fresh.error || earlier.error) throw new Error("Could not read the sending history");
      const known = new Set((earlier.data ?? []).map((r: { recipient_email: string }) => r.recipient_email.toLowerCase()));
      for (const r of recipients) if (!known.has(r)) firstContact.add(r);

      const refusal = limitRefusal(
        limitsFor(!!adminRole),
        { sentLastHour: hour.count ?? 0, sentLastDay: day.count ?? 0, newRecipientsLastDay: fresh.count ?? 0 },
        { recipients: recipients.length, newRecipients: firstContact.size },
      );
      if (refusal) return json({ error: refusal }, 429);

      // A pro's email shows their name, comes from guzzl.pro's address, and replies go to the pro.
      fromName = senderNameFor(profile);
      senderLabel = (profile.company || profile.name || "").trim() || undefined;
      replyTo = isEmail(profile.email) ? profile.email.trim() : BUSINESS_CONTACT_EMAIL;
    }

    const cleanSubject = subject.replace(/[\r\n]+/g, " ").trim().slice(0, 200);
    const results: { to: string; status: string }[] = [];
    for (const recipient of recipients) {
      const outcome = await sendManagedTemplateEmail(
        svcClient as any,
        "pro-message",
        recipient,
        crypto.randomUUID(),
        { subject: cleanSubject, html: sanitizedHtml, senderName: senderLabel },
        {
          replyTo,
          fromName,
          proUserId: userId || null,
          metadata: {
            email_type: emailType,
            ...(userId ? { user_id: userId, first_contact: firstContact.has(recipient) } : { system: true }),
          },
        },
      );
      if (outcome.status === "failed") {
        const error = outcome.error;
        console.error("send-email: provider refused", error instanceof EmailAPIError ? { code: error.code, status: error.status } : String(error));
        if (error instanceof EmailAPIError && error.status === 429) {
          return json({ error: "Too many emails are going out right now. Please try again in a few minutes." }, 429);
        }
        throw error instanceof Error ? error : new Error(String(error));
      }
      results.push({ to: recipient, status: outcome.status });
    }

    const delivered = results.filter((r) => r.status === "sent");
    if (delivered.length === 0) {
      // The address bounced before, or the person unsubscribed: nothing was sent, and that is not an error to retry.
      return json({ error: "This address can't receive email from guzzl.pro (it bounced or unsubscribed), so nothing was sent.", code: "recipient_suppressed", results }, 409);
    }

    // Optionally log activity if lead_id is provided
    if (typeof lead_id === "string" && lead_id && userId) {
      const { data: ownedLead } = await svcClient
        .from("leads").select("id").eq("id", lead_id).eq("user_id", userId).maybeSingle();
      if (ownedLead) await svcClient.from("contact_activities").insert({
        user_id: userId,
        lead_id,
        activity_type: "email",
        title: `Email sent: ${cleanSubject}`,
        description: `Type: ${emailType} | To: ${delivered.map((r) => r.to).join(", ")}`,
        occurred_at: new Date().toISOString(),
      });
    }

    return json({ success: true, id: null, results });
  } catch (err) {
    console.error("send-email error:", err instanceof Error ? err.message : err);

    // Log to system_events
    try {
      const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      await svc.from("system_events").insert({
        event_type: "email_failure",
        severity: "error",
        message: (err as Error)?.message ?? "Email send failed",
        meta_data: { function: "send-email" },
      });
    } catch (_) { /* best effort */ }

    return json({ error: "Email send failed" }, 500);
  }
});

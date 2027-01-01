import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { BUSINESS_CONTACT_EMAIL, customerReplyTo } from "../_shared/contact.ts";
import { isEmailUnconfirmed } from "../_shared/emailConfirmed.ts";
import { isAccountSuspended } from "../_shared/accountStatus.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Authenticate caller: must be service-role (from DB trigger) or authenticated user
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    let callerUserId: string | null = null;
    let isServiceRole = false;

    if (token === serviceKey) {
      // Called from DB trigger (notify_review_request uses service-role key)
      isServiceRole = true;
    } else if (token) {
      // Validate as user JWT
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
      if (claimsErr || !claims?.claims?.sub) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      callerUserId = claims.claims.sub as string;
    } else {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { booking_id } = await req.json();
    if (!booking_id || typeof booking_id !== "string") {
      return new Response(JSON.stringify({ error: "booking_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceKey);

    // Fetch the booking with service info
    const { data: booking, error: bErr } = await supabase
      .from("bookings")
      .select("id, customer_name, customer_email, user_id, service_id, lead_id, booking_services(name)")
      .eq("id", booking_id)
      .single();

    if (bErr || !booking) {
      return new Response(JSON.stringify({ error: "Booking not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If called by an authenticated user, verify they own the booking
    if (!isServiceRole && callerUserId && booking.user_id !== callerUserId) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // A suspended or unconfirmed account does not email customers.
    if (await isAccountSuspended(supabase as any, booking.user_id) || await isEmailUnconfirmed(supabase as any, booking.user_id)) {
      return new Response(JSON.stringify({ skipped: true, reason: "Account cannot send email" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // One review request per booking, ever.
    const { count: alreadySent } = await supabase
      .from("email_send_log")
      .select("id", { count: "exact", head: true })
      .eq("template_name", "review-request")
      .eq("metadata->>booking_id", booking.id)
      .in("status", ["sent", "suppressed"]);
    if ((alreadySent ?? 0) > 0) {
      return new Response(JSON.stringify({ skipped: true, reason: "Already sent for this booking" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limit: max 10 review requests per account per hour
    const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabase
      .from("email_send_log")
      .select("id", { count: "exact", head: true })
      .eq("template_name", "review-request")
      .eq("metadata->>user_id", booking.user_id)
      .gte("created_at", oneHourAgo);

    if ((count ?? 0) >= 10) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!booking.customer_email) {
      return new Response(JSON.stringify({ skipped: true, reason: "No customer email" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get the card owner's profile for branding
    const { data: profile } = await supabase
      .from("profiles")
      .select("name, handle, company, email")
      .eq("id", booking.user_id)
      .single();

    const ownerName = (profile?.company || profile?.name || "").trim();
    const serviceName = (booking as any).booking_services?.name || "";

    // Sent from guzzl.pro's verified address with the pro's name; replies go to the pro.
    const outcome = await sendManagedTemplateEmail(
      supabase as any,
      "review-request",
      booking.customer_email,
      `review-request-${booking.id}`,
      {
        customerName: (booking.customer_name || "").split(" ")[0] || undefined,
        providerName: ownerName || undefined,
        serviceName: serviceName || undefined,
        handle: profile?.handle || undefined,
      },
      {
        fromName: ownerName ? `${ownerName.slice(0, 40)} via guzzl.pro` : undefined,
        replyTo: profile?.email ? customerReplyTo(profile.email) : BUSINESS_CONTACT_EMAIL,
        proUserId: booking.user_id,
        metadata: { user_id: booking.user_id, booking_id: booking.id, email_type: "review_request" },
      },
    );

    if (outcome.status === "suppressed") {
      return new Response(JSON.stringify({ skipped: true, reason: "This address cannot receive email" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (outcome.status === "failed") {
      console.error("Review request not sent:", outcome.error instanceof Error ? outcome.error.message : outcome.error);
      return new Response(JSON.stringify({ error: "Failed to send email" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log activity if there's a linked lead
    if (booking.lead_id) {
      await supabase.from("contact_activities").insert({
        user_id: booking.user_id,
        lead_id: booking.lead_id,
        activity_type: "email",
        title: "Review request sent",
        description: `Automatic review request sent after ${serviceName || "the appointment"} was completed.`,
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

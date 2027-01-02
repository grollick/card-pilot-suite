import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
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

    // Review requests are now queued by the database when a booking or job is marked completed and sent
    // by the review booster (_shared/reviewRequests.ts) after the pro's chosen delay, under one set of
    // rules: paid plans only, once per customer in 90 days, never to an unsubscribed address. Nothing is
    // sent from here any more, so a request can never go out twice or around those rules.
    return new Response(JSON.stringify({ skipped: true, reason: "Review requests are sent by the review booster" }), {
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

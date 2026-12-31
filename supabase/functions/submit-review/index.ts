import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { user_id, reviewer_name, reviewer_email, rating, review_text, lead_id, source } = await req.json();

    // Validate required fields
    if (!user_id || typeof user_id !== "string") {
      return new Response(JSON.stringify({ error: "user_id is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!reviewer_name || typeof reviewer_name !== "string" || reviewer_name.trim().length === 0) {
      return new Response(JSON.stringify({ error: "reviewer_name is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (typeof rating !== "number" || rating < 1 || rating > 5 || !Number.isInteger(rating)) {
      return new Response(JSON.stringify({ error: "rating must be an integer 1-5" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const safeName = String(reviewer_name).trim().slice(0, 100);
    const safeEmail = reviewer_email ? String(reviewer_email).trim().slice(0, 255).toLowerCase() : null;
    const safeText = review_text ? String(review_text).trim().slice(0, 2000) : null;
    const safeSource = source ? String(source).slice(0, 50) : "card_page";

    // Validate email format if provided
    if (safeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
      return new Response(JSON.stringify({ error: "Invalid email format" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Reviews are only accepted for businesses with a card the public can see.
    const isUuid = (v: unknown): v is string =>
      typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
    const { data: profile } = isUuid(user_id)
      ? await supabase.rpc("account_has_public_card", { p_user_id: user_id }).then((r: { data: unknown }) => ({ data: r.data === true ? { user_id } : null }))
      : { data: null };

    // A pro filling in their own review form is saved, but never counts as a customer review.
    const callerJwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: caller } = callerJwt.split(".").length === 3
      ? await supabase.auth.getUser(callerJwt).catch(() => ({ data: { user: null } }))
      : { data: { user: null } };
    const fromCustomer = caller?.user?.id !== user_id;

    // A contact reference is only kept when it really belongs to this business (it comes from a review-request link).
    let verifiedLeadId: string | null = null;
    if (profile && isUuid(lead_id)) {
      const { data: ownLead } = await supabase.from("leads").select("id").eq("id", lead_id).eq("user_id", user_id).maybeSingle();
      verifiedLeadId = ownLead?.id ?? null;
    }

    if (!profile) {
      return new Response(JSON.stringify({ error: "Business not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limit: max 3 reviews per email per business per day (if email provided)
    if (safeEmail) {
      const oneDayAgo = new Date(Date.now() - 86400_000).toISOString();
      const { count } = await supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user_id)
        .eq("reviewer_email", safeEmail)
        .gte("created_at", oneDayAgo);

      if ((count ?? 0) >= 3) {
        return new Response(JSON.stringify({ error: "You have already submitted reviews recently" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Rate limit by IP: max 10 reviews per IP per hour
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    let ipHash: string | null = null;
    if (clientIp && clientIp !== "unknown") {
      const encoder = new TextEncoder();
      const data = encoder.encode(clientIp + "guzzl-review-salt");
      const hash = await crypto.subtle.digest("SHA-256", data);
      ipHash = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16);

      const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
      const { count } = await supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("ip_hash", ipHash)
        .gte("created_at", oneHourAgo);

      if ((count ?? 0) >= 10) {
        return new Response(JSON.stringify({ error: "Too many reviews submitted. Please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Insert review (always starts as not public - requires moderation)
    const { data: review, error: insertErr } = await supabase
      .from("reviews")
      .insert({
        user_id,
        reviewer_name: safeName,
        reviewer_email: safeEmail,
        rating,
        review_text: safeText,
        lead_id: verifiedLeadId,
        source: safeSource,
        is_public: false,
        reported: false,
        ip_hash: ipHash,
        from_customer: fromCustomer,
      })
      .select()
      .single();

    if (insertErr) {
      console.error("Review insert error:", insertErr);
      return new Response(JSON.stringify({ error: "Internal server error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log CRM activity only for a verified contact reference, never from a visitor-typed email.
    if (verifiedLeadId) {
      await supabase.from("contact_activities").insert({
        user_id,
        lead_id: verifiedLeadId,
        activity_type: "review_submitted",
        title: `Review submitted (${rating}★)`,
        description: safeText || null,
      });
    }

    return new Response(JSON.stringify({ success: true, id: review.id }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("submit-review error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

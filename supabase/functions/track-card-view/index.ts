import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { publicIp } from "./ip.ts";
import { cleanVisitorMeta } from "./meta.ts";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";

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
    const body = await req.json();
    const handle = body?.handle;
    // Only the known visitor details are kept; anything else in the request is dropped.
    const meta = cleanVisitorMeta(body?.meta);

    if (!handle || typeof handle !== "string" || handle.length > 100) {
      return new Response(
        JSON.stringify({ error: "Missing handle" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Resolve user_id server-side from handle — never trust client-supplied user_id
    const supabaseLookup = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const { data: profile } = await supabaseLookup
      .from("profiles")
      .select("id")
      .eq("handle", handle)
      .single();

    if (!profile?.id) {
      return new Response(
        JSON.stringify({ error: "Invalid handle" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const user_id = profile.id;

    // Only a published card is tracked and can notify its owner.
    const { data: publishedCard } = await supabaseLookup.rpc("account_has_public_card", { p_user_id: user_id });
    if (!publishedCard) {
      return new Response(
        JSON.stringify({ success: true, tracked: false }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse device info from user agent
    const ua = (meta.user_agent || "").toLowerCase();
    let device_type = "Desktop";
    let os = "Unknown";
    let browser = "Unknown";

    if (/iphone/i.test(ua)) { device_type = "Mobile"; os = "iOS"; }
    else if (/ipad/i.test(ua)) { device_type = "Tablet"; os = "iOS"; }
    else if (/android/i.test(ua)) {
      device_type = /mobile/i.test(ua) ? "Mobile" : "Tablet";
      os = "Android";
    } else if (/macintosh/i.test(ua)) { os = "macOS"; }
    else if (/windows/i.test(ua)) { os = "Windows"; }
    else if (/linux/i.test(ua)) { os = "Linux"; }

    if (/chrome/i.test(ua) && !/edg/i.test(ua)) browser = "Chrome";
    else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = "Safari";
    else if (/firefox/i.test(ua)) browser = "Firefox";
    else if (/edg/i.test(ua)) browser = "Edge";

    // IP-based geolocation (best-effort)
    const forwarded = req.headers.get("x-forwarded-for");
    // Only a well-formed public IP address is ever used for the location lookup.
    const ip = publicIp(forwarded?.split(",")[0]) ?? "unknown";
    let city = "Unknown";
    let region = "Unknown";
    let country = "Unknown";

    if (ip !== "unknown") {
      try {
        const geoRes = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
          signal: AbortSignal.timeout(2000),
        });
        if (geoRes.ok) {
          const geo = await geoRes.json();
          city = geo.city || "Unknown";
          region = geo.region || "Unknown";
          country = geo.country_name || "Unknown";
        }
      } catch {
        // Geo lookup failed — continue without it
      }
    }

    const enrichedMeta = {
      ...meta,
      device_type,
      os,
      browser,
      city,
      region,
      country,
      ip_hash: ip !== "unknown" ? await hashIP(ip) : null,
    };

    const supabase = supabaseLookup;

    // Check if this visitor has been seen before (returning visitor detection)
    let isReturning = false;
    let previousVisitCount = 0;
    if (enrichedMeta.ip_hash) {
      const { count } = await supabase
        .from("analytics_events")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user_id)
        .eq("event_type", "card_view")
        .containedBy("meta_json", {})  // can't filter by jsonb field easily, so we query all and filter
      
      // Query previous views with same ip_hash using textSearch workaround
      const { data: prevViews } = await supabase
        .from("analytics_events")
        .select("id")
        .eq("user_id", user_id)
        .eq("event_type", "card_view");

      previousVisitCount = (prevViews ?? []).length;
      // We'll check after insert if there were previous ones with same hash
    }

    // Insert the analytics event
    const { error: insertError } = await supabase
      .from("analytics_events")
      .insert({
        user_id,
        handle,
        event_type: "card_view",
        meta_json: enrichedMeta,
      });

    if (insertError) {
      console.error("Insert error:", insertError);
      throw insertError;
    }

    // Check returning status after insert by looking for matching ip_hash
    if (enrichedMeta.ip_hash) {
      const { data: matchingViews } = await supabase
        .from("analytics_events")
        .select("id")
        .eq("user_id", user_id)
        .eq("event_type", "card_view")
        .filter("meta_json->>ip_hash", "eq", enrichedMeta.ip_hash);
      
      isReturning = (matchingViews?.length ?? 0) > 1;
    }

    // Send email notification to card owner (fire-and-forget)
    sendViewNotification(supabase, user_id, enrichedMeta, isReturning).catch(e =>
      console.error("Notification error:", e)
    );

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("track-card-view error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function hashIP(ip: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(ip + "guzzl-pro-salt");
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

async function sendViewNotification(
  supabase: any,
  cardOwnerId: string,
  meta: Record<string, any>,
  isReturning: boolean
) {
  // Get owner profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, name")
    .eq("id", cardOwnerId)
    .single();

  if (!profile?.email) return;

  // Rate-limit: don't send more than 1 email per 15 minutes per owner
  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("analytics_events")
    .select("*", { count: "exact", head: true })
    .eq("user_id", cardOwnerId)
    .eq("event_type", "card_view")
    .gte("created_at", fifteenMinAgo);

  // Only send if this is the first view in 15 min window
  if ((count ?? 0) > 1) return;

  const location = [meta.city, meta.region, meta.country]
    .filter(v => v && v !== "Unknown")
    .join(", ") || "Unknown location";

  // The quarter-hour window in the key means a repeat within it is never sent twice.
  const outcome = await sendManagedTemplateEmail(
    supabase,
    "card-view-alert",
    profile.email,
    `card-view-${cardOwnerId}-${Math.floor(Date.now() / (15 * 60 * 1000))}`,
    {
      name: (profile.name || "").split(" ")[0] || undefined,
      returning: isReturning,
      device: `${String(meta.device_type)} · ${String(meta.os)}`,
      browser: String(meta.browser),
      location,
      time: `${new Date().toLocaleString("en-US", { timeZone: "UTC" })} UTC`,
      source: meta.referrer ? String(meta.referrer).slice(0, 200) : undefined,
    },
    { metadata: { user_id: cardOwnerId, email_type: "card_view_alert" } },
  );
  if (outcome.status === "failed") {
    console.error("Card view alert not sent:", outcome.error instanceof Error ? outcome.error.message : outcome.error);
  }
}

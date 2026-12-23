import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { confirmUrl, LINK_VALID_HOURS, linkUsable, resendWaitSeconds } from "./logic.ts";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SendSchema = z.object({ action: z.literal("send") }).strict();
const ConfirmSchema = z.object({ action: z.literal("confirm"), token: z.string().regex(/^[0-9a-f]{64}$/) }).strict();
const BAD_LINK = "This link has expired or was already used. Open your dashboard and tap Resend for a new one.";

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function newToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "Invalid request" }, 400);
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Missing server configuration");
    const client = createClient(url, serviceKey);

    // ── Signed-in pro asks for the link. It only ever goes to the address on their own account. ──
    if (body.action === "send") {
      if (!SendSchema.safeParse(body).success) return json({ error: "Invalid request" }, 400);
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: authData } = jwt ? await client.auth.getUser(jwt) : { data: { user: null } };
      const user = authData?.user;
      const accountEmail = user?.email?.trim();
      if (!user || !accountEmail) return json({ error: "Please sign in again." }, 401);

      const { data: profile } = await client.from("profiles").select("email_confirmed_at,name").eq("id", user.id).maybeSingle();
      if (!profile) return json({ error: "Account not found" }, 404);
      if (profile.email_confirmed_at) return json({ confirmed: true, sent: false });

      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: recent } = await client.from("email_confirmation_tokens")
        .select("created_at").eq("user_id", user.id).gte("created_at", since)
        .order("created_at", { ascending: false }).limit(20);
      const wait = resendWaitSeconds((recent ?? []).map((r: { created_at: string }) => r.created_at), Date.now());
      if (wait > 0) {
        return json({ error: "Please wait a little before asking for another email.", code: "too_soon", retryAfterSeconds: wait }, 429);
      }

      const token = newToken();
      const { data: row, error: insertError } = await client.from("email_confirmation_tokens").insert({
        user_id: user.id,
        email: accountEmail.toLowerCase(),
        token_hash: await sha256Hex(token),
        expires_at: new Date(Date.now() + LINK_VALID_HOURS * 60 * 60 * 1000).toISOString(),
      }).select("id").single();
      if (insertError || !row) throw new Error("Could not create the confirmation link");

      const outcome = await sendManagedTemplateEmail(
        client, "confirm-email", accountEmail, `confirm-email-${row.id}`,
        { name: profile.name || "", confirmUrl: confirmUrl(token), validHours: LINK_VALID_HOURS },
        { essential: true },
      );
      if (outcome.status !== "sent") {
        return json({ error: "We couldn't send the email. Please try again in a minute.", code: "send_failed" }, 502);
      }
      return json({ confirmed: false, sent: true });
    }

    // ── Anyone holding the link from the email confirms that address. ──
    if (body.action === "confirm") {
      const parsed = ConfirmSchema.safeParse(body);
      if (!parsed.success) return json({ error: BAD_LINK, code: "bad_link" }, 400);
      const { data: link } = await client.from("email_confirmation_tokens")
        .select("id,user_id,email,expires_at,used_at").eq("token_hash", await sha256Hex(parsed.data.token)).maybeSingle();
      if (!link) return json({ error: BAD_LINK, code: "bad_link" }, 400);

      const { data: profile } = await client.from("profiles").select("email_confirmed_at").eq("id", link.user_id).maybeSingle();
      // Opening the same link twice is fine once the address is confirmed.
      if (profile?.email_confirmed_at && link.used_at) return json({ confirmed: true });

      const { data: account } = await client.auth.admin.getUserById(link.user_id);
      if (!profile || !linkUsable(link, Date.now(), account?.user?.email)) return json({ error: BAD_LINK, code: "bad_link" }, 400);

      const now = new Date().toISOString();
      const { error: updateError } = await client.from("profiles")
        .update({ email_confirmed_at: profile.email_confirmed_at ?? now }).eq("id", link.user_id);
      if (updateError) throw new Error("Could not confirm the address");
      await client.from("email_confirmation_tokens").update({ used_at: now }).eq("user_id", link.user_id).is("used_at", null);
      return json({ confirmed: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("email-confirmation failed", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});

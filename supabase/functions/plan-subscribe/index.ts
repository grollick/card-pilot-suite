import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { getUserId } from "../_shared/auth.ts";
import { getPaypalProduct, paypalConfirms, recordRefusal, RECORD_ERRORS, type PaypalProductConfig } from "../_shared/paypalPlans.ts";
import { tierName } from "../_shared/planTiers.ts";
import { trackSubscriptionStarted } from "../_shared/heycatchAnalytics.ts";
import { ADMIN_ALERT_FALLBACK_TO_ACCOUNT_EMAIL, adminAlertRecipients } from "../_shared/adminAlerts.ts";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { isActiveAdmin } from "../_shared/adminAccess.ts";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("record"), product: z.string().max(20), subscription_id: z.string().max(60) }),
  z.object({ action: z.literal("status") }),
  z.object({ action: z.literal("admin_confirm"), id: z.string().uuid() }),
  z.object({ action: z.literal("admin_reject"), id: z.string().uuid(), note: z.string().max(500).optional() }),
  z.object({ action: z.literal("admin_end"), id: z.string().uuid(), note: z.string().max(500).optional() }),
]);

async function spotsLeft(db: SupabaseClient): Promise<number> {
  const { data } = await db.rpc("founders_spots_left");
  return typeof data === "number" ? data : 0;
}

async function isAdmin(db: SupabaseClient, userId: string): Promise<boolean> {
  // A suspended admin keeps their sign-in, so the role alone is not enough.
  return isActiveAdmin(db, userId, ["admin", "founder"]);
}

async function sendEmail(db: SupabaseClient, templateName: string, recipientEmail: string, idempotencyKey: string, templateData: Record<string, unknown>) {
  if (!recipientEmail) return;
  const outcome = await sendManagedTemplateEmail(db, templateName, recipientEmail, idempotencyKey, templateData);
  if (outcome.status === "failed") console.error("plan-subscribe email failed", templateName, outcome.error);
}

async function userEmail(db: SupabaseClient, userId: string): Promise<{ email: string | null; name: string | null }> {
  const { data } = await db.from("profiles").select("email,name").eq("id", userId).maybeSingle();
  let email = data?.email?.trim() || null;
  if (!email) {
    const { data: u } = await db.auth.admin.getUserById(userId);
    email = u.user?.email ?? null;
  }
  return { email, name: data?.name ?? null };
}

async function notifyAdmins(db: SupabaseClient, row: Record<string, any>, cfg: PaypalProductConfig) {
  const { data: roles } = await db.from("user_roles").select("user_id").in("role", ["admin", "founder"]);
  const ids = [...new Set((roles ?? []).map((r) => r.user_id))];
  const who = await userEmail(db, row.user_id);
  const accounts: { id: string; email: string | null }[] = [];
  if (ADMIN_ALERT_FALLBACK_TO_ACCOUNT_EMAIL) {
    for (const id of ids) accounts.push({ id, email: (await userEmail(db, id)).email });
  }
  for (const to of adminAlertRecipients(accounts)) {
    await sendEmail(db, "plan-subscription-admin", to.email, `plan-sub-admin-${row.id}-${to.keyPart}`, {
      accountName: who.name, accountEmail: who.email, planName: tierName(cfg.planKey),
      price: `$${cfg.priceUsd}`, subscriptionId: row.paypal_subscription_id, status: row.status,
    });
  }
}

/** Asks PayPal about the subscription when API secrets exist. Returns null when it cannot check. */
async function checkWithPaypal(subscriptionId: string): Promise<{ status?: string; plan_id?: string; custom_id?: string } | null> {
  const id = Deno.env.get("PAYPAL_API_CLIENT_ID");
  const secret = Deno.env.get("PAYPAL_API_SECRET");
  if (!id || !secret) return null;
  try {
    const tok = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
      method: "POST",
      headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!tok.ok) return null;
    const { access_token } = await tok.json();
    const res = await fetch(`https://api-m.paypal.com/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!res.ok) return null;
    const sub = await res.json();
    return { status: sub.status, plan_id: sub.plan_id, custom_id: sub.custom_id };
  } catch (e) {
    console.error("PayPal check failed", e);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const userId = await getUserId(req);
    if (!userId) return json(401, { error: "Please sign in again." });

    let raw: unknown;
    try { raw = await req.json(); } catch { return json(400, { error: "Bad request" }); }
    const parsed = Body.safeParse(raw);
    if (!parsed.success) return json(400, { error: "Bad request", fields: parsed.error.flatten().fieldErrors });
    const body = parsed.data;

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (body.action === "status") {
      const { data } = await db.from("plan_subscriptions").select("*").eq("user_id", userId)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      return json(200, { subscription: data ?? null, founders_spots_left: await spotsLeft(db) });
    }

    if (body.action === "record") {
      const subscriptionId = body.subscription_id.trim();
      const [{ data: existingId }, { data: open }, spots] = await Promise.all([
        db.from("plan_subscriptions").select("id").eq("paypal_subscription_id", subscriptionId).maybeSingle(),
        db.from("plan_subscriptions").select("id").eq("user_id", userId).in("status", ["pending", "active"]).limit(1),
        spotsLeft(db),
      ]);
      const refusal = recordRefusal({
        product: body.product, subscriptionId, idAlreadySaved: !!existingId,
        hasOpenSubscription: !!open?.length, foundersSpotsLeft: spots,
      });
      if (refusal) return json(409, { error: refusal });
      const cfg = getPaypalProduct(body.product)!;

      const { data: profile } = await db.from("profiles").select("plan").eq("id", userId).maybeSingle();
      const { data: row, error } = await db.from("plan_subscriptions").insert({
        user_id: userId, product: cfg.product, plan_key: cfg.planKey, paypal_subscription_id: subscriptionId,
        paypal_plan_id: cfg.paypalPlanId, price_usd: cfg.priceUsd, status: "pending", previous_plan: profile?.plan ?? null,
      }).select("*").single();
      if (error || !row) {
        if (error?.code === "23505") {
          const msg = error.message.includes("one_open_per_user") ? RECORD_ERRORS.hasPlan : RECORD_ERRORS.duplicateId;
          return json(409, { error: msg });
        }
        console.error("record insert failed", error);
        return json(500, { error: "Couldn't save your subscription." });
      }

      // Founders race guard: if this insert pushed the count past the cap, undo it.
      if (cfg.product === "founders") {
        const { count } = await db.from("plan_subscriptions").select("id", { count: "exact", head: true })
          .eq("product", "founders").in("status", ["pending", "active"]).lte("created_at", row.created_at);
        if ((count ?? 0) > 25) {
          await db.from("plan_subscriptions").update({ status: "rejected", ended_at: new Date().toISOString(), admin_note: "Founders sold out at save time" }).eq("id", row.id);
          return json(409, { error: RECORD_ERRORS.foundersSoldOut, subscription_id: subscriptionId });
        }
      }

      let saved = row;
      const paypal = await checkWithPaypal(subscriptionId);
      // Auto-activate only when PayPal confirms the plan AND that this account started the subscription;
      // anything else stays pending for an admin to check.
      if (paypalConfirms(cfg, paypal) && paypal?.custom_id === userId) {
        const now = new Date().toISOString();
        const { data: upd } = await db.from("plan_subscriptions")
          .update({ status: "active", verified: true, activated_at: now }).eq("id", row.id).select("*").single();
        await db.from("profiles").update({ plan: cfg.planKey }).eq("id", userId);
        if (upd) {
          saved = upd;
          const who = await userEmail(db, userId);
          await trackSubscriptionStarted({
            userId, planKey: cfg.planKey, product: cfg.product, priceUsd: cfg.priceUsd,
            email: who.email, name: who.name,
          });
        }
      }
      await notifyAdmins(db, saved, cfg);
      return json(200, { subscription: saved });
    }

    // Admin actions
    if (!(await isAdmin(db, userId))) return json(403, { error: "Only admins can do that." });
    const { data: sub } = await db.from("plan_subscriptions").select("*").eq("id", body.id).maybeSingle();
    if (!sub) return json(404, { error: "Subscription not found." });
    const now = new Date().toISOString();

    if (body.action === "admin_confirm") {
      if (sub.status !== "pending") return json(409, { error: "Only pending subscriptions can be confirmed." });
      const { data: upd } = await db.from("plan_subscriptions").update({ status: "active", activated_at: now }).eq("id", sub.id).select("*").single();
      await db.from("profiles").update({ plan: sub.plan_key }).eq("id", sub.user_id);
      const who = await userEmail(db, sub.user_id);
      if (upd) {
        await trackSubscriptionStarted({
          userId: sub.user_id, planKey: sub.plan_key, product: sub.product, priceUsd: Number(sub.price_usd),
          email: who.email, name: who.name,
        });
      }
      if (who.email) await sendEmail(db, "plan-activated", who.email, `plan-activated-${sub.id}`, {
        planName: tierName(sub.plan_key), dashboardUrl: "https://guzzl.pro/app",
      });
      return json(200, { subscription: upd });
    }
    if (body.action === "admin_reject") {
      if (sub.status !== "pending") return json(409, { error: "Only pending subscriptions can be rejected." });
      const { data: upd } = await db.from("plan_subscriptions").update({ status: "rejected", ended_at: now, admin_note: body.note ?? null }).eq("id", sub.id).select("*").single();
      return json(200, { subscription: upd });
    }
    // admin_end
    if (sub.status !== "active") return json(409, { error: "Only active plans can be ended." });
    const { data: upd } = await db.from("plan_subscriptions").update({ status: "cancelled", ended_at: now, admin_note: body.note ?? null }).eq("id", sub.id).select("*").single();
    await db.from("profiles").update({ plan: "free" }).eq("id", sub.user_id);
    return json(200, { subscription: upd });
  } catch (e) {
    console.error("plan-subscribe error", e);
    return json(500, { error: "Something went wrong. Please try again." });
  }
});

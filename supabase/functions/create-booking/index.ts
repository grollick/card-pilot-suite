import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { notifyLeadOwner } from "./lead-notification.ts";
import { tierOf } from "../_shared/planTiers.ts";
import { contactBlocked, isByHandSource, FREE_CONTACT_CODE, FREE_CONTACT_MESSAGE } from "../_shared/freeLimits.ts";
import { formatBookingTimes, queueCustomerEmail, validTimezone } from "./booking-email.ts";
import { createRequestProof } from "../_shared/push/server.ts";
import { CONFIRM_TOKEN_RE, confirmLink, hashConfirmToken, needsConfirmLink, newConfirmToken } from "./confirm.ts";
import { EXAMPLE_CARD_CODE, EXAMPLE_CARD_MESSAGE } from "../_shared/demoAccounts.ts";
import { depositForBooking, depositForCustomer, depositInfo } from "./deposit.ts";
import { ownQuotePhotoUrls } from "./quote.ts";
import { depositFollowUp, depositSettingsOf, formatDeposit } from "../_shared/deposits.ts";
import { isNewCustomer, recordReminderConsent, reminderIdFromToken, tagReferral } from "../_shared/customerExtras.ts";
import { REMINDER_TRIGGER } from "../_shared/repeatBusiness.ts";

const StatusSchema = z.object({
  action: z.literal("update_status"),
  bookingId: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show", "requested"]),
  // "Mark deposit received": the pro says the customer's deposit reached them. Only ever the pro's word.
  depositReceived: z.boolean().optional(),
});

const DepositInfoSchema = z.object({ action: z.literal("deposit_info"), handle: z.string().trim().min(1).max(100) });

const ConfirmSchema = z.object({
  action: z.literal("confirm_customer"),
  token: z.string().regex(CONFIRM_TOKEN_RE),
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** True when the bearer token belongs to a signed-in user rather than the public key. */
function isUserToken(jwt: string): boolean {
  try {
    const part = jwt.split(".")[1];
    if (!part) return false;
    const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return claims?.role === "authenticated" && typeof claims?.sub === "string";
  } catch {
    return false;
  }
}

// Run email work after the response is sent; a failed email never fails the booking or lead.
function runInBackground(tasks: Array<() => Promise<unknown>>) {
  const work = Promise.allSettled(tasks.map((t) => t())).then((results) => {
    for (const r of results) if (r.status === "rejected") console.error("Background email task failed:", r.reason);
  });
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(work);
  return work;
}

const LeadSchema = z.object({
  action: z.literal("capture_lead"),
  ownerId: z.string().uuid(),
  handle: z.string().max(100).nullish(),
  name: z.string().trim().min(1).max(200),
  email: z.string().email().max(255).nullish(),
  phone: z.string().max(50).nullish(),
  source: z.enum(["card_form", "business_card", "marketplace", "manual", "booking"]).default("card_form"),
  activityType: z.enum(["form_submitted", "quote_requested", "card_scanned"]).default("form_submitted"),
  activityTitle: z.string().max(300).default("Contact form submitted"),
  activityDescription: z.string().max(10000).nullish(),
  metaJson: z.record(z.unknown()).default({}),
  // The customer's own tick on "Send me reminders". Only an explicit true is ever saved.
  remindMe: z.boolean().optional(),
  // The share code of the friend who sent them, when they came through a share link.
  ref: z.string().max(40).nullish(),
  // The quote form's details. Saved here, by the server, after the same checks as the lead itself.
  quote: z.object({
    projectType: z.string().trim().max(200).nullish(),
    budget: z.string().trim().max(200).nullish(),
    location: z.string().trim().max(300).nullish(),
    timeline: z.string().trim().max(200).nullish(),
    description: z.string().trim().max(5000).nullish(),
    photoUrls: z.array(z.string().max(600)).max(10).default([]),
  }).optional(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    if (body?.action === "update_status") {
      const parsed = StatusSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Invalid request" }, 400);
      const url = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !serviceKey) throw new Error("Missing server configuration");
      const client = createClient(url, serviceKey);
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: authData } = token ? await client.auth.getUser(token) : { data: { user: null } };
      const user = authData?.user;
      if (!user) return json({ error: "Please sign in again." }, 401);

      const { bookingId, status, depositReceived } = parsed.data;
      const { data: booking } = await client.from("bookings")
        .select("id,user_id,customer_name,customer_email,start_datetime,end_datetime,timezone,service_id,deposit_status,booking_services(name)")
        .eq("id", bookingId).maybeSingle();
      if (!booking || booking.user_id !== user.id) return json({ error: "Booking not found" }, 404);

      const markReceived = depositReceived === true && booking.deposit_status === "pending";
      const { error: updErr } = await client.from("bookings")
        .update(markReceived ? { status, deposit_status: "received", deposit_received_at: new Date().toISOString() } : { status })
        .eq("id", bookingId);
      if (updErr) {
        console.error("Booking status update failed", { bookingId, error: updErr.message });
        return json({ error: "Couldn't update the booking." }, 400);
      }

      const templateName = status === "confirmed" ? "booking-confirmed"
        : status === "cancelled" ? "booking-cancelled" : null;
      // A completed booking queues its review request in the database (queue_review_request); the
      // review booster sends it after the pro's chosen delay, so nothing is emailed from here.
      const email = booking.customer_email?.trim() || null;
      let emailQueued = false;
      if (templateName && email) {
        const { data: provider } = await client.from("profiles").select("name,company,handle").eq("id", user.id).single();
        const { date, shortDate, time } = formatBookingTimes(booking.start_datetime, booking.end_datetime, booking.timezone);
        emailQueued = await queueCustomerEmail(client, bookingId, templateName, email, `${templateName}-${bookingId}`, {
          customerName: booking.customer_name?.trim().split(" ")[0],
          serviceName: (booking.booking_services as any)?.name || "",
          date, shortDate, time,
          providerName: provider?.company || provider?.name || "",
          handle: provider?.handle || "",
        });
      }
      return json({ success: true, status, emailAttempted: Boolean(templateName), hasEmail: Boolean(email), emailQueued, customerEmail: email });
    }
    if (body?.action === "deposit_info") {
      // What the public booking page shows about a deposit. Amounts only: never the pro's payment links.
      const parsed = DepositInfoSchema.safeParse(body);
      if (!parsed.success) return json({ on: false });
      const url = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !serviceKey) throw new Error("Missing server configuration");
      const client = createClient(url, serviceKey);
      const { data: pro } = await client.from("profiles").select("id,is_demo,is_suspended").eq("handle", parsed.data.handle.toLowerCase()).maybeSingle();
      if (!pro || pro.is_demo || pro.is_suspended) return json({ on: false });
      const { data: live } = await client.rpc("account_has_public_card", { p_user_id: pro.id });
      if (live !== true) return json({ on: false });
      return json(await depositInfo(client, pro.id));
    }
    if (body?.action === "deposit_sweep") {
      // The hourly check (called by the server only): reminds the pro about deposits still pending,
      // and cancels the booking only for a pro who switched that on.
      const url = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !serviceKey) throw new Error("Missing server configuration");
      const bearer = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      if (!bearer || bearer !== serviceKey) return json({ error: "Not allowed" }, 401);
      const client = createClient(url, serviceKey);
      const { data: waiting } = await client.from("bookings")
        .select("id,user_id,status,customer_name,customer_email,start_datetime,end_datetime,timezone,created_at,deposit_amount,deposit_status,deposit_reminded_at,booking_services(name)")
        .eq("deposit_status", "pending").in("status", ["requested", "pending"])
        .lt("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString()).order("created_at").limit(200);
      const owners = [...new Set((waiting ?? []).map((b: any) => b.user_id))];
      const { data: pros } = owners.length
        ? await client.from("profiles").select("id,name,company,handle,deposit_settings").in("id", owners)
        : { data: [] };
      let reminded = 0, cancelled = 0;
      for (const b of waiting ?? []) {
        const pro = (pros ?? []).find((p: any) => p.id === b.user_id);
        if (!pro) continue;
        const step = depositFollowUp(b as any, depositSettingsOf(pro.deposit_settings), Date.now());
        if (step === "none") continue;
        const who = String(b.customer_name || "A customer").trim().split(" ")[0];
        const amount = formatDeposit(Number(b.deposit_amount));
        if (step === "remind") {
          const { data: claimed } = await client.from("bookings").update({ deposit_reminded_at: new Date().toISOString() })
            .eq("id", b.id).is("deposit_reminded_at", null).eq("deposit_status", "pending").select("id");
          if (!claimed?.length) continue;
          await client.from("business_notifications").insert({
            user_id: b.user_id, type: "booking_changed", title: `Deposit still pending from ${who}`,
            body: `${amount} not marked received yet. The time is still held.`, urgency: "high", entity_type: "booking", entity_id: b.id, link: "/app/bookings",
          });
          reminded += 1;
        } else {
          const { data: claimed } = await client.from("bookings").update({ status: "cancelled" })
            .eq("id", b.id).eq("deposit_status", "pending").in("status", ["requested", "pending"]).select("id");
          if (!claimed?.length) continue;
          await client.from("business_notifications").insert({
            user_id: b.user_id, type: "booking_changed", title: `Booking cancelled: no deposit from ${who}`,
            body: `${amount} was not marked received in time, so the time is open again.`, urgency: "high", entity_type: "booking", entity_id: b.id, link: "/app/bookings",
          });
          const email = b.customer_email?.trim();
          if (email) {
            const { date, shortDate, time } = formatBookingTimes(b.start_datetime, b.end_datetime, b.timezone);
            await queueCustomerEmail(client, b.id, "booking-cancelled", email, `booking-cancelled-${b.id}`, {
              customerName: who, serviceName: (b.booking_services as any)?.name || "", date, shortDate, time,
              providerName: pro.company || pro.name || "", handle: pro.handle || "",
            }).catch(() => false);
          }
          cancelled += 1;
        }
      }
      return json({ ok: true, reminded, cancelled });
    }
    if (body?.action === "confirm_customer") {
      // The link in the booking email. The token is the only proof; nothing about the booking is returned.
      const parsed = ConfirmSchema.safeParse(body);
      if (!parsed.success) return json({ error: "This link isn't valid." }, 400);
      const url = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !serviceKey) throw new Error("Missing server configuration");
      const client = createClient(url, serviceKey);
      const { data: result, error } = await client.rpc("confirm_booking_customer", { p_hash: await hashConfirmToken(parsed.data.token) });
      if (error) {
        console.error("Booking confirmation failed", { error: error.message });
        return json({ error: "We couldn't confirm that. Please try again." }, 500);
      }
      const r = (result ?? {}) as { ok?: boolean; expired?: boolean };
      return json({ confirmed: r.ok === true, expired: r.expired === true });
    }
    if (body.action === "capture_lead") {
      const parsed = LeadSchema.safeParse(body);
      if (!parsed.success) return new Response(JSON.stringify({ error: "Please check your contact details." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
      const input = parsed.data;
      const url = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !serviceKey) throw new Error("Missing server configuration");
      const client = createClient(url, serviceKey);
      // Resolve the destination independently; callers cannot choose the email recipient.
      const { data: owner } = await client.from("profiles").select("id,handle,is_demo").eq("id", input.ownerId).single();
      if (!owner || (input.handle && input.handle !== owner.handle)) return new Response(JSON.stringify({ error: "Card not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
      // Example cards never take a lead.
      if (owner.is_demo) return json({ error: EXAMPLE_CARD_MESSAGE, code: EXAMPLE_CARD_CODE }, 403);
      // Who is asking: only a signed-in user's token is checked, never the public key.
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: caller } = isUserToken(jwt) ? await client.auth.getUser(jwt) : { data: { user: null } };
      const callerIsOwner = caller?.user?.id === owner.id;
      // Only a card the public can see takes messages from the public; the owner can still add their own contacts.
      if (!callerIsOwner) {
        const { data: live } = await client.rpc("account_has_public_card", { p_user_id: owner.id });
        if (live !== true) return json({ error: "Card not found" }, 404);
      }
      // A pro filling in their own form is saved, but never counts as a customer contact.
      // `by_owner` (server-set, never taken from the request) tells the database the signed-in owner
      // added this themselves; anything else that matches a saved contact is marked "not confirmed".
      const callerMeta = Object.fromEntries(Object.entries(input.metaJson).filter(([k]) => k !== "self_submitted" && k !== "by_owner"));
      const metaJson = !callerIsOwner ? callerMeta
        : isByHandSource(input.source) ? { ...callerMeta, by_owner: true }
        : { ...callerMeta, by_owner: true, self_submitted: true };
      // Free cap: only a contact the signed-in owner adds by hand (card scan) is limited.
      // A lead from a customer is always saved, whatever the plan or the count.
      if (isByHandSource(input.source)) {
        if (callerIsOwner) {
          const [{ data: plan }, { count }, byEmail, byPhone] = await Promise.all([
            client.rpc("get_effective_plan", { p_user_id: owner.id }),
            client.from("leads").select("id", { count: "exact", head: true }).eq("user_id", owner.id),
            input.email ? client.from("leads").select("id").eq("user_id", owner.id).eq("email", input.email).limit(1) : Promise.resolve({ data: [] }),
            input.phone ? client.from("leads").select("id").eq("user_id", owner.id).eq("phone", input.phone).limit(1) : Promise.resolve({ data: [] }),
          ]);
          const isExisting = Boolean((byEmail.data ?? []).length || (byPhone.data ?? []).length);
          if (contactBlocked({ tier: tierOf((plan as any)?.plan), addedByOwner: true, source: input.source, isExisting, count: count ?? 0 })) {
            return json({ error: FREE_CONTACT_MESSAGE, code: FREE_CONTACT_CODE }, 403);
          }
        }
      }
      const { data: result, error } = await client.rpc("capture_lead", {
        p_owner_id: owner.id, p_name: input.name, p_email: input.email || null, p_phone: input.phone || null,
        p_source: input.source, p_activity_type: input.activityType, p_activity_title: input.activityTitle,
        p_activity_description: input.activityDescription || null, p_meta_json: metaJson, p_handle: owner.handle,
      });
      if (error || !result?.lead_id) return new Response(JSON.stringify({ error: "We couldn't save your message. Please try again." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
      if (input.quote && input.activityType === "quote_requested") {
        const q = input.quote;
        const photos = ownQuotePhotoUrls(q.photoUrls, url);
        const { error: quoteErr } = await client.from("quote_requests").insert({
          user_id: owner.id, lead_id: result.lead_id, kind: "form",
          project_type: q.projectType || null, budget: q.budget || null, location: q.location || null,
          timeline: q.timeline || null, description: q.description || null, photo_urls: photos,
          form_answers: { name: input.name, email: input.email || null, phone: input.phone || null, photo_count: photos.length },
        });
        if (quoteErr) console.error("Quote request details not saved", { lead: result.lead_id, error: quoteErr.message });
      }
      if (!callerIsOwner && input.source === "card_form") {
        // The customer's yes to reminders, and the friend who sent them. Neither can stop the message being saved.
        await recordReminderConsent(client, owner.id, result.lead_id, input.remindMe, "contact_form");
        await tagReferral(client, {
          ownerId: owner.id, code: input.ref, friendLeadId: result.lead_id, friendIsNew: result.is_existing === false,
          friendName: input.name, email: input.email, phone: input.phone,
        });
      }
      const bg = runInBackground([() => notifyLeadOwner(client, result.lead_id, crypto.randomUUID(), input.activityTitle, input.activityDescription)]);
      if (!(globalThis as any).EdgeRuntime?.waitUntil) await bg;
      // Only the owner learns whether the contact was already saved; a visitor gets the id their own
      // follow-up details attach to and nothing about the business's contact list.
      const notificationRequest = callerIsOwner ? null : await createRequestProof(client, "lead", result.lead_id);
      return json(callerIsOwner ? result : { lead_id: result.lead_id, notificationRequest });
    }
    const {
      handle,
      service_id,
      customer_name,
      customer_email,
      customer_phone,
      notes,
      start_datetime,
      end_datetime,
      timezone,
      remind_me,
      ref,
      reminder,
    } = body;
    const bookingTimezone = validTimezone(timezone);

    // ── Input validation ──
    if (!handle || typeof handle !== "string" || handle.length > 100) {
      return new Response(JSON.stringify({ error: "Invalid handle" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!customer_name || typeof customer_name !== "string" || customer_name.length > 200) {
      return new Response(JSON.stringify({ error: "customer_name is required (max 200 chars)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!start_datetime || !end_datetime) {
      return new Response(JSON.stringify({ error: "start_datetime and end_datetime are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Validate dates
    const startDt = new Date(start_datetime);
    const endDt = new Date(end_datetime);
    if (isNaN(startDt.getTime()) || isNaN(endDt.getTime()) || endDt <= startDt) {
      return new Response(JSON.stringify({ error: "Invalid date range" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Don't allow bookings in the distant past
    if (startDt < new Date(Date.now() - 24 * 60 * 60 * 1000)) {
      return new Response(JSON.stringify({ error: "Cannot book in the past" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Booking window: 60 days, plus one day of slack for time zones.
    if (startDt.getTime() > Date.now() + 61 * 24 * 60 * 60 * 1000) {
      return json({ error: "You can book up to 60 days ahead. Please pick an earlier date." }, 400);
    }
    if (customer_email && (typeof customer_email !== "string" || customer_email.length > 255)) {
      return new Response(JSON.stringify({ error: "Invalid email" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (customer_phone && (typeof customer_phone !== "string" || customer_phone.length > 50)) {
      return new Response(JSON.stringify({ error: "Invalid phone" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (notes && (typeof notes !== "string" || notes.length > 2000)) {
      return new Response(JSON.stringify({ error: "Notes too long (max 2000 chars)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Missing server configuration");
    const supabase = createClient(url, serviceKey);

    // ── Resolve handle → user_id server-side (never trust client) ──
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, is_demo")
      .eq("handle", handle.toLowerCase().trim())
      .single();

    if (profileError || !profile) {
      return new Response(JSON.stringify({ error: "Profile not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Example cards never take a booking.
    if (profile.is_demo) return json({ error: EXAMPLE_CARD_MESSAGE, code: EXAMPLE_CARD_CODE }, 403);

    const userId = profile.id;

    // A pro booking their own card is saved, but never counts as a booking from a customer.
    const bookerJwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: booker } = isUserToken(bookerJwt) ? await supabase.auth.getUser(bookerJwt) : { data: { user: null } };
    const selfBooked = booker?.user?.id === userId;

    // Only a card the public can see takes bookings, so a hidden or paused business cannot be booked or probed.
    const { data: live } = await supabase.rpc("account_has_public_card", { p_user_id: userId });
    if (live !== true) return json({ error: "Profile not found" }, 404);

    // ── Validate service_id belongs to this user (if provided) ──
    if (service_id) {
      const { data: svc } = await supabase
        .from("booking_services")
        .select("id")
        .eq("id", service_id)
        .eq("user_id", userId)
        .eq("active", true)
        .single();

      if (!svc) {
        return new Response(JSON.stringify({ error: "Invalid service" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // ── Refuse overlapping times ──
    const { data: clash, error: clashErr } = await supabase
      .from("bookings")
      .select("id")
      .eq("user_id", userId)
      .in("status", ["requested", "pending", "confirmed"])
      .lt("start_datetime", endDt.toISOString())
      .gt("end_datetime", startDt.toISOString())
      .limit(1);
    if (clashErr) throw clashErr;
    if (clash && clash.length > 0) {
      return json({ error: "That time was just taken. Please pick another time." }, 409);
    }

    // ── Deposit: worked out here from the pro's saved settings and the saved service, never from the request ──
    const deposit = selfBooked ? { offer: null, amount: 0 } : await depositForBooking(supabase, userId, service_id || null);

    // Asked before the booking is saved: was this person already one of the pro's contacts?
    const friendIsNew = !selfBooked && typeof ref === "string" && ref
      ? await isNewCustomer(supabase, userId, customer_email, customer_phone) : false;
    // A booking made from a reminder email carries that reminder's signed link, so it can be counted.
    let reminderFollowupId: string | null = null;
    const reminderId = selfBooked ? null : reminderIdFromToken(reminder);
    if (reminderId) {
      const { data: sentReminder } = await supabase.from("scheduled_followups").select("id")
        .eq("id", reminderId).eq("user_id", userId).eq("trigger_type", REMINDER_TRIGGER).maybeSingle();
      reminderFollowupId = sentReminder?.id ?? null;
    }

    // ── Create booking ──
    const bookingId = crypto.randomUUID();
    // Proof that the customer is real: a link in their booking email. Only its hash is saved.
    const confirmToken = needsConfirmLink({ selfBooked, email: customer_email }) ? newConfirmToken() : null;
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .insert({
        id: bookingId,
        user_id: userId,
        service_id: service_id || null,
        customer_name: customer_name.trim(),
        customer_email: customer_email?.trim() || null,
        customer_phone: customer_phone?.trim() || null,
        notes: notes?.trim() || null,
        start_datetime: startDt.toISOString(),
        end_datetime: endDt.toISOString(),
        status: "requested",
        // Server-set: this booking came from a customer through the booking form.
        from_customer: !selfBooked,
        customer_confirm_hash: confirmToken ? await hashConfirmToken(confirmToken) : null,
        timezone: bookingTimezone,
        // "Deposit pending": the time is held while the pro waits for the deposit on their own payment link.
        deposit_amount: deposit.amount > 0 ? deposit.amount : null,
        deposit_status: deposit.amount > 0 ? "pending" : null,
        reminder_followup_id: reminderFollowupId,
      })
      .select("id, start_datetime, end_datetime")
      .single();

    if (bookingError) {
      console.error("Booking insert error:", bookingError);
      return new Response(JSON.stringify({ error: "Failed to create booking" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!selfBooked) {
      // The customer's yes to reminders, and the friend who sent them. Neither can stop the booking.
      const { data: saved } = await supabase.from("bookings").select("lead_id").eq("id", bookingId).maybeSingle();
      await recordReminderConsent(supabase, userId, saved?.lead_id, remind_me, "booking_form");
      await tagReferral(supabase, {
        ownerId: userId, code: ref, friendLeadId: saved?.lead_id, friendIsNew,
        friendName: customer_name, email: customer_email, phone: customer_phone,
      });
    }

    const notifyOwner = async () => {
      const { data: linkedBooking } = await supabase.from("bookings").select("lead_id").eq("id", bookingId).single();
      if (linkedBooking?.lead_id) await notifyLeadOwner(supabase, linkedBooking.lead_id, bookingId, "New booking request", notes || null);
    };
    const sendCustomerEmail = async () => {
      if (!customer_email) return;
      try {
        // Fetch provider name and service name for the email
        const { data: providerProfile } = await supabase
          .from("profiles")
          .select("name, company, handle")
          .eq("id", userId)
          .single();

        let serviceName = "";
        if (service_id) {
          const { data: svcData } = await supabase
            .from("booking_services")
            .select("name")
            .eq("id", service_id)
            .single();
          serviceName = svcData?.name || "";
        }

        const providerName = providerProfile?.company || providerProfile?.name || "";

        const { date, time } = formatBookingTimes(startDt, endDt, bookingTimezone);
        await queueCustomerEmail(supabase, bookingId, "booking-confirmation", customer_email.trim(), `booking-confirm-${bookingId}`, {
          customerName: customer_name.trim().split(" ")[0],
          serviceName,
          date,
          time,
          providerName,
          handle: providerProfile?.handle || handle,
          confirmUrl: confirmToken ? confirmLink(providerProfile?.handle || handle, confirmToken) : undefined,
        });
      } catch (emailErr) {
        // Non-fatal — booking was already created
        console.error("Failed to send booking confirmation email:", emailErr);
      }
    };
    const bg = runInBackground([notifyOwner, sendCustomerEmail]);
    if (!(globalThis as any).EdgeRuntime?.waitUntil) await bg;

    const notificationRequest = await createRequestProof(supabase, "booking", bookingId);
    const depositDue = deposit.amount > 0 && deposit.offer ? depositForCustomer(deposit.offer, deposit.amount) : null;
    return new Response(JSON.stringify({ success: true, data: booking, notificationRequest, deposit: depositDue }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("create-booking error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: err instanceof SyntaxError ? 400 : 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

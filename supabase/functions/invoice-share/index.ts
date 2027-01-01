import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import {
  buildInvoiceEmailData, buildInvoicePayload, invoiceRecipient, payUrl, REPORT_METHODS, statusAfterSend, statusAfterView, type InvoiceStatus,
} from "./logic.ts";
import { INV_FIELDS, reportPayment } from "../_shared/invoice-share/report.ts";
import { buildPayOnline } from "../_shared/paymentLinks.ts";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";
import { EMAIL_UNCONFIRMED_CODE, EMAIL_UNCONFIRMED_MESSAGE, isEmailUnconfirmed } from "../_shared/emailConfirmed.ts";
import { proLogoOnPlate } from "../_shared/brandLogoServer.ts";
import { isAccountSuspended, ACCOUNT_SUSPENDED_CODE, ACCOUNT_SUSPENDED_MESSAGE } from "../_shared/accountStatus.ts";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BAD_LINK = "This invoice link isn't working. Please ask the business that sent it for a new link.";
const Token = z.string().uuid();
const ViewSchema = z.object({ action: z.literal("view"), token: Token });
const SendSchema = z.object({ action: z.literal("send"), invoiceId: z.string().uuid(), channel: z.enum(["email", "link"]) });
const ReportSchema = z.object({
  action: z.literal("report_payment"), token: Token, method: z.enum(REPORT_METHODS),
  reference: z.string().trim().max(200).nullish(), note: z.string().trim().max(1000).nullish(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "Invalid request" }, 400);
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Missing server configuration");
    const client = createClient(url, serviceKey);

    // ── Pro sends the invoice. The recipient always comes from the invoice's own contact. ──
    if (body.action === "send") {
      const parsed = SendSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Invalid request" }, 400);
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: authData } = jwt ? await client.auth.getUser(jwt) : { data: { user: null } };
      const user = authData?.user;
      if (!user) return json({ error: "Please sign in again." }, 401);

      if (await isAccountSuspended(client, user.id)) return json({ error: ACCOUNT_SUSPENDED_MESSAGE, code: ACCOUNT_SUSPENDED_CODE }, 403);
      if (await isEmailUnconfirmed(client, user.id)) return json({ error: EMAIL_UNCONFIRMED_MESSAGE, code: EMAIL_UNCONFIRMED_CODE }, 403);

      const { invoiceId, channel } = parsed.data;
      const { data: inv } = await client.from("invoices")
        .select("id,user_id,lead_id,org_id,invoice_number,status,due_date,grand_total,amount_paid,payment_token")
        .eq("id", invoiceId).maybeSingle();
      if (!inv || inv.user_id !== user.id) return json({ error: "Invoice not found" }, 404);
      if (inv.status === "cancelled") return json({ error: "This invoice was cancelled." }, 400);

      const { data: lead } = inv.lead_id
        ? await client.from("leads").select("id,user_id,name,email").eq("id", inv.lead_id).eq("user_id", user.id).maybeSingle()
        : { data: null };
      const customerEmail = invoiceRecipient(inv, lead, user.id);
      if (channel === "email" && !customerEmail) return json({ error: "Add an email to this contact to email the invoice." }, 400);

      let payToken = inv.payment_token as string | null;
      if (!payToken) {
        payToken = crypto.randomUUID();
        const { error } = await client.from("invoices").update({ payment_token: payToken }).eq("id", inv.id);
        if (error) return json({ error: "Couldn't create the link." }, 400);
        inv.payment_token = payToken;
      }
      const link = payUrl(payToken);

      let emailQueued = false;
      if (channel === "email" && customerEmail) {
        const { data: business } = await client.from("profiles").select("name,company").eq("id", user.id).single();
        const outcome = await sendManagedTemplateEmail(
          client, "invoice-sent", customerEmail, `invoice-sent-${inv.id}-${Date.now()}`,
          buildInvoiceEmailData(inv, business, lead),
          { proUserId: user.id },
        );
        if (outcome.status === "failed") {
          console.error("Invoice email failed", outcome.error);
        } else emailQueued = true;
      }

      // An email that could not be sent does not mark the invoice as sent.
      const delivered = channel === "link" || emailQueued;
      const next = delivered ? statusAfterSend(inv.status as InvoiceStatus) : inv.status;
      if (next !== inv.status) {
        await client.from("invoices").update({ status: next, sent_at: new Date().toISOString() }).eq("id", inv.id).eq("status", "draft");
      }
      if (delivered && lead) {
        await client.from("contact_activities").insert({
          user_id: user.id, lead_id: lead.id, org_id: inv.org_id, related_id: inv.id,
          activity_type: "invoice_sent",
          title: emailQueued ? `Invoice ${inv.invoice_number} emailed` : `Invoice ${inv.invoice_number} shared`,
          description: emailQueued ? `Sent to ${customerEmail}` : "Link shared with the customer",
        });
      }
      return json({ url: link, emailQueued, customerEmail, status: next });
    }

    if (body.action === "view") {
      const parsed = ViewSchema.safeParse(body);
      if (!parsed.success) return json({ error: BAD_LINK }, 404);
      const { data: inv } = await client.from("invoices").select(INV_FIELDS).eq("payment_token", parsed.data.token).maybeSingle();
      if (!inv) return json({ error: BAD_LINK }, 404);
      const next = statusAfterView(inv.status as InvoiceStatus);
      if (next !== inv.status) {
        await client.from("invoices").update({ status: next, viewed_at: new Date().toISOString() }).eq("id", inv.id).eq("status", "sent");
        inv.status = next;
      }
      const [{ data: items }, { data: payments }, { data: business }, { data: lead }, { data: payPro }, { data: plan }, { data: logo }] = await Promise.all([
        client.from("invoice_line_items").select("title,description,quantity,unit_price,line_total,sort_order").eq("invoice_id", inv.id).order("sort_order"),
        client.from("invoice_payments").select("amount,payment_method,paid_at").eq("invoice_id", inv.id).order("paid_at"),
        client.from("profiles").select("company,name,handle,phone,avatar_url").eq("id", inv.user_id).single(),
        inv.lead_id ? client.from("leads").select("name,company").eq("id", inv.lead_id).eq("user_id", inv.user_id).maybeSingle() : Promise.resolve({ data: null }),
        client.from("profiles").select("paypal_me_url,stripe_payment_link").eq("id", inv.user_id).single(),
        client.rpc("get_effective_plan", { p_user_id: inv.user_id }),
        proLogoOnPlate(client, inv.user_id).then((data) => ({ data })),
      ]);
      (inv as any).pay_online = buildPayOnline(inv, payPro ?? {}, (plan as any)?.plan);
      return json({ invoice: buildInvoicePayload(inv, items ?? [], payments ?? [], { ...(business ?? {}), logo_url: logo?.url ?? null, logo_plate: logo?.plate ?? null }, lead as any) });
    }

    if (body.action === "report_payment") {
      const parsed = ReportSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Please check what you entered and try again." }, 400);
      const { token, method, reference, note } = parsed.data;
      const r = await reportPayment(client, token, { method, reference, note });
      return json(r.body, r.status);
    }

    return json({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error("invoice-share error:", err instanceof Error ? err.message : err);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});

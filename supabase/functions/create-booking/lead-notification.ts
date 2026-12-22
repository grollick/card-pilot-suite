import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendManagedTemplateEmail } from "../_shared/transactional-email-templates/send-managed.ts";

export async function notifyLeadOwner(client: SupabaseClient, leadId: string, eventId: string, title: string, message?: string | null) {
  const { data: lead } = await client.from("leads").select("user_id,name,email,phone").eq("id", leadId).single();
  if (!lead) return;
  const { data: owner } = await client.from("profiles").select("email").eq("id", lead.user_id).single();
  let recipientEmail = owner?.email?.trim();
  if (!recipientEmail) {
    const { data } = await client.auth.admin.getUserById(lead.user_id);
    recipientEmail = data.user?.email?.trim();
  }
  if (!recipientEmail) {
    console.warn("Lead owner notification skipped: no profile or account email", { leadId });
    return;
  }
  const outcome = await sendManagedTemplateEmail(client, "new-lead", recipientEmail, `new-lead-${eventId}`, {
    name: lead.name, email: lead.email, phone: lead.phone, title, message,
  }, { customerEmail: lead.email });
  if (outcome.status === "failed") console.error("Lead owner notification failed", { leadId, error: outcome.error });
}
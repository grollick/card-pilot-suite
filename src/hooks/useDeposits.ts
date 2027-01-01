import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { applyDeposit, depositSettingsOf, formatDeposit, type DepositSettings } from "@/lib/deposits";
import { normalizePaypalMe, normalizeStripeLink } from "@/lib/paymentLinks";

/** The pro's deposit settings and whether a payment link is saved. */
export function useDepositSettings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["deposit-settings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("deposit_settings, paypal_me_url, stripe_payment_link").eq("id", user!.id).single();
      if (error) throw error;
      const row = data as { deposit_settings: unknown; paypal_me_url: string | null; stripe_payment_link: string | null };
      const paypal = row.paypal_me_url ? normalizePaypalMe(row.paypal_me_url) : null;
      const stripe = row.stripe_payment_link ? normalizeStripeLink(row.stripe_payment_link) : null;
      return { settings: depositSettingsOf(row.deposit_settings), hasLink: !!(paypal || stripe), paypal: !!paypal, stripe: !!stripe };
    },
  });
}

export function useSaveDepositSettings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (next: DepositSettings) => {
      const clean = depositSettingsOf(next);
      const { error } = await supabase.from("profiles").update({ deposit_settings: clean as never }).eq("id", user!.id);
      if (error) throw error;
      return clean;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["deposit-settings"] }); },
    onError: () => toast.error("Couldn't save your deposit settings. Please try again."),
  });
}

export interface ReceivedDeposit { id: string; deposit_amount: number; deposit_received_at: string | null; start_datetime: string }

/** Deposits this contact paid that are not yet on an invoice. */
export function useUnappliedDeposits(leadId?: string | null) {
  return useQuery({
    queryKey: ["unapplied-deposits", leadId],
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await supabase.from("bookings")
        .select("id, deposit_amount, deposit_received_at, start_datetime")
        .eq("lead_id", leadId!).eq("deposit_status", "received").is("deposit_invoice_id", null).neq("status", "cancelled")
        .order("deposit_received_at", { ascending: false }).limit(10);
      if (error) throw error;
      return (data ?? []) as unknown as ReceivedDeposit[];
    },
  });
}

/** Puts a received deposit on an invoice as a payment already made. */
export function useApplyDeposit() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ invoice, deposit }: { invoice: { id: string; grand_total: number; amount_paid: number; lead_id?: string | null; invoice_number?: string | null }; deposit: ReceivedDeposit }) => {
      // Claimed first, so one deposit can never land on two invoices.
      const { data: claimed, error: claimErr } = await supabase.from("bookings")
        .update({ deposit_invoice_id: invoice.id }).eq("id", deposit.id).eq("deposit_status", "received").is("deposit_invoice_id", null).select("id");
      if (claimErr) throw claimErr;
      if (!claimed?.length) throw new Error("That deposit is already on an invoice.");
      const amount = Number(deposit.deposit_amount) || 0;
      const { error: payErr } = await supabase.from("invoice_payments").insert({
        invoice_id: invoice.id, user_id: user!.id, amount, payment_method: "deposit",
        payment_reference: "Booking deposit", notes: "Deposit paid at booking", paid_at: deposit.deposit_received_at ?? new Date().toISOString(),
      });
      if (payErr) {
        await supabase.from("bookings").update({ deposit_invoice_id: null }).eq("id", deposit.id);
        throw payErr;
      }
      const after = applyDeposit(invoice, amount);
      const { error: invErr } = await supabase.from("invoices")
        .update({ amount_paid: after.amount_paid, ...(after.paid ? { status: "paid" as const, paid_at: new Date().toISOString() } : {}) }).eq("id", invoice.id);
      if (invErr) throw invErr;
      if (invoice.lead_id) {
        await supabase.from("contact_activities").insert({
          lead_id: invoice.lead_id, user_id: user!.id, activity_type: "invoice_paid",
          title: `Booking deposit of ${formatDeposit(amount)} applied to invoice ${invoice.invoice_number ?? ""}`.trim(), related_id: invoice.id,
        });
      }
      return { invoiceId: invoice.id, amount, paid: after.paid };
    },
    onSuccess: (r) => {
      for (const key of [["invoices"], ["invoice", r.invoiceId], ["invoice-payments", r.invoiceId], ["unapplied-deposits"], ["bookings"], ["contact-activities"]]) qc.invalidateQueries({ queryKey: key });
      toast.success(`${formatDeposit(r.amount)} deposit applied. ${r.paid ? "Invoice paid in full." : "It shows as already paid."}`);
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't apply the deposit."),
  });
}

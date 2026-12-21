import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import SendToCustomerDialog, { type SendResult } from "@/components/SendToCustomerDialog";

export interface SendableInvoice {
  id: string;
  invoice_number?: string;
  lead_id?: string | null;
  leads?: { name?: string | null; email?: string | null; phone?: string | null } | null;
}

interface Props {
  invoice: SendableInvoice | null;
  onOpenChange: (open: boolean) => void;
}

/** Sends an invoice the same way estimates are sent. The server looks up the customer's email itself. */
export default function SendInvoiceDialog({ invoice, onOpenChange }: Props) {
  const qc = useQueryClient();

  const send = async (channel: "email" | "link") => {
    const { data, error } = await supabase.functions.invoke("invoice-share", {
      body: { action: "send", invoiceId: invoice!.id, channel },
    });
    qc.invalidateQueries({ queryKey: ["invoices"] });
    qc.invalidateQueries({ queryKey: ["invoice", invoice!.id] });
    qc.invalidateQueries({ queryKey: ["contact-activities"] });
    if (error || !data?.url) throw error || new Error("send failed");
    return data as SendResult;
  };

  return (
    <SendToCustomerDialog
      open={!!invoice}
      onOpenChange={onOpenChange}
      noun="invoice"
      leadId={invoice?.lead_id}
      contact={invoice?.leads}
      noEmailText="Add an email to this contact to email the invoice."
      allowWithoutContact
      send={send}
    />
  );
}

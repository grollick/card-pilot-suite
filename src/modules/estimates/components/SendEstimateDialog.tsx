import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import SendToCustomerDialog, { type SendResult } from "@/components/SendToCustomerDialog";

export interface SendableEstimate {
  id: string;
  estimate_number?: string;
  lead_id?: string | null;
  leads?: { name?: string | null; email?: string | null; phone?: string | null } | null;
}

interface Props {
  estimate: SendableEstimate | null;
  onOpenChange: (open: boolean) => void;
}

export default function SendEstimateDialog({ estimate, onOpenChange }: Props) {
  const qc = useQueryClient();

  const send = async (channel: "email" | "link") => {
    const { data, error } = await supabase.functions.invoke("estimate-share", {
      body: { action: "send", estimateId: estimate!.id, channel },
    });
    qc.invalidateQueries({ queryKey: ["estimates"] });
    qc.invalidateQueries({ queryKey: ["estimate"] });
    if (error || !data?.url) throw error || new Error("send failed");
    return data as SendResult;
  };

  return (
    <SendToCustomerDialog
      open={!!estimate}
      onOpenChange={onOpenChange}
      noun="estimate"
      leadId={estimate?.lead_id}
      contact={estimate?.leads}
      noEmailText="Add an email to this contact to send it by email."
      send={send}
    />
  );
}

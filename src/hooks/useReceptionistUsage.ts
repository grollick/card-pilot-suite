import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface ReceptionistUsage { cap: number; conversations: number; leads: number }

/** This month's AI assistant numbers for the signed-in pro. A cap of 0 means the plan does not include it. */
export function useReceptionistUsage() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["receptionist-usage", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<ReceptionistUsage> => {
      const { data, error } = await supabase.rpc("receptionist_month_usage", { p_user_id: user!.id });
      if (error) throw error;
      const d = (data ?? {}) as Record<string, unknown>;
      return { cap: Number(d.cap ?? 0), conversations: Number(d.conversations ?? 0), leads: Number(d.leads ?? 0) };
    },
  });
}

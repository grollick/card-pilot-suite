import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface PlanSubscription {
  id: string; user_id: string; product: string; plan_key: string; paypal_subscription_id: string;
  paypal_plan_id: string | null; price_usd: number | null; status: "pending" | "active" | "cancelled" | "rejected";
  verified: boolean; previous_plan: string | null; admin_note: string | null; created_at: string;
  activated_at: string | null; ended_at: string | null;
}

/** Calls plan-subscribe and turns error replies into thrown Errors with the server's message. */
export async function callPlanSubscribe<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("plan-subscribe", { body });
  if (error) {
    const res = (error as any).context instanceof Response ? (error as any).context as Response : null;
    const detail = res ? await res.json().catch(() => ({})) : {};
    throw new Error(detail.error || "Something went wrong. Please try again.");
  }
  return data as T;
}

export function useFoundersSpotsLeft() {
  return useQuery({
    queryKey: ["founders-spots-left"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("founders_spots_left");
      if (error) throw error;
      return (data as number) ?? 0;
    },
    staleTime: 60_000,
  });
}

export function useMyPlanSubscription() {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: ["my-plan-subscription", user?.id],
    enabled: !!user && !loading,
    queryFn: async () => {
      const { data, error } = await supabase.from("plan_subscriptions").select("*")
        .eq("user_id", user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return (data as PlanSubscription | null) ?? null;
    },
  });
}

export function useAdminPlanSubscriptions() {
  return useQuery({
    queryKey: ["admin-plan-subscriptions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plan_subscriptions").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as PlanSubscription[];
      const ids = [...new Set(rows.map(r => r.user_id))];
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("id,name,email").in("id", ids)
        : { data: [] as { id: string; name: string | null; email: string | null }[] };
      const byId = new Map((profiles ?? []).map(p => [p.id, p]));
      return rows.map(r => ({ ...r, accountName: byId.get(r.user_id)?.name ?? null, accountEmail: byId.get(r.user_id)?.email ?? null }));
    },
  });
}

export function useAdminSubscriptionAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { action: "admin_confirm" | "admin_reject" | "admin_end"; id: string; note?: string }) => callPlanSubscribe(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-plan-subscriptions"] });
      qc.invalidateQueries({ queryKey: ["founders-spots-left"] });
    },
  });
}

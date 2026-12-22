import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { canonicalPlanCounts, confirmedSubscriptionMetrics } from "@/lib/adminMetrics";

export interface AdminSuccessMetrics {
  activationRate: number;
  firstLeadRate: number;
  responseRate: number;
  avgTimeToActionHours: number;
  dau: number;
  totalActivated: number;
  totalWithLeads: number;
  totalMatches: number;
  totalResponded: number;
}

export interface AdminStats {
  totalUsers: number;
  signups30d: number;
  signups7d: number;
  signupsPrev30d: number;
  planCounts: Record<string, number>;
  /** Demo accounts, counted apart from every other number here. */
  demoUsers?: number;
  monthlyRevenue: number;
  payingCustomers: number;
  conversionRate: number;
  totalCards: number;
  publishedCards: number;
  totalCardViews30d: number;
  leads30d: number;
  bookings30d: number;
  recentSignups: {
    id: string;
    name: string | null;
    email: string | null;
    plan: string | null;
    created_at: string;
    handle: string | null;
    is_demo?: boolean;
  }[];
  signupsByDate: Record<string, number>;
  successMetrics?: AdminSuccessMetrics;
}

export function useAdminStats() {
  return useQuery<AdminStats>({
    queryKey: ["admin-stats"],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Not authenticated");

      const res = await supabase.functions.invoke("admin-stats", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (res.error) throw new Error(res.error.message || "Failed to fetch admin stats");
      const stats = res.data as AdminStats;
      const { data: subscriptions, error } = await supabase.from("plan_subscriptions").select("status,price_usd").eq("status", "active");
      if (error) throw error;
      return {
        ...stats,
        planCounts: canonicalPlanCounts(stats.planCounts),
        ...confirmedSubscriptionMetrics(subscriptions ?? [], stats.totalUsers),
      };
    },
  });
}

export function useIsAdmin() {
  const { user } = useAuth();
  return useQuery<boolean>({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .in("role", ["admin", "founder"]);

      return !!data && data.length > 0;
    },
  });
}

export function useIsFounder() {
  const { user } = useAuth();
  return useQuery<boolean>({
    queryKey: ["is-founder", user?.id],
    enabled: !!user,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "founder")
        .maybeSingle();

      return !!data;
    },
  });
}

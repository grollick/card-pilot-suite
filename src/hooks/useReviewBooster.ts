import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { reviewSettingsOf, type ReviewSettings } from "@/lib/reviewBooster";

/** The pro's review settings, with their business name and card link for the preview. */
export function useReviewSettings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["review-settings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("review_settings, handle, name, company").eq("id", user!.id).single();
      if (error) throw error;
      const row = data as unknown as { review_settings: unknown; handle: string | null; name: string | null; company: string | null };
      const saved = row.review_settings && typeof row.review_settings === "object" ? (row.review_settings as Record<string, unknown>) : {};
      return {
        settings: reviewSettingsOf(row.review_settings),
        /** What the pro typed, kept so a link that was refused can be shown back with the reason. */
        hasGoogle: typeof saved.googleUrl === "string" && !!saved.googleUrl,
        handle: row.handle || "",
        business: (row.company || row.name || "").trim(),
        firstName: (row.name || "").trim().split(/\s+/)[0] || "",
      };
    },
  });
}

export function useSaveReviewSettings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (next: ReviewSettings) => {
      const clean = reviewSettingsOf(next);
      const { error } = await supabase.from("profiles").update({ review_settings: clean as never } as never).eq("id", user!.id);
      if (error) throw error;
      return clean;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["review-settings"] }); },
    onError: () => toast.error("Couldn't save your review settings. Please try again."),
  });
}

export interface ReviewBoosterStats { sent: number; opened: number; google: number; card_reviews: number }

/** This month's real counts: requests sent, review page opened, Google tapped, reviews left on the card. */
export function useReviewBoosterStats() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["review-booster-stats", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<ReviewBoosterStats> => {
      const { data, error } = await supabase.rpc("my_review_booster_stats" as never);
      if (error) throw error;
      const r = (data ?? {}) as Record<string, unknown>;
      const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
      return { sent: n(r.sent), opened: n(r.opened), google: n(r.google), card_reviews: n(r.card_reviews) };
    },
  });
}

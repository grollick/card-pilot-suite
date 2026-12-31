import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useEffectivePlan } from "@/hooks/useBetaAccess";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import type { Json } from "@/integrations/supabase/types";
import { CARD_LIMIT_BY_PLAN, cardLimitFor, canAddCard, isCardPaused } from "@/lib/cardLimits";

export interface MyCard {
  id: string;
  slug: string | null;
  label: string | null;
  company: string | null;
  profession_id: string | null;
  is_primary: boolean;
  status: string;
  updated_at: string;
}

export { CARD_LIMIT_BY_PLAN };

export function slugifyCard(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** All cards owned by the signed-in user */
export function useMyCards() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-cards"],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cards")
        .select("id, slug, label, company, profession_id, is_primary, status, updated_at")
        .eq("user_id", user!.id)
        .order("is_primary", { ascending: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as MyCard[];
    },
  });
}

/** Plan-aware helper for the multi-card feature */
export function useCardAllowance() {
  const { planKey } = usePlanLimits();
  const { isFetched: planFetched } = useEffectivePlan();
  const { data: cards = [], isFetched: cardsFetched } = useMyCards();
  // Until the plan has loaded nothing is treated as paused, so a paid account is never bounced off its card.
  const planReady = planFetched;
  const limit = cardLimitFor(planKey);
  return {
    planKey, cards, limit, planReady, cardsReady: cardsFetched,
    canAddMore: canAddCard(planKey, cards.length),
    isMultiCardPlan: limit !== 1,
    /** Extra cards the current plan no longer covers: kept, hidden from the public. */
    isPaused: (card: { is_primary: boolean }) => planReady && isCardPaused(card, planKey),
  };
}

export function useProfessionOptions() {
  return useQuery({
    queryKey: ["profession-options"],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("professions")
        .select("id, name, category")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateCard() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: { label: string; slug: string; company?: string | null; profession_id?: string | null }) => {
      const { data, error } = await supabase
        .from("cards")
        .insert({
          user_id: user!.id,
          label: input.label,
          slug: input.slug,
          company: input.company || null,
          profession_id: input.profession_id || null,
          is_primary: false,
          status: "draft",
          sections_json: DEFAULT_SECTIONS as unknown as Json,
          theme_json: {} as Json,
        } as any)
        .select("id, slug, label, company, profession_id, is_primary, status, updated_at")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (created) => {
      // Make the saved card selectable before mutateAsync opens it. A background
      // refetch must not make the switcher mistake its new id for a missing card.
      qc.setQueryData<MyCard[]>(["my-cards"], (cards = []) => [
        ...cards.filter((card) => card.id !== created.id),
        created as MyCard,
      ]);
      qc.invalidateQueries({ queryKey: ["my-cards"] });
      qc.invalidateQueries({ queryKey: ["cards"] });
      qc.invalidateQueries({ queryKey: ["public-card"] });
    },
  });
}

export function useUpdateCardMeta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; label?: string; slug?: string; company?: string | null; profession_id?: string | null }) => {
      const { id, ...rest } = input;
      const { error } = await supabase.from("cards").update(rest as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-cards"] });
      qc.invalidateQueries({ queryKey: ["cards"] });
      qc.invalidateQueries({ queryKey: ["public-card"] });
    },
  });
}

export function useSetPrimaryCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cardId: string) => {
      // One step on the server: the old main card moves to its own address, the chosen card takes over.
      const { error } = await supabase.rpc("set_primary_card" as any, { p_card_id: cardId } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-cards"] });
      qc.invalidateQueries({ queryKey: ["cards"] });
      qc.invalidateQueries({ queryKey: ["public-card"] });
    },
  });
}

export function useDeleteCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cardId: string) => {
      // The main card is never deleted from here; only an extra card can go.
      const { error } = await supabase.from("cards").delete().eq("id", cardId).eq("is_primary", false);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-cards"] });
      qc.invalidateQueries({ queryKey: ["cards"] });
      qc.invalidateQueries({ queryKey: ["public-card"] });
    },
  });
}

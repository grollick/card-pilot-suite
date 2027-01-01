import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { TRUST_BUCKET, trustTiles, type CardTrust, type TrustItem, type TrustTile } from "@/lib/trust";

/** Calls the Trust function; throws the plain message the server answered with. */
export async function trustApi(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("trust", { body });
  if (error) {
    let detail: any;
    try { detail = await (error as any).context?.json(); } catch { /* no response */ }
    throw new Error(detail?.error || "That didn't save. Please try again.");
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

/** The signed-in pro's own licence and insurance records. */
export function useMyTrustItems(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["trust-items", user?.id],
    enabled: !!user && enabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("trust_items").select("*").eq("user_id", user!.id);
      if (error) throw error;
      return (data ?? []) as TrustItem[];
    },
  });
}

/**
 * What a pro's card may show in its Trust panel, as the server answers it for anyone.
 * `available` is false when the account's plan has no Trust panel; `tiles` holds only what is true today.
 */
export function useCardTrust(userId: string | null | undefined, enabled = true): { available: boolean; tiles: TrustTile[] } {
  const { data } = useQuery({
    queryKey: ["card-trust", userId],
    enabled: !!userId && enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_card_trust", { p_user_id: userId });
      if (error) return null;
      return (data ?? null) as CardTrust | null;
    },
  });
  return useMemo(() => {
    const ok = !!data && typeof data === "object" && !Array.isArray(data);
    return { available: ok, tiles: ok ? trustTiles(data) : [] };
  }, [data]);
}

export function useTrustMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: trustApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trust-items"] });
      qc.invalidateQueries({ queryKey: ["card-trust"] });
    },
  });
}

/** A short-lived link to the pro's own document. Only they and admins can open it. */
export async function ownDocumentUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(TRUST_BUCKET).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) throw new Error("The document could not be opened.");
  return data.signedUrl;
}

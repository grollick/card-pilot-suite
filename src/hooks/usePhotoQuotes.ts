import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PHOTO_QUOTE_LIMITS } from "@/lib/photoQuote";

export interface PhotoQuote {
  id: string;
  lead_id: string | null;
  service: string;
  description: string;
  summary: string;
  created_at: string;
  /** Short-lived links to the private photos. Only the pro they were sent to can make these. */
  photos: { path: string; url: string }[];
}

type Row = { id: string; lead_id: string | null; project_type: string | null; description: string | null; pro_summary: string | null; created_at: string; photo_urls: string[] | null };

async function withPhotos(rows: Row[]): Promise<PhotoQuote[]> {
  const paths = rows.flatMap((r) => r.photo_urls ?? []);
  const { data: signed } = paths.length ? await supabase.storage.from("quote-photos").createSignedUrls(paths, 60 * 60) : { data: [] };
  const urlOf = new Map((signed ?? []).filter((s) => s.signedUrl && s.path).map((s) => [s.path as string, s.signedUrl]));
  return rows.map((r) => ({
    id: r.id, lead_id: r.lead_id, service: r.project_type ?? "", description: r.description ?? "", summary: r.pro_summary ?? "", created_at: r.created_at,
    photos: (r.photo_urls ?? []).filter((p) => urlOf.has(p)).map((p) => ({ path: p, url: urlOf.get(p)! })),
  }));
}

const COLUMNS = "id, lead_id, project_type, description, pro_summary, created_at, photo_urls";

/** The photo quotes a contact sent, newest first. */
export function usePhotoQuotes(leadId?: string | null) {
  return useQuery({
    queryKey: ["photo-quotes", leadId],
    enabled: !!leadId,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("quote_requests").select(COLUMNS).eq("lead_id", leadId!).eq("kind", "photo_quote").order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return withPhotos((data ?? []) as unknown as Row[]);
    },
  });
}

/** One photo quote, for the estimate builder. */
export function usePhotoQuote(quoteId?: string | null) {
  return useQuery({
    queryKey: ["photo-quote", quoteId],
    enabled: !!quoteId,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("quote_requests").select(COLUMNS).eq("id", quoteId!).eq("kind", "photo_quote").maybeSingle();
      if (error) throw error;
      return data ? (await withPhotos([data as unknown as Row]))[0] : null;
    },
  });
}

export function useSavePhotoQuoteSummary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, summary }: { id: string; summary: string }) => {
      const { error } = await supabase.from("quote_requests").update({ pro_summary: summary.trim().slice(0, PHOTO_QUOTE_LIMITS.summaryChars) || null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["photo-quotes"] }); qc.invalidateQueries({ queryKey: ["photo-quote"] }); },
    onError: () => toast.error("Couldn't save the summary. Please try again."),
  });
}

/** "Describe these photos": an AI draft for the pro to edit. Uses one of the month's AI requests. */
export function useDescribePhotoQuote() {
  return useMutation({
    mutationFn: async (quoteId: string): Promise<string> => {
      const { data, error } = await supabase.functions.invoke("photo-quote", { body: { action: "describe", quoteId } });
      if (error) {
        const ctx = (error as { context?: Response }).context;
        const detail = ctx && typeof ctx.clone === "function" ? await ctx.clone().json().catch(() => null) : null;
        throw new Error(typeof detail?.error === "string" ? detail.error : "The AI helper isn't available right now. You can write the summary yourself.");
      }
      if (!data?.ok || !data.summary) throw new Error(data?.message || "The AI helper isn't available right now. You can write the summary yourself.");
      return String(data.summary);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

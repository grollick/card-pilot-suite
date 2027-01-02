import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { customerReferralSettingsOf, type CustomerReferralSettings } from "@/lib/repeatBusiness";
import type { CardResults, CardResultsTeaser } from "@/lib/cardResults";

/** The numbers for "Your card's results". The server works them out; Free gets the top two only. */
export function useCardResults() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["card-results", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<CardResults | CardResultsTeaser> => {
      const { data, error } = await supabase.functions.invoke("card-growth", { body: { action: "results", offsetMin: -new Date().getTimezoneOffset() } });
      if (error) throw error;
      return data as CardResults | CardResultsTeaser;
    },
  });
}

/** The pro's customer-referral offer and how many customers have agreed to reminders. */
export function useRepeatSettings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["repeat-settings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [profile, consenting, services] = await Promise.all([
        supabase.from("profiles").select("customer_referral_settings, company, name").eq("id", user!.id).single(),
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("user_id", user!.id).not("reminder_consent_at" as never, "is", null),
        supabase.from("booking_services").select("id", { count: "exact", head: true }).eq("user_id", user!.id).eq("active", true).not("reminder_months" as never, "is", null),
      ]);
      if (profile.error) throw profile.error;
      const row = profile.data as unknown as { customer_referral_settings: unknown; company: string | null; name: string | null };
      return {
        referral: customerReferralSettingsOf(row.customer_referral_settings),
        business: (row.company || row.name || "").trim(),
        consenting: consenting.count ?? 0,
        servicesWithReminder: services.count ?? 0,
      };
    },
  });
}

export function useSaveReferralSettings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (next: CustomerReferralSettings) => {
      // Saved as typed; the shared rules decide whether it counts as on (a reward is needed).
      const clean = { enabled: next.enabled === true, reward: customerReferralSettingsOf({ ...next, enabled: true }).reward, expiresOn: customerReferralSettingsOf(next).expiresOn };
      const { error } = await supabase.from("profiles").update({ customer_referral_settings: clean as never } as never).eq("id", user!.id);
      if (error) throw error;
      return clean;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["repeat-settings"] }); },
    onError: () => toast.error("Couldn't save your referral settings. Please try again."),
  });
}

export interface CustomerReferralRow {
  id: string; reward_text: string; created_at: string; referrer_rewarded_at: string | null; friend_rewarded_at: string | null;
  referrer_lead_id: string; referred_lead_id: string;
  referrer: { name: string | null } | null; friend: { name: string | null } | null;
}

/** The pro's customer referrals, newest first; for one contact when a lead id is given. */
export function useCustomerReferrals(leadId?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["customer-referrals", user?.id, leadId ?? "all"],
    enabled: !!user,
    queryFn: async (): Promise<CustomerReferralRow[]> => {
      let q = supabase.from("customer_referrals" as never)
        .select("id,reward_text,created_at,referrer_rewarded_at,friend_rewarded_at,referrer_lead_id,referred_lead_id,referrer:leads!customer_referrals_referrer_lead_id_fkey(name),friend:leads!customer_referrals_referred_lead_id_fkey(name)")
        .eq("user_id", user!.id).order("created_at", { ascending: false }).limit(100);
      if (leadId) q = q.or(`referrer_lead_id.eq.${leadId},referred_lead_id.eq.${leadId}`);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as CustomerReferralRow[];
    },
  });
}

export function useMarkReward() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; who: "referrer" | "friend"; given: boolean }) => {
      const { error } = await supabase.functions.invoke("card-growth", { body: { action: "reward", ...input } });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customer-referrals"] }); },
    onError: () => toast.error("Couldn't save that. Please try again."),
  });
}

/** One contact's reminder consent, and their share link when the pro asks for it. */
export function useContactRepeat(leadId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["contact-repeat", leadId],
    enabled: !!user && !!leadId,
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("reminder_consent_at, reminder_consent_source" as never).eq("id", leadId).maybeSingle();
      if (error) throw error;
      return (data ?? { reminder_consent_at: null, reminder_consent_source: null }) as unknown as { reminder_consent_at: string | null; reminder_consent_source: string | null };
    },
  });
}

export function useStopReminders(leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("leads").update({ reminder_consent_at: null } as never).eq("id", leadId);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contact-repeat", leadId] }); qc.invalidateQueries({ queryKey: ["repeat-settings"] }); toast.success("Reminders are off for this customer"); },
    onError: () => toast.error("Couldn't save that. Please try again."),
  });
}

export async function shareLinkFor(leadId: string): Promise<{ active: boolean; link?: string; reward?: string }> {
  const { data, error } = await supabase.functions.invoke("card-growth", { body: { action: "share_link", leadId } });
  if (error) throw error;
  return data as { active: boolean; link?: string; reward?: string };
}

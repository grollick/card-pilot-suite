import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export const emailConfirmationKey = (userId?: string) => ["email-confirmation", userId];

/**
 * Whether the signed-in pro still has to confirm their email. Unknown (loading or a failed read)
 * counts as confirmed here so nothing flashes; the server enforces the rule either way.
 */
export function useEmailConfirmation() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: emailConfirmationKey(user?.id),
    enabled: !!user,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("email_confirmed_at").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data ? !!data.email_confirmed_at : true;
    },
  });
  return { unconfirmed: data === false, email: user?.email ?? "" };
}

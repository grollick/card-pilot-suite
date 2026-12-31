import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { pwaLandingPath, PWA_SOURCE } from "@/lib/pwa";

/**
 * The homepage, except when the home-screen icon opened it (?source=pwa): then a signed-in pro goes
 * to the dashboard and everyone else to Find a pro.
 */
export default function PwaOpenRoute({ children }: { children: ReactNode }) {
  const { search } = useLocation();
  const { user, loading } = useAuth();
  const fromIcon = new URLSearchParams(search).get("source") === PWA_SOURCE;
  const [isCustomerAccount, setIsCustomerAccount] = useState<boolean | null>(null);

  useEffect(() => {
    if (!fromIcon || loading) return;
    if (!user) { setIsCustomerAccount(false); return; }
    let live = true;
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "client").limit(1)
      .then(({ data }) => { if (live) setIsCustomerAccount(!!data?.length); }, () => { if (live) setIsCustomerAccount(false); });
    return () => { live = false; };
  }, [fromIcon, loading, user]);

  if (!fromIcon) return <>{children}</>;
  if (loading || isCustomerAccount === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" role="status" aria-label="Opening guzzl.pro">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  return <Navigate to={pwaLandingPath({ search, signedIn: !!user, isCustomerAccount }) ?? "/"} replace />;
}

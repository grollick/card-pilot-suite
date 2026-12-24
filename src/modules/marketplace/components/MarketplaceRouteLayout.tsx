import { Loader2 } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";

export default function MarketplaceRouteLayout() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  // The customer Find a pro pages are public landing pages with their own header, for everyone.
  const path = pathname.replace(/\/+$/, "");
  if (path === "/marketplace" || path === "/marketplace/services") return <Outlet />;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return <Outlet />;
  }

  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
}

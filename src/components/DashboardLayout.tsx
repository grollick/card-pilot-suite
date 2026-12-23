import type { ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Outlet } from "react-router-dom";
import TopBar from "@/components/TopBar";
import ProductTour from "@/components/ProductTour";
import FirstFiveMinutes from "@/components/FirstFiveMinutes";
import FloatingHelpButton from "@/components/FloatingHelpButton";
import UpgradeTriggers from "@/components/UpgradeTriggers";
import BetaStatusBanner from "@/components/BetaStatusBanner";
import BetaFeedbackWidget from "@/components/BetaFeedbackWidget";
import PullToRefresh from "@/components/PullToRefresh";
import ConfirmEmailBanner from "@/components/ConfirmEmailBanner";

interface DashboardLayoutProps {
  children?: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 overflow-auto flex flex-col min-w-0">
          <TopBar />
          <PullToRefresh>
            <div className="p-4 pb-20 md:p-6 lg:p-8">
              <ConfirmEmailBanner />
              <BetaStatusBanner />
              {children ?? <Outlet />}
            </div>
          </PullToRefresh>
        </div>
      </div>
      <FirstFiveMinutes />
      <ProductTour />
      <FloatingHelpButton />
      <UpgradeTriggers />
      <BetaFeedbackWidget />
    </SidebarProvider>
  );
}

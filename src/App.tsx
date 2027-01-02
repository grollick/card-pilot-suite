import NotificationWatcher from "@/modules/notifications/components/NotificationWatcher";
import { lazy, Suspense } from "react";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/siteSchema";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import PwaOpenRoute from "@/components/pwa/PwaOpenRoute";
import OfflineGate from "@/components/pwa/OfflineGate";
import { OrgProvider } from "@/contexts/OrgContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useIsAdmin } from "@/hooks/useAdminStats";
import { Loader2 } from "lucide-react";
import AdminScreenshotTool from "@/components/AdminScreenshotTool";
import PointerEventsRecovery from "@/components/PointerEventsRecovery";

// ── Public routes — most eagerly loaded for fast render ──
import LegalPage from "@/modules/public/pages/LegalPage";
import HandleOrSeoRoute from "@/modules/public/pages/HandleOrSeoRoute";
import PublicCard from "@/modules/public/pages/PublicCard";


// ── Public routes — lazy loaded (heavier) ──
const PublicBooking = lazy(() => import("@/modules/public/pages/PublicBooking"));
const PublicEstimatePage = lazy(() => import("@/modules/public/pages/PublicEstimatePage"));
const QRLanding = lazy(() => import("@/modules/public/pages/QRLanding"));
const ProductsPage = lazy(() => import("@/modules/public/pages/ProductsPage"));
const DiscoverPage = lazy(() => import("@/modules/public/pages/DiscoverPage"));
const OnDutyMapPage = lazy(() => import("@/modules/public/pages/OnDutyMapPage"));
const RequestServicePage = lazy(() => import("@/modules/public/pages/RequestServicePage"));
const PublicSite = lazy(() => import("@/modules/public/pages/PublicSite"));
const DemoCardPreview = lazy(() => import("@/modules/public/pages/DemoCardPreview"));
const DemoLayout = lazy(() => import("@/modules/demo/components/DemoLayout"));
const DemoDashboard = lazy(() => import("@/modules/demo/pages/DemoDashboard"));
const DemoCard = lazy(() => import("@/modules/demo/pages/DemoCard"));
const DemoBookings = lazy(() => import("@/modules/demo/pages/DemoBookings"));
const DemoLeads = lazy(() => import("@/modules/demo/pages/DemoLeads"));
const DemoDocument = lazy(() => import("@/modules/demo/pages/DemoDocument"));
const SecurityPage = lazy(() => import("@/modules/public/pages/SecurityPage"));
const AboutPage = lazy(() => import("@/modules/landing/pages/AboutPage"));
const BlogListPage = lazy(() => import("@/modules/blog/pages/BlogListPage"));
const BlogArticlePage = lazy(() => import("@/modules/blog/pages/BlogArticlePage"));
const ReferralRedirect = lazy(() => import("@/modules/public/pages/ReferralRedirect"));

// Client Portal — loaded eagerly (public, token-based)
const ClientPortal = lazy(() => import("@/modules/portal/pages/ClientPortal"));
const PublicProjectPage = lazy(() => import("@/modules/public/pages/PublicProjectPage"));
const PublicInvoicePage = lazy(() => import("@/modules/public/pages/PublicInvoicePage"));

// Client Portal v2 — authenticated client dashboard
const ClientAuthPage = lazy(() => import("@/modules/client/pages/ClientAuthPage"));
const ClientDashboard = lazy(() => import("@/modules/client/pages/ClientDashboard"));
const ClientProtectedRoute = lazy(() => import("@/modules/client/components/ClientProtectedRoute"));

// ── Auth & marketing — loaded eagerly (small) ──
import LandingPage from "@/modules/landing/pages/LandingPage";
import IndustryLandingPage from "@/modules/landing/pages/IndustryLandingPage";
import PricingPage from "@/modules/pricing/pages/PricingPage";
import AuthPage from "@/modules/auth/pages/AuthPage";
import ForgotPassword from "@/modules/auth/pages/ForgotPassword";
import ResetPassword from "@/modules/auth/pages/ResetPassword";
import ConfirmEmailPage from "@/modules/auth/pages/ConfirmEmailPage";
import NotFound from "@/modules/shared/pages/NotFound";

// ── Onboarding ──
const Onboarding = lazy(() => import("@/modules/onboarding/pages/Onboarding"));

// ── Dashboard shell ──
const DashboardLayout = lazy(() => import("@/components/DashboardLayout"));

// ── Module pages — lazy loaded, auth-gated ──

// Dashboard
const DashboardHome = lazy(() => import("@/modules/dashboard/pages/DashboardHome"));
const DutyPage = lazy(() => import("@/modules/dashboard/pages/DutyPage"));
const LoyaltyPage = lazy(() => import("@/modules/dashboard/pages/LoyaltyPage"));

// Card Builder
const CardBuilder = lazy(() => import("@/modules/card/pages/CardBuilder"));
const QRBusinessCard = lazy(() => import("@/modules/card/pages/QRBusinessCard"));
const InstantCardPage = lazy(() => import("@/modules/card/pages/InstantCardPage"));
const TemplateGalleryPage = lazy(() => import("@/modules/card/pages/TemplateGalleryPage"));

// CRM
const ContactsPage = lazy(() => import("@/modules/crm/pages/ContactsPage"));
const ContactDetail = lazy(() => import("@/modules/crm/pages/ContactDetail"));
const PipelinePage = lazy(() => import("@/modules/crm/pages/PipelinePage"));
const TasksPage = lazy(() => import("@/modules/crm/pages/TasksPage"));
const ScanBusinessCard = lazy(() => import("@/modules/crm/pages/ScanBusinessCard"));

// Booking
const BookingManager = lazy(() => import("@/modules/booking/pages/BookingManager"));

// Estimates
const EstimatesPage = lazy(() => import("@/modules/estimates/pages/EstimatesPage"));

// Jobs
const JobsPage = lazy(() => import("@/modules/jobs/pages/JobsPage"));
const JobDetailPage = lazy(() => import("@/modules/jobs/pages/JobDetailPage"));
const JobPipelinePage = lazy(() => import("@/modules/jobs/pages/JobPipelinePage"));

// Invoices
const InvoicesPage = lazy(() => import("@/modules/invoices/pages/InvoicesPage"));
const InvoiceDetailPage = lazy(() => import("@/modules/invoices/pages/InvoiceDetailPage"));

// Recurring
const RecurringPlansPage = lazy(() => import("@/modules/recurring/pages/RecurringPlansPage"));
const RecurringPlanDetailPage = lazy(() => import("@/modules/recurring/pages/RecurringPlanDetailPage"));

// Marketing
const EmailMarketing = lazy(() => import("@/modules/marketing/pages/EmailMarketing"));
const EmailDashboardPage = lazy(() => import("@/modules/marketing/pages/EmailDashboardPage"));
const SocialScheduler = lazy(() => import("@/modules/marketing/pages/SocialScheduler"));
const PostDesigner = lazy(() => import("@/modules/marketing/pages/PostDesigner"));
const ContentPage = lazy(() => import("@/modules/marketing/pages/ContentPage"));
const PromotionsPage = lazy(() => import("@/modules/marketing/pages/PromotionsPage"));
const ReferralsPage = lazy(() => import("@/modules/marketing/pages/ReferralsPage"));
const AutomationPage = lazy(() => import("@/modules/marketing/pages/AutomationPage"));
const AutoCampaignsPage = lazy(() => import("@/modules/marketing/pages/AutoCampaignsPage"));
const AutopilotPage = lazy(() => import("@/modules/automation/pages/AutopilotPage"));
const QRCampaignsPage = lazy(() => import("@/modules/marketing/pages/QRCampaignsPage"));
const BoostPage = lazy(() => import("@/modules/marketing/pages/BoostPage"));

// Analytics
const Analytics = lazy(() => import("@/modules/analytics/pages/Analytics"));
const CardResultsPage = lazy(() => import("@/modules/repeat/pages/CardResultsPage"));
const GrowthDashboard = lazy(() => import("@/modules/analytics/pages/GrowthDashboard"));
const CardViewersPage = lazy(() => import("@/modules/analytics/pages/CardViewersPage"));
const RevenueForecast = lazy(() => import("@/modules/analytics/pages/RevenueForecast"));
const IndustryInsightsPage = lazy(() => import("@/modules/analytics/pages/IndustryInsightsPage"));

// Marketplace
const ProjectsPage = lazy(() => import("@/modules/marketplace/pages/ProjectsPage"));
const ReviewsPage = lazy(() => import("@/modules/marketplace/pages/ReviewsPage"));
const MarketplacePerformancePage = lazy(() => import("@/modules/marketplace/pages/MarketplacePerformancePage"));
const JobRequestsPage = lazy(() => import("@/modules/marketplace/pages/JobRequestsPage"));
const RequestStatusPage = lazy(() => import("@/modules/public/pages/RequestStatusPage"));
const ReviewLanding = lazy(() => import("@/modules/public/pages/ReviewLanding"));

// Public Marketplace
// The earlier marketplace home is kept in MarketplaceHome.tsx; /marketplace now shows the customer Find a pro page.
const FindAProPage = lazy(() => import("@/modules/marketplace/pages/FindAProPage"));
const AllServicesPage = lazy(() => import("@/modules/marketplace/pages/AllServicesPage"));
const CategoryResultsPage = lazy(() => import("@/modules/marketplace/pages/CategoryResults"));
const BusinessProfilePage = lazy(() => import("@/modules/marketplace/pages/BusinessProfile"));
const BookingFlowPage = lazy(() => import("@/modules/marketplace/pages/BookingFlow"));
const PostBookingPage = lazy(() => import("@/modules/marketplace/pages/PostBooking"));
const ProviderDashboardPage = lazy(() => import("@/modules/marketplace/pages/ProviderDashboard"));
const BusinessOnboardingPage = lazy(() => import("@/modules/marketplace/pages/BusinessOnboardingPage"));
const FirstTimeDashboard = lazy(() => import("@/modules/marketplace/pages/FirstTimeDashboard"));
const MarketplaceRouteLayout = lazy(() => import("@/modules/marketplace/components/MarketplaceRouteLayout"));

// AI Assistant
const AssistantPage = lazy(() => import("@/modules/assistant/pages/AssistantPage"));
const AgencyDashboard = lazy(() => import("@/modules/agency/pages/AgencyDashboard"));

// App Marketplace
const MarketplacePage = lazy(() => import("@/modules/apps/pages/MarketplacePage"));

// Team
const TeamManagementPage = lazy(() => import("@/modules/team/pages/TeamManagementPage"));
const TechDashboardPage = lazy(() => import("@/modules/team/pages/TechDashboardPage"));
const LeadRoutingPage = lazy(() => import("@/modules/team/pages/LeadRoutingPage"));
const TeamCardsPage = lazy(() => import("@/modules/team/pages/TeamCardsPage"));

// Expenses
const ExpensesPage = lazy(() => import("@/modules/expenses/pages/ExpensesPage"));

// Settings
const SettingsPage = lazy(() => import("@/modules/settings/pages/SettingsPage"));
const PlansPage = lazy(() => import("@/modules/billing/pages/PlansPage"));
const AdminPage = lazy(() => import("@/modules/settings/pages/AdminPage"));
const AdminNotificationsPage = lazy(() => import("@/modules/notifications/pages/AdminNotificationsPage"));
const AdminTrustReviewsPage = lazy(() => import("@/modules/trust/pages/AdminTrustReviewsPage"));
const PlatformAdminDashboard = lazy(() => import("@/modules/admin/pages/PlatformAdminDashboard"));
const AdminMarketingDashboard = lazy(() => import("@/modules/admin/pages/AdminMarketingDashboard"));
const LandingPageManager = lazy(() => import("@/modules/admin/pages/LandingPageManager"));
const SalesCrmPage = lazy(() => import("@/modules/admin/pages/SalesCrmPage"));
const UserPageBuilder = lazy(() => import("@/modules/website/pages/UserPageBuilder"));
const TeamPage = lazy(() => import("@/modules/settings/pages/TeamPage"));

// Feedback
const BugReviewPage = lazy(() => import("@/modules/feedback/pages/BugReviewPage"));

// Help
const HelpCenter = lazy(() => import("@/modules/help/pages/HelpCenter"));

const LazyFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
  </div>
);

/** Wrap lazy-loaded routes in error boundary + suspense */
function LazyRoute({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<LazyFallback />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

/** Wrap admin-only routes — redirects non-admins */
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { data: isAdmin, isLoading } = useIsAdmin();
  if (isLoading) return <LazyFallback />;
  if (!isAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}


function LandingRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/", search, hash }} replace />;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: (failureCount, error: any) => {
        // Don't retry on 4xx errors (auth, not found, validation)
        if (error?.status >= 400 && error?.status < 500) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

const App = () => (
  <ErrorBoundary fullPage>
  <ThemeProvider attribute="class" defaultTheme="light" storageKey="guzzl-pro-theme">
  <HelmetProvider>
  {/* Site-wide defaults; a page's own Helmet replaces them, so no page carries two descriptions. */}
  <Helmet>
    <title>{SITE_TITLE}</title>
    <meta name="description" content={SITE_DESCRIPTION} />
    <meta property="og:title" content={SITE_TITLE} />
    <meta property="og:description" content={SITE_DESCRIPTION} />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="https://guzzl.pro/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={SITE_TITLE} />
    <meta name="twitter:description" content={SITE_DESCRIPTION} />
    <meta name="twitter:image" content="https://guzzl.pro/og-image.png" />
  </Helmet>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PointerEventsRecovery />
        <OfflineGate>
        <AuthProvider>
          <OrgProvider>
          <NotificationWatcher />
          <Routes>
            {/* Auth & marketing */}
            <Route path="/" element={<PwaOpenRoute><LandingPage /></PwaOpenRoute>} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/confirm-email" element={<ConfirmEmailPage />} />
            <Route path="/onboarding" element={
              <ProtectedRoute><LazyRoute><Onboarding /></LazyRoute></ProtectedRoute>
            } />

            {/* Industry landing pages */}
            <Route path="/for/:industry" element={<IndustryLandingPage />} />
            <Route path="/get-started" element={<LandingRedirect />} />
            <Route path="/new-hero" element={<LandingRedirect />} />

            {/* Demo cards — no auth */}
            {/* Public "Try the demo": real-looking pro screens on sample data, no sign-in, nothing saved */}
            <Route path="/demo" element={<LazyRoute><DemoLayout /></LazyRoute>}>
              <Route index element={<LazyRoute><DemoDashboard /></LazyRoute>} />
              <Route path="card" element={<LazyRoute><DemoCard /></LazyRoute>} />
              <Route path="bookings" element={<LazyRoute><DemoBookings /></LazyRoute>} />
              <Route path="leads" element={<LazyRoute><DemoLeads /></LazyRoute>} />
              <Route path="estimates/:number" element={<LazyRoute><DemoDocument kind="estimate" /></LazyRoute>} />
              <Route path="invoices/:number" element={<LazyRoute><DemoDocument kind="invoice" /></LazyRoute>} />
            </Route>
            <Route path="/demo/:slug" element={<LazyRoute><DemoCardPreview /></LazyRoute>} />

            {/* Public routes — no auth required */}
            <Route path="/q/:campaign" element={<LazyRoute><QRLanding /></LazyRoute>} />
            <Route path="/book/:handle" element={<LazyRoute><PublicBooking /></LazyRoute>} />
            <Route path="/estimate/:token" element={<LazyRoute><PublicEstimatePage /></LazyRoute>} />
            {/* Products page is hidden for now. To switch it back on, use: <LazyRoute><ProductsPage /></LazyRoute> */}
            <Route path="/products" element={<Navigate to="/" replace />} />
            <Route path="/privacy" element={<LegalPage pageKey="privacy" />} />
            <Route path="/terms" element={<LegalPage pageKey="terms" />} />
            <Route path="/security" element={<LazyRoute><SecurityPage /></LazyRoute>} />
            <Route path="/about" element={<LazyRoute><AboutPage /></LazyRoute>} />
            <Route path="/blog" element={<LazyRoute><BlogListPage /></LazyRoute>} />
            <Route path="/blog/:slug" element={<LazyRoute><BlogArticlePage /></LazyRoute>} />
            <Route path="/site/:handle" element={<LazyRoute><PublicSite /></LazyRoute>} />
            <Route path="/discover" element={<LazyRoute><DiscoverPage /></LazyRoute>} />
            <Route path="/discover/map" element={<Navigate to="/app/discover-map" replace />} />
            <Route path="/discover/:profession" element={<LazyRoute><DiscoverPage /></LazyRoute>} />
            <Route path="/discover/:profession/:city" element={<LazyRoute><DiscoverPage /></LazyRoute>} />
            <Route path="/request-service" element={<LazyRoute><RequestServicePage /></LazyRoute>} />
            <Route path="/request-status/:token" element={<LazyRoute><RequestStatusPage /></LazyRoute>} />
            <Route path="/review/:handle" element={<LazyRoute><ReviewLanding /></LazyRoute>} />
            <Route path="/project/:projectId" element={<LazyRoute><PublicProjectPage /></LazyRoute>} />
            <Route path="/portal/:token" element={<LazyRoute><ClientPortal /></LazyRoute>} />
            <Route path="/pay/:token" element={<LazyRoute><PublicInvoicePage /></LazyRoute>} />
            <Route path="/ref/:code" element={<ReferralRedirect />} />

            {/* Public Marketplace */}
            <Route path="/marketplace" element={<LazyRoute><MarketplaceRouteLayout /></LazyRoute>}>
              <Route index element={<LazyRoute><FindAProPage /></LazyRoute>} />
              <Route path="services" element={<LazyRoute><AllServicesPage /></LazyRoute>} />
              <Route path="category/:category" element={<LazyRoute><CategoryResultsPage /></LazyRoute>} />
              <Route path="search" element={<LazyRoute><CategoryResultsPage /></LazyRoute>} />
              <Route path=":slug" element={<LazyRoute><BusinessProfilePage /></LazyRoute>} />
              <Route path=":slug/book" element={<LazyRoute><BookingFlowPage /></LazyRoute>} />
              <Route path=":slug/post-booking" element={<LazyRoute><PostBookingPage /></LazyRoute>} />
            </Route>

            {/* Client Portal v2 — authenticated */}
            <Route path="/client/auth" element={<LazyRoute><ClientAuthPage /></LazyRoute>} />
            <Route path="/client" element={
              <LazyRoute>
                <Suspense fallback={<LazyFallback />}>
                  <ClientProtectedRoute>
                    <ClientDashboard />
                  </ClientProtectedRoute>
                </Suspense>
              </LazyRoute>
            } />

            <Route path="/app" element={
              <ProtectedRoute><LazyRoute><DashboardLayout /></LazyRoute></ProtectedRoute>
            }>
              <Route index element={<LazyRoute><DashboardHome /></LazyRoute>} />
              <Route path="dashboard" element={<LazyRoute><DashboardHome /></LazyRoute>} />
              <Route path="card/qr" element={<LazyRoute><QRBusinessCard /></LazyRoute>} />
              <Route path="card/instant" element={<LazyRoute><InstantCardPage /></LazyRoute>} />
              <Route path="card" element={<LazyRoute><CardBuilder /></LazyRoute>} />
              <Route path="templates" element={<LazyRoute><TemplateGalleryPage /></LazyRoute>} />
              <Route path="contacts" element={<LazyRoute><ContactsPage /></LazyRoute>} />
              <Route path="contacts/:id" element={<LazyRoute><ContactDetail /></LazyRoute>} />
              <Route path="pipeline" element={<LazyRoute><PipelinePage /></LazyRoute>} />
              <Route path="tasks" element={<LazyRoute><TasksPage /></LazyRoute>} />
              <Route path="scan-card" element={<LazyRoute><ScanBusinessCard /></LazyRoute>} />
              <Route path="scan-card/review" element={<Navigate to="/app/scan-card" replace />} />
              <Route path="bookings" element={<LazyRoute><BookingManager /></LazyRoute>} />
              <Route path="email" element={<LazyRoute><EmailMarketing /></LazyRoute>} />
              <Route path="email-dashboard" element={<LazyRoute><EmailDashboardPage /></LazyRoute>} />
              <Route path="social" element={<LazyRoute><SocialScheduler /></LazyRoute>} />
              <Route path="post-designer" element={<LazyRoute><PostDesigner /></LazyRoute>} />
              <Route path="content" element={<LazyRoute><ContentPage /></LazyRoute>} />
              <Route path="analytics" element={<LazyRoute><Analytics /></LazyRoute>} />
              <Route path="results" element={<LazyRoute><CardResultsPage /></LazyRoute>} />
              <Route path="growth" element={<LazyRoute><GrowthDashboard /></LazyRoute>} />
              <Route path="automation" element={<LazyRoute><AutomationPage /></LazyRoute>} />
              <Route path="auto-campaigns" element={<LazyRoute><AutoCampaignsPage /></LazyRoute>} />
              <Route path="autopilot" element={<LazyRoute><AutopilotPage /></LazyRoute>} />
              <Route path="qr-campaigns" element={<LazyRoute><QRCampaignsPage /></LazyRoute>} />
              <Route path="settings" element={<LazyRoute><SettingsPage /></LazyRoute>} />
              <Route path="plans" element={<LazyRoute><PlansPage /></LazyRoute>} />
              <Route path="team" element={<LazyRoute><TeamPage /></LazyRoute>} />
              <Route path="viewers" element={<LazyRoute><CardViewersPage /></LazyRoute>} />
              <Route path="revenue" element={<LazyRoute><RevenueForecast /></LazyRoute>} />
              <Route path="industry-insights" element={<LazyRoute><IndustryInsightsPage /></LazyRoute>} />
              <Route path="promotions" element={<LazyRoute><PromotionsPage /></LazyRoute>} />
              <Route path="referrals" element={<LazyRoute><ReferralsPage /></LazyRoute>} />
              <Route path="boost" element={<LazyRoute><BoostPage /></LazyRoute>} />
              <Route path="projects" element={<LazyRoute><ProjectsPage /></LazyRoute>} />
              <Route path="reviews" element={<LazyRoute><ReviewsPage /></LazyRoute>} />
              <Route path="duty" element={<LazyRoute><DutyPage /></LazyRoute>} />
              <Route path="loyalty" element={<LazyRoute><LoyaltyPage /></LazyRoute>} />
              <Route path="marketplace-performance" element={<LazyRoute><MarketplacePerformancePage /></LazyRoute>} />
              <Route path="marketplace-hub" element={<LazyRoute><ProviderDashboardPage /></LazyRoute>} />
              <Route path="business-onboarding" element={<LazyRoute><BusinessOnboardingPage /></LazyRoute>} />
              <Route path="first-time" element={<LazyRoute><FirstTimeDashboard /></LazyRoute>} />
              <Route path="job-requests" element={<LazyRoute><JobRequestsPage /></LazyRoute>} />
              <Route path="estimates" element={<LazyRoute><EstimatesPage /></LazyRoute>} />
              <Route path="jobs" element={<LazyRoute><JobsPage /></LazyRoute>} />
              <Route path="jobs/:id" element={<LazyRoute><JobDetailPage /></LazyRoute>} />
              <Route path="job-pipeline" element={<LazyRoute><JobPipelinePage /></LazyRoute>} />
              <Route path="invoices" element={<LazyRoute><InvoicesPage /></LazyRoute>} />
              <Route path="invoices/:id" element={<LazyRoute><InvoiceDetailPage /></LazyRoute>} />
              <Route path="recurring" element={<LazyRoute><RecurringPlansPage /></LazyRoute>} />
              <Route path="recurring/:id" element={<LazyRoute><RecurringPlanDetailPage /></LazyRoute>} />
              <Route path="assistant" element={<LazyRoute><AssistantPage /></LazyRoute>} />
              <Route path="agency" element={<LazyRoute><AgencyDashboard /></LazyRoute>} />
              <Route path="marketplace" element={<LazyRoute><MarketplacePage /></LazyRoute>} />
              <Route path="admin-notifications" element={<AdminRoute><LazyRoute><AdminNotificationsPage /></LazyRoute></AdminRoute>} />
              <Route path="admin-trust" element={<AdminRoute><LazyRoute><AdminTrustReviewsPage /></LazyRoute></AdminRoute>} />
              <Route path="admin" element={<AdminRoute><LazyRoute><AdminPage /></LazyRoute></AdminRoute>} />
              <Route path="platform-admin" element={<AdminRoute><LazyRoute><PlatformAdminDashboard /></LazyRoute></AdminRoute>} />
              <Route path="admin-marketing" element={<AdminRoute><LazyRoute><AdminMarketingDashboard /></LazyRoute></AdminRoute>} />
              <Route path="landing-pages" element={<AdminRoute><LazyRoute><LandingPageManager /></LazyRoute></AdminRoute>} />
              <Route path="page-builder" element={<LazyRoute><UserPageBuilder /></LazyRoute>} />
              <Route path="sales-crm" element={<AdminRoute><LazyRoute><SalesCrmPage /></LazyRoute></AdminRoute>} />
              <Route path="team-management" element={<LazyRoute><TeamManagementPage /></LazyRoute>} />
              <Route path="tech-dashboard" element={<LazyRoute><TechDashboardPage /></LazyRoute>} />
              <Route path="lead-routing" element={<LazyRoute><LeadRoutingPage /></LazyRoute>} />
              <Route path="team-cards" element={<LazyRoute><TeamCardsPage /></LazyRoute>} />
              <Route path="expenses" element={<LazyRoute><ExpensesPage /></LazyRoute>} />
              <Route path="bugs" element={<LazyRoute><BugReviewPage /></LazyRoute>} />
              <Route path="help" element={<LazyRoute><HelpCenter /></LazyRoute>} />
              <Route path="discover-map" element={<LazyRoute><OnDutyMapPage /></LazyRoute>} />
            </Route>

            {/* Public card OR SEO landing — smart routing */}
            <Route path="/:handle" element={<HandleOrSeoRoute />} />
            {/* Additional cards under the same handle: /handle/plumbing */}
            <Route path="/:handle/:cardSlug" element={<LazyRoute><PublicCard /></LazyRoute>} />


            <Route path="*" element={<NotFound />} />
          </Routes>
          <AdminScreenshotTool />
          </OrgProvider>
        </AuthProvider>
        </OfflineGate>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </HelmetProvider>
  </ThemeProvider>
  </ErrorBoundary>
);

export default App;

import {
  LayoutDashboard, Users, Briefcase, UserCheck, Megaphone, Settings,
  ChevronLeft, LogOut, Globe, ChevronRight, HelpCircle,
  Inbox, FileText, Calendar, Kanban,
  ClipboardList, RefreshCw, DollarSign,
  UserCircle, Star, ScanLine,
  Mail, Share2, Gift, BarChart3, QrCode, Tag, Zap, Palette,
  Bot, Eye, CreditCard, Package, Building2, CheckSquare,
  Shield, Sparkles, ExternalLink, Bell, MapPin, Bug,
} from "lucide-react";
import ClientSwitcher from "@/modules/agency/components/ClientSwitcher";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { useIsAdmin } from "@/hooks/useAdminStats";
import { useProfileCache } from "@/hooks/useProfileCache";
import { useJobRequestStats } from "@/hooks/useJobRequests";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarHeader, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";
import Tip from "@/components/Tip";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import { useShowAllTools } from "@/hooks/useShowAllTools";

/* ── Navigation structure ── */

type NavItem = { title: string; url: string; icon: any; end?: boolean; glowKey?: string };

const coreItems: NavItem[] = [
  { title: "Dashboard", url: "/app", icon: LayoutDashboard, end: true },
  { title: "Card Editor", url: "/app/card", icon: CreditCard },
  { title: "Contacts", url: "/app/contacts", icon: Inbox },
  { title: "Job Requests", url: "/app/job-requests", icon: Bell, glowKey: "job-requests" },
  { title: "Pipeline", url: "/app/pipeline", icon: Kanban },
  { title: "Bookings", url: "/app/bookings", icon: Calendar },
  { title: "Estimates", url: "/app/estimates", icon: FileText },
  { title: "Invoices", url: "/app/invoices", icon: DollarSign },
  { title: "Reviews", url: "/app/reviews", icon: Star },
  { title: "Card results", url: "/app/results", icon: BarChart3 },
];

/* Everything below lives under "More tools", hidden unless enabled in Settings */
const quickItems: NavItem[] = [
  { title: "AI Assistant", url: "/app/assistant", icon: Sparkles },
];

const crmItems = [
  { title: "Scan Card", url: "/app/scan-card", icon: ScanLine },
  { title: "Tasks", url: "/app/tasks", icon: CheckSquare },
  { title: "Loyalty", url: "/app/loyalty", icon: Gift },
];

const jobsItems = [
  { title: "Active Jobs", url: "/app/jobs", icon: Briefcase },
  { title: "Job Pipeline", url: "/app/job-pipeline", icon: ClipboardList },
  { title: "Projects", url: "/app/projects", icon: Briefcase },
  { title: "Recurring", url: "/app/recurring", icon: RefreshCw },
];

const moneyItems = [
  { title: "Revenue", url: "/app/revenue", icon: DollarSign },
  { title: "Expenses", url: "/app/expenses", icon: DollarSign },
];

const marketingItems = [
  { title: "Growth Hub", url: "/app/growth", icon: BarChart3 },
  { title: "Social Media", url: "/app/social", icon: Share2 },
  { title: "Post Designer", url: "/app/post-designer", icon: Palette },
  { title: "Email", url: "/app/email", icon: Mail },
  { title: "Campaigns", url: "/app/auto-campaigns", icon: Zap },
  { title: "Promotions", url: "/app/promotions", icon: Tag },
  { title: "Referrals", url: "/app/referrals", icon: Gift },
  { title: "Analytics", url: "/app/analytics", icon: BarChart3 },
];

const brandItems = [
  { title: "Templates", url: "/app/templates", icon: Palette },
  { title: "Page Builder", url: "/app/page-builder", icon: Globe },
  { title: "QR Campaigns", url: "/app/qr-campaigns", icon: QrCode },
  { title: "Card Viewers", url: "/app/viewers", icon: Eye },
  { title: "Boost", url: "/app/boost", icon: Zap },
];

const teamItems = [
  { title: "Members", url: "/app/team-management", icon: Users },
  { title: "Team Cards", url: "/app/team-cards", icon: CreditCard },
  { title: "Lead Routing", url: "/app/lead-routing", icon: Inbox },
  { title: "Agency", url: "/app/agency", icon: Building2 },
];

const discoverItems = [
  { title: "Marketplace", url: "/app/discover-map", icon: MapPin },
  { title: "App Store", url: "/app/marketplace", icon: Package },
];

const adminOnlyItems = [
  { title: "Admin", url: "/app/admin", icon: Shield },
  { title: "Platform", url: "/app/platform-admin", icon: Shield },
  { title: "Admin Marketing", url: "/app/admin-marketing", icon: Megaphone },
];


export function AppSidebar() {
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { data: isAdmin } = useIsAdmin();
  const { data: profile } = useProfileCache();
  const { data: jobStats } = useJobRequestStats();
  const [showAllTools] = useShowAllTools();
  const hasPendingOpportunities = (jobStats?.newRequests ?? 0) > 0 || (jobStats?.hasGuaranteeMatch ?? false);

  const isActive = (path: string, end?: boolean) => {
    if (end) return location.pathname === path;
    const basePath = path.split("?")[0];
    return location.pathname.startsWith(basePath) && location.pathname !== "/app";
  };

  const isGroupActive = (items: NavItem[]) =>
    items.some((item) => isActive(item.url, item.end));

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const renderItem = (item: NavItem) => {
    const active = isActive(item.url, item.end);
    const shouldGlow = item.glowKey === "job-requests" && hasPendingOpportunities && !active;
    return (
      <SidebarMenuItem key={item.title}>
        <Tip label={item.title} side="right" delayDuration={collapsed ? 100 : 600}>
          <SidebarMenuButton asChild>
            <NavLink
              to={item.url}
              end={item.end}
              onClick={closeMobile}
              className={`relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-all duration-150 ${
                active
                  ? "bg-primary/10 text-primary font-semibold shadow-sm"
                  : shouldGlow
                    ? "text-sidebar-foreground font-medium"
                    : "text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-muted/50"
              }`}
              activeClassName="bg-primary/10 text-primary font-semibold"
            >
              <item.icon className={`h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`} />
              {!collapsed && <span className="truncate">{item.title}</span>}
              {shouldGlow && !collapsed && (
                <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary/15 px-1">
                  <span className="relative flex h-1.5 w-1.5 mr-0.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/50" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
                  </span>
                  <span className="text-[10px] font-semibold text-primary">{jobStats?.newRequests}</span>
                </span>
              )}
              {shouldGlow && collapsed && (
                <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/40" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                </span>
              )}
            </NavLink>
          </SidebarMenuButton>
        </Tip>
      </SidebarMenuItem>
    );
  };

  const renderGroup = (label: string, icon: any, items: NavItem[]) => {
    const active = isGroupActive(items);
    const Icon = icon;

    if (collapsed) {
      return (
        <SidebarGroup key={label}>
          <SidebarGroupContent>
            <SidebarMenu>{items.map(renderItem)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      );
    }

    return (
      <Collapsible key={label} defaultOpen={active} className="group/collapsible">
        <SidebarGroup className="py-0">
          <CollapsibleTrigger asChild>
            <SidebarGroupLabel className="h-8 text-[11px] uppercase tracking-wider px-3 cursor-pointer hover:bg-muted/30 rounded-md flex items-center gap-2 font-semibold text-muted-foreground/70 transition-colors select-none mb-0.5">
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-primary" : "text-muted-foreground/50"}`} />
              <span className={`flex-1 ${active ? "text-primary/80" : ""}`}>{label}</span>
              <ChevronRight className="h-3 w-3 text-muted-foreground/40 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
            </SidebarGroupLabel>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <SidebarGroupContent>
              <SidebarMenu className="ml-2 border-l border-border/40 pl-2 space-y-0.5">
                {items.map(renderItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsibleContent>
        </SidebarGroup>
      </Collapsible>
    );
  };

  const initials = profile?.name
    ? profile.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()
    : "U";

  return (
    <TooltipProvider delayDuration={collapsed ? 100 : 500}>
      <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar">
        {/* ── Header / Brand ── */}
        <SidebarHeader className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between">
            {!collapsed && (
              <GuzzlLogo to={null} size="sm" />
            )}
            <Tip label={collapsed ? "Expand" : "Collapse"} side="right">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                className="h-7 w-7 text-muted-foreground/60 hover:text-foreground"
              >
                <ChevronLeft className={`h-3.5 w-3.5 transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`} />
              </Button>
            </Tip>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-2.5 pt-0.5">
          {/* ── Core navigation ── */}
          <SidebarGroup className="py-1">
            <SidebarGroupContent>
              <SidebarMenu className="space-y-0.5">{coreItems.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* ── More tools (hidden unless enabled in Settings) ── */}
          {showAllTools && (
            <>
              {!collapsed && <Separator className="mx-2 my-1 w-auto opacity-30" />}
              {collapsed ? (
                <>
                  {renderGroup("Quick", Sparkles, quickItems)}
                  {renderGroup("CRM", UserCheck, crmItems)}
                  {renderGroup("Jobs", Briefcase, jobsItems)}
                  {renderGroup("Money", DollarSign, moneyItems)}
                  {renderGroup("Marketing", Megaphone, marketingItems)}
                  {renderGroup("Brand", CreditCard, brandItems)}
                  {renderGroup("Team", Users, teamItems)}
                  {renderGroup("Discover", MapPin, discoverItems)}
                </>
              ) : (
                <Collapsible defaultOpen={false} className="group/more">
                  <CollapsibleTrigger asChild>
                    <button type="button" className="w-full h-8 text-[11px] uppercase tracking-wider px-3 hover:bg-muted/30 rounded-md flex items-center gap-2 font-semibold text-muted-foreground/70 select-none">
                      <span className="flex-1 text-left">More tools</span>
                      <ChevronRight className="h-3 w-3 text-muted-foreground/40 transition-transform duration-200 group-data-[state=open]/more:rotate-90" />
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-0.5">
                    <div className="px-2 py-2">
                      <ClientSwitcher />
                    </div>
                    <SidebarGroup className="py-1">
                      <SidebarGroupContent>
                        <SidebarMenu className="space-y-0.5">{quickItems.map(renderItem)}</SidebarMenu>
                      </SidebarGroupContent>
                    </SidebarGroup>
                    {renderGroup("CRM", UserCheck, crmItems)}
                    {renderGroup("Jobs", Briefcase, jobsItems)}
                    {renderGroup("Money", DollarSign, moneyItems)}
                    {renderGroup("Marketing", Megaphone, marketingItems)}
                    {renderGroup("Brand", CreditCard, brandItems)}
                    {renderGroup("Team", Users, teamItems)}
                    {renderGroup("Discover", MapPin, discoverItems)}
                    {profile?.handle && (
                      <div className="px-2 pt-1">
                        <a
                          href={`/site/${profile.handle}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-primary/70 hover:text-primary hover:bg-primary/5 transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>View Live Website</span>
                        </a>
                      </div>
                    )}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </>
          )}

          {/* Bug Review — admins only */}
          {isAdmin && (
            <SidebarGroup className="py-1">
              <SidebarGroupContent>
                <SidebarMenu className="space-y-0.5">
                  {renderItem({ title: "Bug Review", url: "/app/bugs", icon: Bug })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>

        {/* ── Footer ── */}
        <SidebarFooter className="px-2.5 pb-3 pt-1">
          {!collapsed && <Separator className="mx-1 mb-2 w-auto opacity-20" />}
          <SidebarMenu className="space-y-0.5">
            <SidebarMenuItem>
              <Tip label="Plans" side="right" delayDuration={collapsed ? 100 : 600}>
                <SidebarMenuButton asChild>
                  <NavLink
                    to="/app/plans"
                    onClick={closeMobile}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-all duration-150 ${
                      isActive("/app/plans")
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-muted/50"
                    }`}
                    activeClassName="bg-primary/10 text-primary font-semibold"
                  >
                    <CreditCard className={`h-4 w-4 shrink-0 ${isActive("/app/plans") ? "text-primary" : "text-muted-foreground"}`} />
                    {!collapsed && <span>Plans</span>}
                  </NavLink>
                </SidebarMenuButton>
              </Tip>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <Tip label="Settings" side="right" delayDuration={collapsed ? 100 : 600}>
                <SidebarMenuButton asChild>
                  <NavLink
                    to="/app/settings"
                    onClick={closeMobile}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-all duration-150 ${
                      isActive("/app/settings")
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-muted/50"
                    }`}
                    activeClassName="bg-primary/10 text-primary font-semibold"
                  >
                    <Settings className={`h-4 w-4 shrink-0 ${isActive("/app/settings") ? "text-primary" : "text-muted-foreground"}`} />
                    {!collapsed && <span>Settings</span>}
                  </NavLink>
                </SidebarMenuButton>
              </Tip>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <Tip label="Help" side="right" delayDuration={collapsed ? 100 : 600}>
                <SidebarMenuButton asChild>
                  <NavLink
                    to="/app/help"
                    onClick={closeMobile}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-all duration-150 ${
                      isActive("/app/help")
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-muted/50"
                    }`}
                    activeClassName="bg-primary/10 text-primary font-semibold"
                  >
                    <HelpCircle className={`h-4 w-4 shrink-0 ${isActive("/app/help") ? "text-primary" : "text-muted-foreground"}`} />
                    {!collapsed && <span>Help Center</span>}
                  </NavLink>
                </SidebarMenuButton>
              </Tip>
            </SidebarMenuItem>
            {isAdmin && adminOnlyItems.map(renderItem)}
          </SidebarMenu>

          {/* User card */}
          {!collapsed && (
            <div className="mt-3 mx-0.5 p-3 rounded-xl bg-gradient-to-b from-muted/50 to-muted/20 border border-border/30 flex items-center gap-2.5">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover ring-2 ring-background shadow-sm" />
              ) : (
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shadow-sm">
                  {initials}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold truncate text-foreground">{profile?.name || "User"}</p>
                <p className="text-[11px] text-muted-foreground truncate">@{profile?.handle || "—"}</p>
              </div>
              <Tip label="Sign out" side="top">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleSignOut}
                  className="h-7 w-7 text-muted-foreground/60 hover:text-destructive shrink-0 rounded-lg"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              </Tip>
            </div>
          )}
          {collapsed && (
            <SidebarMenuItem>
              <Tip label="Sign out" side="right">
                <SidebarMenuButton
                  onClick={handleSignOut}
                  className="flex items-center gap-3 rounded-md px-2.5 py-1.5 text-[13px] transition-all hover:bg-destructive/10 text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                </SidebarMenuButton>
              </Tip>
            </SidebarMenuItem>
          )}
        </SidebarFooter>
      </Sidebar>
    </TooltipProvider>
  );
}

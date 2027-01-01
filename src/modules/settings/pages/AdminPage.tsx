import { Shield, Edit, LayoutGrid, Settings2, MessageSquare, TrendingUp, ShieldAlert, Rocket, Flame, ClipboardList, Workflow, Target, BarChart3, Store, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { professions, professionCategories, getProfessionsByCategory } from "@/data/professions";
import SystemEventsWidget from "@/modules/settings/components/SystemEventsWidget";
import BetaManagementTab from "@/modules/settings/components/BetaManagementTab";
import AdminFeedbackTab from "@/modules/settings/components/AdminFeedbackTab";
import BugPriorityDashboard from "@/modules/settings/components/BugPriorityDashboard";
import RoadmapBoard from "@/modules/settings/components/RoadmapBoard";
import AdminGrowthDashboard from "@/modules/settings/components/AdminGrowthDashboard";
import AbuseMonitorDashboard from "@/modules/admin/components/AbuseMonitorDashboard";
import FounderCommandCenter from "@/modules/admin/components/FounderCommandCenter";
import GrowthEngine from "@/modules/admin/components/GrowthEngine";
import GrowthAutomationDashboard from "@/modules/admin/components/GrowthAutomationDashboard";
import UserResearchDashboard from "@/modules/admin/components/UserResearchDashboard";
import FunnelVisualizationDashboard from "@/modules/admin/components/FunnelVisualizationDashboard";
import SourceAttributionDashboard from "@/modules/admin/components/SourceAttributionDashboard";
import MarketplaceSeedManager from "@/modules/admin/components/MarketplaceSeedManager";
import AdminWaitlist from "@/modules/admin/components/AdminWaitlist";
import { Link } from "react-router-dom";
import { useState } from "react";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import AdminSubscriptions, { usePendingSubscriptionCount } from "@/modules/billing/components/AdminSubscriptions";

type Section = "command" | "engine" | "automation" | "funnel" | "growth" | "sources" | "research" | "content" | "feedback" | "system" | "abuse" | "marketplace" | "waitlist" | "subscriptions";

const sections: { id: Section; label: string; icon: typeof Shield }[] = [
  { id: "command", label: "Command Center", icon: Rocket },
  { id: "subscriptions", label: "Subscriptions", icon: CreditCard },
  { id: "engine", label: "Growth Engine", icon: Flame },
  { id: "automation", label: "Automation", icon: Workflow },
  { id: "funnel", label: "Funnel", icon: Target },
  { id: "growth", label: "Growth", icon: TrendingUp },
  { id: "sources", label: "Sources", icon: BarChart3 },
  { id: "research", label: "Research", icon: ClipboardList },
  { id: "abuse", label: "Abuse Monitor", icon: ShieldAlert },
  { id: "marketplace", label: "Marketplace Seed", icon: Store },
  { id: "waitlist", label: "Waitlist", icon: ClipboardList },
  { id: "content", label: "Content & Professions", icon: LayoutGrid },
  { id: "feedback", label: "Feedback & Bugs", icon: MessageSquare },
  { id: "system", label: "System", icon: Settings2 },
];

export default function AdminPage() {
  const [section, setSection] = useState<Section>("command");
  const byCategory = getProfessionsByCategory();
  const pendingSubs = usePendingSubscriptionCount();

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight"><GuzzlLogo to={null} size="lg" suffix="Admin" /></h1>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link to="/app/admin-notifications">Notifications</Link></Button>
        <Button asChild variant="outline"><Link to="/app/admin-trust">Trust reviews</Link></Button>
      </div>

      {/* Section nav */}
      <div className="flex gap-2 flex-wrap">
        {sections.map(s => (
          <Button
            key={s.id}
            variant={section === s.id ? "default" : "outline"}
            size="sm"
            className="gap-1.5"
            onClick={() => setSection(s.id)}
          >
            <s.icon className="h-3.5 w-3.5" />
            {s.label}
            {s.id === "subscriptions" && pendingSubs > 0 && (
              <span className="ml-1 rounded-full bg-primary-foreground px-1.5 text-[10px] font-bold text-primary ring-1 ring-primary" aria-label={`${pendingSubs} pending`}>{pendingSubs}</span>
            )}
          </Button>
        ))}
      </div>

      {/* Command Center */}
      {section === "command" && <FounderCommandCenter onNavigateSection={(s) => setSection(s as Section)} />}

      {section === "subscriptions" && <AdminSubscriptions />}

      {/* Growth Engine */}
      {section === "engine" && <GrowthEngine onNavigateSection={(s) => setSection(s as Section)} />}

      {/* Growth Automation */}
      {section === "automation" && <GrowthAutomationDashboard />}

      {/* Funnel Visualization */}
      {section === "funnel" && <FunnelVisualizationDashboard />}

      {/* Growth */}
      {section === "growth" && <AdminGrowthDashboard />}

      {/* Sources */}
      {section === "sources" && <SourceAttributionDashboard />}

      {/* Abuse Monitor */}
      {section === "abuse" && <AbuseMonitorDashboard />}

      {/* Marketplace Seed */}
      {section === "marketplace" && <MarketplaceSeedManager />}

      {section === "waitlist" && <AdminWaitlist />}

      {/* Research */}
      {section === "research" && <UserResearchDashboard />}

      {/* Content & Professions */}
      {section === "content" && (
        <Tabs defaultValue="professions">
          <TabsList>
            <TabsTrigger value="professions">Professions ({professions.length})</TabsTrigger>
            <TabsTrigger value="roadmap">Roadmap</TabsTrigger>
          </TabsList>

          <TabsContent value="professions" className="mt-4 space-y-6">
            {professionCategories.map(cat => (
              <div key={cat}>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">{cat}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {byCategory[cat]?.map(p => (
                    <div key={p.name} className="rounded-lg border border-border bg-card p-3 hover:shadow-card transition-shadow flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {p.cardSections.length} sections · {p.pipelineStages.length} stages · {p.bookingServices.length} services
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7"><Edit className="h-3 w-3" /></Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="roadmap" className="mt-4">
            <RoadmapBoard />
          </TabsContent>
        </Tabs>
      )}

      {/* Feedback & Bugs */}
      {section === "feedback" && (
        <Tabs defaultValue="feedback">
          <TabsList>
            <TabsTrigger value="feedback">Feedback</TabsTrigger>
            <TabsTrigger value="bugs">Bug Priority</TabsTrigger>
          </TabsList>
          <TabsContent value="feedback" className="mt-4"><AdminFeedbackTab /></TabsContent>
          <TabsContent value="bugs" className="mt-4"><BugPriorityDashboard /></TabsContent>
        </Tabs>
      )}

      {/* System */}
      {section === "system" && (
        <Tabs defaultValue="beta">
          <TabsList>
            <TabsTrigger value="beta">Beta Access</TabsTrigger>
            <TabsTrigger value="events">System Events</TabsTrigger>
          </TabsList>
          <TabsContent value="beta" className="mt-4"><BetaManagementTab /></TabsContent>
          <TabsContent value="events" className="mt-4"><SystemEventsWidget /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}

import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Calendar, CreditCard, DollarSign, ExternalLink, FileText, Inbox, LayoutDashboard, Menu, Plus } from "lucide-react";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DEMO_BANNER_TEXT, DEMO_NAV, DEMO_PRO, DEMO_SIGNUP_PATH } from "../data";
import { useDemoAction } from "../useDemoAction";

const ICONS: Record<string, typeof LayoutDashboard> = {
  Dashboard: LayoutDashboard,
  Card: CreditCard,
  Bookings: Calendar,
  Leads: Inbox,
  Estimates: FileText,
  Invoices: DollarSign,
};

function DemoNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Demo menu" className="space-y-0.5">
      {DEMO_NAV.map((item) => {
        const Icon = ICONS[item.title];
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={"end" in item ? item.end : false}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-2.5 min-h-11 md:min-h-0 md:py-2 text-[13px] transition-colors ${
                isActive
                  ? "bg-primary/10 text-primary font-semibold shadow-sm"
                  : "text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-muted/50"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.title}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

function ProBadge() {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-card p-2.5">
      <img src={DEMO_PRO.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-foreground truncate">{DEMO_PRO.name}</p>
        <p className="text-[11px] text-muted-foreground truncate">Example pro</p>
      </div>
    </div>
  );
}

/** The shell for every /demo screen: sample-data banner, menu and top bar. No sign-in, no saved data. */
export default function DemoLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const demoAction = useDemoAction();

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Try the demo | guzzl.pro</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Sample-data banner, on every demo screen */}
      <div role="region" aria-label="Demo notice" className="sticky top-0 z-40 bg-accent text-accent-foreground">
        <div className="flex items-center justify-between gap-3 px-4 py-1.5 min-h-[3.25rem]">
          <p className="text-xs sm:text-sm font-medium leading-snug">{DEMO_BANNER_TEXT}</p>
          <Button asChild size="sm" variant="secondary" className="h-11 sm:h-9 shrink-0 font-semibold">
            <Link to={DEMO_SIGNUP_PATH}>Get your free card</Link>
          </Button>
        </div>
      </div>

      <div className="flex">
        {/* Desktop menu */}
        <aside className="hidden md:flex w-56 shrink-0 flex-col gap-4 border-r border-sidebar-border bg-sidebar p-3 sticky top-[3.25rem] h-[calc(100vh-3.25rem)]">
          <div className="px-1.5 pt-1"><GuzzlLogo to={null} size="sm" /></div>
          <DemoNav />
          <div className="mt-auto"><ProBadge /></div>
        </aside>

        <div className="flex-1 min-w-0">
          {/* Top bar */}
          <header className="sticky top-[3.25rem] z-30 flex items-center gap-2 border-b border-border bg-card/95 backdrop-blur px-4 h-14">
            <Button variant="ghost" size="icon" className="md:hidden h-11 w-11 -ml-2" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <div className="md:hidden"><GuzzlLogo to={null} size="sm" /></div>
            <p className="hidden md:block text-sm font-medium text-muted-foreground">{DEMO_PRO.company}</p>
            <div className="ml-auto flex items-center gap-2">
              <Button size="sm" className="h-11 md:h-9 gap-1.5" onClick={demoAction}>
                <Plus className="h-4 w-4" /> Create
              </Button>
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex h-9 gap-1.5">
                <Link to="/demo/card"><ExternalLink className="h-3.5 w-3.5" /> View Card</Link>
              </Button>
              <img src={DEMO_PRO.avatarUrl} alt={DEMO_PRO.name} className="h-8 w-8 rounded-full object-cover ring-2 ring-border" />
            </div>
          </header>

          <main className="p-4 md:p-6 lg:p-8 max-w-6xl">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Phone menu */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-64 p-3 flex flex-col gap-4">
          <SheetTitle className="px-1.5 pt-1"><GuzzlLogo to={null} size="sm" /></SheetTitle>
          <DemoNav onNavigate={() => setMenuOpen(false)} />
          <div className="mt-auto"><ProBadge /></div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

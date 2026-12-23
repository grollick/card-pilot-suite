import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Copy, DollarSign, Eye, QrCode, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_BOOKINGS, DEMO_ESTIMATE, DEMO_INVOICE, DEMO_LEADS, DEMO_PRO, DEMO_STATS, usd } from "../data";
import { DemoPageHeader, DemoPanel, StatusPill } from "../components/DemoParts";
import { useDemoAction } from "../useDemoAction";

const TILES = [
  { label: "Card views this week", value: String(DEMO_STATS.views), icon: Eye, to: "/demo/card" },
  { label: "Leads this week", value: String(DEMO_STATS.leads), icon: UserPlus, to: "/demo/leads" },
  { label: "Bookings this week", value: String(DEMO_STATS.bookings), icon: Calendar, to: "/demo/bookings" },
  { label: "Paid this week", value: usd(DEMO_STATS.paid), icon: DollarSign, to: `/demo/invoices/${DEMO_INVOICE.number}` },
];

export default function DemoDashboard() {
  const demoAction = useDemoAction();
  return (
    <>
      <DemoPageHeader
        title="Dashboard"
        subtitle={`Welcome back, ${DEMO_PRO.firstName}. Here's your week.`}
        actions={<>
          <Button className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><UserPlus className="h-4 w-4" /> Add Lead</Button>
          <Button variant="outline" className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><Calendar className="h-4 w-4" /> Add Booking</Button>
        </>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {TILES.map((tile) => (
          <Link key={tile.label} to={tile.to} className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><tile.icon className="h-4 w-4" /></span>
            <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">{tile.value}</p>
            <p className="text-xs text-muted-foreground">{tile.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <DemoPanel title="Recent leads" action={<Link to="/demo/leads" className="inline-flex items-center gap-1 text-xs font-medium text-primary min-h-11 sm:min-h-0">View all leads <ArrowRight className="h-3 w-3" /></Link>}>
          <ul className="divide-y divide-border">
            {DEMO_LEADS.map((lead) => (
              <li key={lead.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{lead.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{lead.service}</p>
                </div>
                <StatusPill status={lead.stage} />
              </li>
            ))}
          </ul>
        </DemoPanel>

        <DemoPanel title="Bookings this week" action={<Link to="/demo/bookings" className="inline-flex items-center gap-1 text-xs font-medium text-primary min-h-11 sm:min-h-0">View all bookings <ArrowRight className="h-3 w-3" /></Link>}>
          <ul className="divide-y divide-border">
            {DEMO_BOOKINGS.map((booking) => (
              <li key={booking.id} className="flex items-center gap-3 py-2.5">
                <span className="w-24 shrink-0 text-xs font-semibold text-primary tabular-nums">{booking.day} {booking.time.replace(" AM", "").replace(" PM", "")}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{booking.title}</p>
                  <p className="text-xs text-muted-foreground">{booking.customer}</p>
                </div>
              </li>
            ))}
          </ul>
        </DemoPanel>

        <DemoPanel title="Estimates and invoices">
          <ul className="space-y-2">
            <li>
              <Link to={`/demo/estimates/${DEMO_ESTIMATE.number}`} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 min-h-11 hover:border-primary/40">
                <span className="text-sm font-medium text-foreground">Estimate {DEMO_ESTIMATE.number} · {usd(DEMO_ESTIMATE.total)}</span>
                <StatusPill status={DEMO_ESTIMATE.status} />
              </Link>
            </li>
            <li>
              <Link to={`/demo/invoices/${DEMO_INVOICE.number}`} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 min-h-11 hover:border-primary/40">
                <span className="text-sm font-medium text-foreground">Invoice {DEMO_INVOICE.number} · {usd(DEMO_INVOICE.total)}</span>
                <StatusPill status={DEMO_INVOICE.status} />
              </Link>
            </li>
          </ul>
        </DemoPanel>

        <DemoPanel title="Share Your Card">
          <div className="flex gap-2">
            <div className="flex-1 min-w-0 truncate rounded-lg bg-muted/50 px-3 py-2.5 font-mono text-xs text-muted-foreground">guzzl.pro/reynolds-construction</div>
            <Button variant="outline" className="h-11 sm:h-9 gap-1.5 shrink-0" onClick={demoAction}><Copy className="h-3.5 w-3.5" /> Copy link</Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><QrCode className="h-3.5 w-3.5" /> QR Code</Button>
            <Button asChild variant="outline" className="h-11 sm:h-9"><Link to="/demo/card">View Card</Link></Button>
          </div>
        </DemoPanel>
      </div>
    </>
  );
}

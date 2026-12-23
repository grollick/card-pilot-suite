import { Link } from "react-router-dom";
import { Mail, Phone, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_ESTIMATE, DEMO_INVOICE, DEMO_LEADS, LEAD_STAGES } from "../data";
import { DemoPageHeader, StatusPill } from "../components/DemoParts";
import { useDemoAction } from "../useDemoAction";

export default function DemoLeads() {
  const demoAction = useDemoAction();
  return (
    <>
      <DemoPageHeader
        title="Leads"
        subtitle={`${DEMO_LEADS.length} leads this week`}
        actions={<Button className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><UserPlus className="h-4 w-4" /> Add lead</Button>}
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {LEAD_STAGES.map((stage) => (
          <section key={stage} aria-label={stage} className="rounded-2xl border border-border bg-muted/30 p-3">
            <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-foreground">
              {stage}
              <span className="text-xs font-medium text-muted-foreground">{DEMO_LEADS.filter((l) => l.stage === stage).length}</span>
            </h2>
            <ul className="space-y-2">
              {DEMO_LEADS.filter((l) => l.stage === stage).map((lead) => (
                <li key={lead.id} className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{lead.name}</p>
                      <p className="text-xs text-muted-foreground">{lead.service}</p>
                    </div>
                    <StatusPill status={lead.stage} />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-foreground/80">{lead.note}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Mail className="h-3 w-3" /> {lead.email}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Phone className="h-3 w-3" /> {lead.phone}</p>
                  {lead.stage === "Won" && (
                    <div className="mt-2 flex flex-wrap gap-x-3 text-xs font-medium text-primary">
                      <Link to={`/demo/estimates/${DEMO_ESTIMATE.number}`} className="inline-flex min-h-11 items-center md:min-h-0 hover:underline">Estimate {DEMO_ESTIMATE.number}</Link>
                      <Link to={`/demo/invoices/${DEMO_INVOICE.number}`} className="inline-flex min-h-11 items-center md:min-h-0 hover:underline">Invoice {DEMO_INVOICE.number}</Link>
                    </div>
                  )}
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Button size="sm" className="h-11 md:h-8 text-xs" aria-label={`Reply to ${lead.name}`} onClick={demoAction}>Reply</Button>
                    <Button variant="outline" size="sm" className="h-11 md:h-8 text-xs" aria-label={`Move ${lead.name}`} onClick={demoAction}>Move</Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

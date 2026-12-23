import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Download, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_ESTIMATE, DEMO_INVOICE, DEMO_PRO, usd } from "../data";
import { DemoPageHeader, DocumentTotals, StatusPill } from "../components/DemoParts";
import { useDemoAction } from "../useDemoAction";

type Kind = "estimate" | "invoice";

const COPY = {
  estimate: { doc: DEMO_ESTIMATE, word: "Estimate", note: "Approved by the customer from the link you sent.", totalLabel: "Total", extra: "Convert to invoice", list: "estimates" },
  invoice: { doc: DEMO_INVOICE, word: "Invoice", note: "Paid in full.", totalLabel: "Total paid", extra: "Record payment", list: "invoices" },
} as const;

/** One sample estimate or invoice, laid out like the real document screen. */
export default function DemoDocument({ kind }: { kind: Kind }) {
  const { number } = useParams();
  const demoAction = useDemoAction();
  const { doc, word, note, totalLabel, extra, list } = COPY[kind];

  if (number !== doc.number) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold text-foreground">{word} not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">The demo has one sample {word.toLowerCase()}.</p>
        <Button asChild className="mt-4 h-11"><Link to={`/demo/${list}/${doc.number}`}>Open {word} {doc.number}</Link></Button>
      </div>
    );
  }

  return (
    <>
      <DemoPageHeader
        title={`${word} ${doc.number}`}
        subtitle={`${doc.title} for ${doc.customer}`}
        actions={<>
          <Button className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><Send className="h-4 w-4" /> Send to customer</Button>
          <Button variant="outline" className="h-11 sm:h-9" onClick={demoAction}>{extra}</Button>
          <Button variant="outline" className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><Download className="h-4 w-4" /> Download PDF</Button>
        </>}
      />

      <article className="max-w-3xl rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-t-2xl bg-accent px-5 py-4 text-accent-foreground">
          <div className="flex items-center gap-3">
            <img src={DEMO_PRO.avatarUrl} alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-accent-foreground/30" />
            <div>
              <p className="font-semibold">{DEMO_PRO.company}</p>
              <p className="text-xs opacity-80">{DEMO_PRO.name} · {DEMO_PRO.trade}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider opacity-80">{word}</p>
            <p className="font-bold tabular-nums">{doc.number}</p>
          </div>
        </div>

        <div className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">For</p>
              <p className="text-sm font-semibold text-foreground">{doc.customer}</p>
              <p className="text-xs text-muted-foreground">{doc.customerEmail}</p>
            </div>
            <StatusPill status={doc.status} />
          </div>

          <table className="mt-5 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="pb-2 font-semibold">Item</th>
                <th className="pb-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {doc.items.map((item) => (
                <tr key={item.name} className="border-b border-border/60">
                  <td className="py-2.5 text-foreground">{item.name}</td>
                  <td className="py-2.5 text-right tabular-nums text-foreground">{usd(item.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <DocumentTotals subtotal={usd(doc.subtotal)} tax={usd(doc.tax)} taxPercent={doc.taxPercent} total={usd(doc.total)} totalLabel={totalLabel} />

          <p className="mt-5 flex items-center gap-2 rounded-xl bg-primary/10 px-3.5 py-3 text-sm font-medium text-primary">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {note}
          </p>
        </div>
      </article>
    </>
  );
}

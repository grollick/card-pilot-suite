import { Link } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCardResults } from "@/hooks/useRepeatBusiness";
import { RESULT_SOURCES, RESULT_SOURCE_LABEL, TAP_KINDS, TAP_LABEL, formatMoney, type CardResults, type Pair } from "@/lib/cardResults";

const Tile = ({ label, value, to, testId }: { label: string; value: Pair; to?: string; testId?: string }) => {
  const body = (
    <>
      <p className="text-2xl font-bold" data-testid={testId}>{value.month}</p>
      <p className="text-xs font-medium">{label}</p>
      <p className="text-[11px] text-muted-foreground">All time: {value.all}</p>
    </>
  );
  const cls = "rounded-xl border border-border bg-card p-3.5 text-left";
  return to ? <Link to={to} className={`${cls} transition hover:ring-2 hover:ring-primary/30 active:scale-[0.99]`}>{body}</Link> : <div className={cls}>{body}</div>;
};

/**
 * "Your card's results": what the card brought in, this month and all time. Every number is worked
 * out on the server from saved records. Money counts only when the paid invoice can be followed
 * back to a contact or booking that came through guzzl.pro.
 */
export default function CardResultsPage() {
  const { data, isLoading, isError } = useCardResults();
  // Free gets the top two numbers only; everything else is on the full copy.
  const full = data && data.locked === false ? (data as CardResults) : null;

  return (
    <div className="page-content max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Your card's results</h1>
        <p className="text-sm text-muted-foreground mt-1">This month, with all-time numbers underneath. Only real numbers from your own records.</p>
      </div>

      {isLoading && <div className="space-y-3"><Skeleton className="h-36 w-full" /><Skeleton className="h-24 w-full" /></div>}
      {isError && <p className="text-sm text-muted-foreground" role="alert">We couldn't load your results. Please refresh the page.</p>}

      {data && (
        <>
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5" data-testid="results-headline">
            <p className="text-sm font-medium">Jobs from your card this month</p>
            <p className="text-4xl font-bold mt-1" data-testid="results-money">{data.atLeast ? "At least " : ""}{formatMoney(data.money.month)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              All time: {data.atLeast ? "at least " : ""}{formatMoney(data.money.all)}. Paid invoices for customers who came through your card, booking page or the marketplace.
              {data.atLeast && " Some paid invoices have no contact on them, so we can't tell where they started. They are not counted."}
            </p>
            {full && full.money.month > 0 && (
              <div className="mt-4 h-40" data-testid="results-weeks">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={full.weeks} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} width={44} tickFormatter={(v: number) => `$${v}`} />
                    <Tooltip cursor={{ fill: "hsl(var(--muted))" }} formatter={(v: number) => [formatMoney(v), "Paid"]} labelFormatter={(l) => `Days ${l}`} />
                    <Bar dataKey="amount" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {data.empty && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-2" data-testid="results-empty">
              <p className="text-sm font-semibold">No customers through your card yet. Here's how to get the first one.</p>
              <ol className="list-decimal pl-5 text-sm text-muted-foreground space-y-1">
                <li>Text your card link to three past customers today.</li>
                <li>Put the link in your Facebook page and your email signature.</li>
                <li>Print your QR code on your invoices, truck or shop door.</li>
              </ol>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button asChild size="sm"><Link to="/app/card">Open my card</Link></Button>
                <Button asChild size="sm" variant="outline"><Link to="/app/qr-campaigns">Get my QR code</Link></Button>
              </div>
            </div>
          )}

          {!full ? (
            <>
              <div className="grid grid-cols-2 gap-3"><Tile label="Card views this month" value={data.views} testId="results-views" /></div>
              <div className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="results-locked">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted"><Lock className="h-3.5 w-3.5 text-muted-foreground" /></span>
                  <div>
                    <p className="text-sm font-semibold">See where your jobs come from</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Taps on call, text, email and book, leads by source, bookings, estimates, paid invoices and the week-by-week chart come with Pro and above.</p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline"><Link to="/app/plans">See plans</Link></Button>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" data-testid="results-tiles">
                <Tile label="Card views" value={full.views} to="/app/analytics" testId="results-views" />
                <Tile label="Taps on your buttons" value={full.tapsTotal} to="/app/analytics" />
                <Tile label="Leads" value={full.leads} to="/app/contacts" testId="results-leads" />
                <Tile label="Bookings" value={full.bookings} to="/app/bookings" />
                <Tile label="Estimates sent" value={full.estimatesSent} to="/app/estimates" />
                <Tile label="Estimates accepted" value={full.estimatesAccepted} to="/app/estimates" />
                <Tile label="Invoices paid" value={full.invoicesPaid} to="/app/invoices" />
                <Tile label="Reminders sent" value={full.remindersSent} to="/app/settings?tab=repeat" />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-4" data-testid="results-sources">
                  <p className="text-sm font-semibold">Where your leads came from</p>
                  <table className="mt-2 w-full text-sm">
                    <thead><tr className="text-[11px] text-muted-foreground"><th className="text-left font-medium py-1">Source</th><th className="text-right font-medium">This month</th><th className="text-right font-medium">All time</th></tr></thead>
                    <tbody>
                      {RESULT_SOURCES.map((s) => (
                        <tr key={s} className="border-t border-border/60"><td className="py-1.5">{RESULT_SOURCE_LABEL[s]}</td><td className="text-right font-medium">{full.leadsBySource[s].month}</td><td className="text-right text-muted-foreground">{full.leadsBySource[s].all}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] text-muted-foreground mt-2">"Reminder" counts bookings made from a reminder email. Contacts you added yourself are not counted.</p>
                </div>
                <div className="rounded-xl border border-border bg-card p-4" data-testid="results-taps">
                  <p className="text-sm font-semibold">Taps on your card</p>
                  <table className="mt-2 w-full text-sm">
                    <thead><tr className="text-[11px] text-muted-foreground"><th className="text-left font-medium py-1">Button</th><th className="text-right font-medium">This month</th><th className="text-right font-medium">All time</th></tr></thead>
                    <tbody>
                      {TAP_KINDS.map((k) => (
                        <tr key={k} className="border-t border-border/60"><td className="py-1.5">{TAP_LABEL[k]}</td><td className="text-right font-medium">{full.taps[k].month}</td><td className="text-right text-muted-foreground">{full.taps[k].all}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

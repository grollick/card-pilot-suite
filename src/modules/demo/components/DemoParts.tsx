import type { ReactNode } from "react";

export function DemoPageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function DemoPanel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-border bg-card ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {action}
        </div>
      )}
      <div className={title ? "px-5 pb-5" : "p-5"}>{children}</div>
    </section>
  );
}

const PILL: Record<string, string> = {
  New: "bg-primary/10 text-primary border-primary/20",
  Contacted: "bg-warning/10 text-warning border-warning/30",
  "Estimate sent": "bg-accent/10 text-accent border-accent/20",
  Won: "bg-primary text-primary-foreground border-primary",
  Approved: "bg-primary text-primary-foreground border-primary",
  Paid: "bg-primary text-primary-foreground border-primary",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PILL[status] ?? "bg-muted text-muted-foreground border-border"}`}>
      {status}
    </span>
  );
}

export function DocumentTotals({ subtotal, tax, taxPercent, total, totalLabel }: { subtotal: string; tax: string; taxPercent: number; total: string; totalLabel: string }) {
  return (
    <dl className="mt-4 ml-auto w-full sm:w-64 space-y-1.5 text-sm">
      <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd className="tabular-nums">{subtotal}</dd></div>
      <div className="flex justify-between text-muted-foreground"><dt>Tax ({taxPercent}%)</dt><dd className="tabular-nums">{tax}</dd></div>
      <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground"><dt>{totalLabel}</dt><dd className="tabular-nums">{total}</dd></div>
    </dl>
  );
}

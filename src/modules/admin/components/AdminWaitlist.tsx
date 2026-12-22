import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

const LIST_SIZE = 200;

/** Admin view of customers waiting for a pro: totals by trade and area, then the newest sign-ups. */
export default function AdminWaitlist() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-waitlist"],
    queryFn: async () => {
      const [counts, list] = await Promise.all([
        supabase.from("customer_waitlist_counts").select("trade, area, signups, latest").order("signups", { ascending: false }).order("trade").order("area").limit(500),
        supabase.from("customer_waitlist").select("id, email, trade, area, created_at", { count: "exact" })
          .order("created_at", { ascending: false }).order("id").limit(LIST_SIZE),
      ]);
      if (counts.error) throw counts.error;
      if (list.error) throw list.error;
      return { counts: counts.data ?? [], rows: list.data ?? [], total: list.count ?? 0 };
    },
  });

  if (isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (isError || !data) return <p className="text-sm text-destructive">The waitlist couldn't be loaded.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Customer waitlist</h2>
        <p className="text-sm text-muted-foreground">
          {data.total} {data.total === 1 ? "person is" : "people are"} waiting for a pro. No emails are sent to them yet.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-foreground">By trade and area</h3>
        {data.counts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody has joined the waitlist yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Trade</th><th className="py-2 pr-4 font-medium">Area</th>
                <th className="py-2 pr-4 font-medium">Waiting</th><th className="py-2 font-medium">Latest</th>
              </tr></thead>
              <tbody>
                {data.counts.map((c) => (
                  <tr key={`${c.trade}|${c.area}`} className="border-t border-border">
                    <td className="py-2 pr-4 capitalize">{c.trade}</td>
                    <td className="py-2 pr-4 capitalize">{c.area}</td>
                    <td className="py-2 pr-4 font-semibold">{c.signups}</td>
                    <td className="py-2 text-muted-foreground">{c.latest ? format(new Date(c.latest), "MMM d, yyyy") : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-foreground">
          Newest sign-ups{data.total > data.rows.length ? ` (showing ${data.rows.length} of ${data.total})` : ""}
        </h3>
        {data.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing here yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Email</th><th className="py-2 pr-4 font-medium">Trade</th>
                <th className="py-2 pr-4 font-medium">Area</th><th className="py-2 font-medium">Joined</th>
              </tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="py-2 pr-4 break-all">{r.email}</td>
                    <td className="py-2 pr-4">{r.trade}</td>
                    <td className="py-2 pr-4">{r.area}</td>
                    <td className="py-2 text-muted-foreground">{format(new Date(r.created_at), "MMM d, yyyy")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useReceptionistUsage } from "@/hooks/useReceptionistUsage";

/** Dashboard: this month's AI assistant conversations, the leads it captured and the plan's cap. Real numbers only. Not shown on Free. */
export default function AIReceptionistWidget() {
  const { data, isLoading, isError } = useReceptionistUsage();
  if (isLoading || isError || !data || data.cap <= 0) return null;
  const used = Math.min(data.conversations, data.cap);
  return (
    <div className="dash-card" data-testid="ai-receptionist-widget">
      <div className="dash-card-header">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10"><Sparkles className="h-4 w-4 text-primary" /></div>
          <div>
            <h2 className="text-sm font-semibold">AI assistant</h2>
            <p className="text-2xs text-muted-foreground">Answers customers on your card, any hour</p>
          </div>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-8 text-xs"><Link to="/app/card">Settings</Link></Button>
      </div>
      <div className="dash-card-body">
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div><p className="text-xl font-semibold tabular-nums" data-testid="receptionist-conversations">{data.conversations}</p><p className="text-2xs text-muted-foreground">Conversations this month</p></div>
              <div><p className="text-xl font-semibold tabular-nums" data-testid="receptionist-leads">{data.leads}</p><p className="text-2xs text-muted-foreground">Leads captured</p></div>
              <div><p className="text-xl font-semibold tabular-nums" data-testid="receptionist-cap">{data.cap}</p><p className="text-2xs text-muted-foreground">Monthly cap</p></div>
            </div>
            <Progress value={data.cap ? (used / data.cap) * 100 : 0} className="h-1.5" aria-label="Conversations used this month" />
            {data.conversations >= data.cap && (
              <p className="text-2xs text-muted-foreground">Cap reached. Your card now shows "Leave a message" until next month, so no customer is lost.</p>
            )}
          </div>
      </div>
    </div>
  );
}

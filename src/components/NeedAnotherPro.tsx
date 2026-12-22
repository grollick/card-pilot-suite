import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Quiet line under a pro's own content that sends the customer to the marketplace. */
export default function NeedAnotherPro({ className }: { className?: string }) {
  return (
    <p data-testid="need-another-pro" className={cn("text-center text-xs text-muted-foreground", className)}>
      Need another pro?{" "}
      <Link to="/discover" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
        Find one on guzzl.pro
      </Link>
    </p>
  );
}

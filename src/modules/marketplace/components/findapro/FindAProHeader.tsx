import { Link } from "react-router-dom";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import { Button } from "@/components/ui/button";

const linkClass = "text-sm font-medium text-muted-foreground hover:text-foreground transition-colors";

/** Top bar for the customer-facing Find a pro pages. */
export default function FindAProHeader() {
  return (
    <nav className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <GuzzlLogo size="lg" />
        <div className="flex items-center gap-3 sm:gap-6">
          <Link to="/marketplace" className={`${linkClass} hidden sm:inline`}>Find a pro</Link>
          <Link to="/request-service" className={`${linkClass} hidden md:inline`}>Describe your job</Link>
          <Link to="/auth" className={`${linkClass} hidden sm:inline`}>Log in</Link>
          <Button asChild size="sm" variant="outline">
            <Link to="/">Are you a pro?</Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}

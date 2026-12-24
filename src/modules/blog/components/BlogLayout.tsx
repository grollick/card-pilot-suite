import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import { Button } from "@/components/ui/button";
import FooterSection from "@/modules/landing/components/FooterSection";
import BlogNavLink from "./BlogNavLink";

const linkClass = "text-sm font-medium text-muted-foreground hover:text-foreground transition-colors";

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <nav className="border-b border-border/40 bg-background/70 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-1 sm:gap-3">
          <GuzzlLogo size="lg" />
          <div className="flex items-center gap-1 sm:gap-6">
            <Link to="/pricing" className={`${linkClass} hidden sm:inline`}>Pricing</Link>
            <BlogNavLink className={linkClass} />
            <Link to="/marketplace" className={`${linkClass} hidden md:inline whitespace-nowrap`}>Find a pro</Link>
            <Link to="/auth" className="hidden sm:inline"><Button variant="ghost" size="sm">Log in</Button></Link>
            <Link to="/onboarding">
              <Button size="sm">Get Started <ArrowRight className="h-3.5 w-3.5 ml-1" /></Button>
            </Link>
          </div>
        </div>
      </nav>
      <main className="flex-1">{children}</main>
      <FooterSection />
    </div>
  );
}

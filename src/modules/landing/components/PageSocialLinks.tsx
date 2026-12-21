import { Facebook, Linkedin, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { socialShareUrl } from "@/lib/blog";

/** Follow button, plus the "Share this page" row only when a pageUrl is given (hidden in the footer for now). */
export default function PageSocialLinks({ pageUrl }: { pageUrl?: string }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Follow guzzl.pro">
        <span className="text-sm text-muted-foreground">Follow guzzl.pro</span>
        <Button asChild variant="outline" size="icon" className="h-11 w-11 text-muted-foreground hover:text-primary hover:bg-primary/10">
          <a href="https://www.facebook.com/profile.php?id=61577440886705" target="_blank" rel="noopener noreferrer" aria-label="Follow guzzl.pro on Facebook" title="Follow guzzl.pro on Facebook">
            <Facebook className="h-5 w-5" aria-hidden="true" />
          </a>
        </Button>
      </div>
    {pageUrl && (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Share this page">
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Share2 className="h-4 w-4" aria-hidden="true" />
        Share this page
      </span>
      <div className="flex gap-2">
        <Button asChild variant="outline" size="icon" className="h-11 w-11 text-muted-foreground hover:text-primary hover:bg-primary/10">
          <a href={socialShareUrl("facebook", pageUrl)} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook" title="Share on Facebook">
            <Facebook className="h-5 w-5" aria-hidden="true" />
          </a>
        </Button>
        <Button asChild variant="outline" size="icon" className="h-11 w-11 text-muted-foreground hover:text-primary hover:bg-primary/10">
          <a href={socialShareUrl("linkedin", pageUrl)} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn" title="Share on LinkedIn">
            <Linkedin className="h-5 w-5" aria-hidden="true" />
          </a>
        </Button>
      </div>
    </div>
    )}
    </div>
  );
}
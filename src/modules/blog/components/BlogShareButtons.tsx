import { Facebook, Linkedin, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { socialShareUrl } from "@/lib/blog";

export default function BlogShareButtons({ articleUrl }: { articleUrl: string }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3" role="group" aria-label="Share this article">
      <span className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Share2 className="h-4 w-4" aria-hidden="true" />
        Share this article
      </span>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="min-h-11">
          <a
            href={socialShareUrl("facebook", articleUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Share on Facebook"
          >
            <Facebook className="h-4 w-4" aria-hidden="true" />
            Facebook
          </a>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <a
            href={socialShareUrl("linkedin", articleUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Share on LinkedIn"
          >
            <Linkedin className="h-4 w-4" aria-hidden="true" />
            LinkedIn
          </a>
        </Button>
      </div>
    </div>
  );
}

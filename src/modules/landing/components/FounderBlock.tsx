import { Link } from "react-router-dom";
import { Linkedin } from "lucide-react";
import { FOUNDER } from "@/modules/landing/data/founder";

/** Named founder block. Photo, LinkedIn and story appear only once the real ones are filled in. */
export default function FounderBlock({ variant = "compact" }: { variant?: "compact" | "full" }) {
  if (!FOUNDER.name) return null;
  const full = variant === "full";
  return (
    <div className={`flex ${full ? "flex-col sm:flex-row sm:items-start gap-5" : "items-center gap-3"}`}>
      {FOUNDER.photoUrl && (
        <img
          src={FOUNDER.photoUrl}
          alt={`${FOUNDER.name}, ${FOUNDER.role.toLowerCase()} of guzzl.pro`}
          loading="lazy"
          className={`${full ? "h-28 w-28" : "h-11 w-11"} rounded-full object-cover shrink-0`}
        />
      )}
      <div className="min-w-0">
        <p className={`${full ? "text-xl font-bold" : "text-sm font-semibold"} text-foreground`}>
          {FOUNDER.name}
        </p>
        <p className={`${full ? "text-sm" : "text-xs"} text-muted-foreground`}>
          {FOUNDER.role} of guzzl.pro{FOUNDER.company ? `, run by ${FOUNDER.company}` : ""}
        </p>
        {FOUNDER.story && (
          <p className={`${full ? "text-base mt-4" : "text-xs mt-1.5"} text-muted-foreground leading-relaxed`}>
            {FOUNDER.story}
          </p>
        )}
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${full ? "mt-4 text-sm" : "mt-1.5 text-xs"}`}>
          {FOUNDER.linkedinUrl && (
            <a href={FOUNDER.linkedinUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 py-1 text-primary hover:underline">
              <Linkedin className="h-3.5 w-3.5" /> LinkedIn
            </a>
          )}
          {!full && (
            <Link to="/about" className="py-1 text-primary hover:underline">About guzzl.pro</Link>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState, useMemo } from "react";
import {
  Sparkles, Check, ChevronDown, ChevronUp,
  AlertTriangle, Zap, Image, FileText, Phone, Calendar,
  MessageSquare, TrendingUp,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ScoreRing } from "./editorFx";
import type { CardSection } from "@/hooks/useCard";

/* ── Types ── */
interface LocalIssue {
  id: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  icon: typeof AlertTriangle;
  action?: {
    label: string;
    sectionId?: string;
    enableSection?: boolean;
    contentPatch?: Record<string, any>;
  };
}

interface Props {
  sections: CardSection[];
  profile: any;
  avatarUrl: string | null;
  coverUrl: string | null;
  onToggleSection: (id: string) => void;
  onSectionContentSave: (id: string, content: any) => void;
  onScrollToSection?: (id: string) => void;
  /** Start as one line showing the score. */
  defaultCollapsed?: boolean;
}

/* ── Priority styling ── */
const priorityConfig = {
  high: { dot: "bg-destructive", border: "border-destructive/20 bg-destructive/5", badge: "bg-destructive/10 text-destructive" },
  medium: { dot: "bg-warning", border: "border-warning/20 bg-warning/5", badge: "bg-warning/10 text-warning" },
  low: { dot: "bg-primary", border: "border-primary/20 bg-primary/5", badge: "bg-primary/10 text-primary" },
};

/** What each tip is worth. The score is 100 minus the open tips, so fixing a tip adds exactly this many points. */
export const ISSUE_POINTS = { high: 15, medium: 8, low: 4 } as const;

/** The card score, 0 to 100, from the tips still open. */
export function scoreCard(issues: { priority: keyof typeof ISSUE_POINTS }[]): number {
  const penalty = issues.reduce((sum, i) => sum + ISSUE_POINTS[i.priority], 0);
  return Math.max(0, Math.min(100, 100 - penalty));
}

/* ── Client-side analysis ── */
export function analyzeCard(sections: CardSection[], profile: any, avatarUrl: string | null, coverUrl: string | null): LocalIssue[] {
  const issues: LocalIssue[] = [];

  // Missing avatar
  if (!avatarUrl) {
    issues.push({
      id: "no-avatar",
      title: "Add a profile photo",
      description: "Cards with photos get noticed more. Upload a professional headshot.",
      priority: "high",
      icon: Image,
    });
  }

  // Missing cover
  if (!coverUrl) {
    issues.push({
      id: "no-cover",
      title: "Add a cover image",
      description: "A backdrop image makes your card stand out and feel premium.",
      priority: "medium",
      icon: Image,
    });
  }

  // About section
  const about = sections.find(s => s.id === "about");
  if (!about?.enabled) {
    issues.push({
      id: "about-disabled",
      title: "Enable your About section",
      description: "Tell visitors who you are and what you do. This builds instant trust.",
      priority: "high",
      icon: FileText,
      action: { label: "Enable", sectionId: "about", enableSection: true },
    });
  } else if (!about.content?.text || (about.content.text as string).length < 30) {
    issues.push({
      id: "about-weak",
      title: "Strengthen your About text",
      description: "Your description is too short. Aim for 2–3 sentences that highlight your expertise.",
      priority: "high",
      icon: FileText,
      action: { label: "Edit", sectionId: "about" },
    });
  }

  // Services section
  const services = sections.find(s => s.id === "services");
  if (!services?.enabled) {
    issues.push({
      id: "services-disabled",
      title: "Add your services",
      description: "Listing services helps visitors understand what you offer at a glance.",
      priority: "high",
      icon: Zap,
      action: { label: "Enable", sectionId: "services", enableSection: true },
    });
  } else {
    const items = services.content?.items as any[] | undefined;
    if (!items || items.filter(item => item.name?.trim()).length < 2) {
      issues.push({
        id: "services-few",
        title: "Add more services",
        description: "List the services customers can hire you for.",
        priority: "medium",
        icon: Zap,
        action: { label: "Edit", sectionId: "services" },
      });
    }
  }

  // Contact section
  const contact = sections.find(s => s.id === "contact");
  if (!contact?.enabled) {
    issues.push({
      id: "contact-disabled",
      title: "Enable contact info",
      description: "Make it easy for people to reach you. Add phone, email, or a contact form.",
      priority: "high",
      icon: Phone,
      action: { label: "Enable", sectionId: "contact", enableSection: true },
    });
  }

  // Booking section
  const booking = sections.find(s => s.id === "booking");
  if (!booking?.enabled) {
    issues.push({
      id: "booking-disabled",
      title: "Enable online booking",
      description: "Let customers book directly from your card.",
      priority: "medium",
      icon: Calendar,
      action: { label: "Enable", sectionId: "booking", enableSection: true },
    });
  }

  // Testimonials
  const testimonials = sections.find(s => s.id === "testimonials");
  if (!testimonials?.enabled || !testimonials.content?.testimonials?.some((item: any) => item.name?.trim() && item.text?.trim())) {
    issues.push({
      id: "testimonials-disabled",
      title: "Add testimonials",
      description: "Add a real customer's name and review.",
      priority: "low",
      icon: MessageSquare,
      action: { label: testimonials?.enabled ? "Edit" : "Enable", sectionId: "testimonials", enableSection: !testimonials?.enabled },
    });
  }

  const gallery = sections.find(s => s.id === "gallery");
  if (!gallery?.enabled || !gallery.content?.images?.some((image: any) => image.url?.trim())) {
    issues.push({
      id: "gallery-empty", title: "Add gallery photos", description: "Show photos of your work.",
      priority: "low", icon: Image,
      action: { label: gallery?.enabled ? "Edit" : "Enable", sectionId: "gallery", enableSection: !gallery?.enabled },
    });
  }

  // Hero tagline
  const hero = sections.find(s => s.id === "hero");
  if (hero?.enabled && (!hero.content?.tagline || (hero.content.tagline as string).length < 5)) {
    issues.push({
      id: "hero-tagline",
      title: "Add a strong tagline",
      description: "A compelling tagline instantly tells visitors what makes you different.",
      priority: "medium",
      icon: TrendingUp,
      action: { label: "Edit", sectionId: "hero" },
    });
  }

  return issues;
}

/* ── Component ── */
export default function ImproveMyCard({
  sections, profile, avatarUrl, coverUrl,
  onToggleSection, onSectionContentSave, onScrollToSection, defaultCollapsed = false,
}: Props) {
  const [expanded, setExpanded] = useState(!defaultCollapsed);

  const localIssues = useMemo(
    () => analyzeCard(sections, profile, avatarUrl, coverUrl),
    [sections, profile, avatarUrl, coverUrl],
  );

  // Merge local + AI suggestions, deduplicate
  const allSuggestions = useMemo(() => {
    const items: (LocalIssue & { source: "local" | "ai" })[] = localIssues.map(i => ({ ...i, source: "local" as const }));

    // Sort: high > medium > low, unapplied first
    const order = { high: 0, medium: 1, low: 2 };
    return items
      .sort((a, b) => order[a.priority] - order[b.priority]);
  }, [localIssues]);

  // Score: 100 - (issues * weight)
  const score = useMemo(() => scoreCard(allSuggestions), [allSuggestions]);

  const handleApply = (item: LocalIssue & { source: string }) => {
    if (item.action?.enableSection && item.action.sectionId) {
      onToggleSection(item.action.sectionId);
    }
    if (item.action?.contentPatch && item.action.sectionId) {
      onSectionContentSave(item.action.sectionId, item.action.contentPatch);
    }
    if (item.action?.sectionId) {
      onScrollToSection?.(item.action.sectionId);
    }
  };

  const highCount = allSuggestions.filter(s => s.priority === "high").length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-primary/15 bg-gradient-to-br from-primary/5 to-transparent overflow-hidden"
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="w-full flex items-center gap-2 p-3 hover:bg-accent/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="h-6 w-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold whitespace-nowrap">Improve my card</h3>
            {expanded && highCount > 0 && (
              <span className="text-[9px] font-bold bg-destructive/10 text-destructive px-1.5 py-0.5 rounded-full">
                {highCount} critical
              </span>
            )}
          </div>
          <p className={`text-[10px] text-muted-foreground ${expanded ? "" : "hidden"}`}>
            {allSuggestions.length === 0 ? "Your card looks great!" : `${allSuggestions.length} improvement${allSuggestions.length !== 1 ? "s" : ""} found`}
          </p>
        </div>
        {!expanded && <ScoreRing score={score} size={30} />}
        {expanded ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-2.5">
              {/* Score ring */}
              <div className="flex items-center gap-3">
                <ScoreRing score={score} size={64} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">Card score</p>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {score === 100 ? "Your card is complete." : "Each tip below adds points."}
                  </p>
                </div>
              </div>

              {/* Loading state */}

              {/* Suggestion list */}
              <div className="space-y-1.5 max-h-[320px] overflow-y-auto scrollbar-thin">
                {allSuggestions.map((item, i) => {
                  const Icon = item.icon;
                  const cfg = priorityConfig[item.priority];
                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className={`rounded-lg border p-2 ${cfg.border}`}
                    >
                      <div className="flex items-start gap-2">
                        <div className={`h-5 w-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${cfg.badge}`}>
                          <Icon className="h-2.5 w-2.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[11px] font-medium leading-tight">{item.title}</p>
                            <span
                              className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold leading-none text-accent-foreground tabular-nums"
                              aria-label={`Adds ${ISSUE_POINTS[item.priority]} points`}
                              data-tip-points
                            >
                              +{ISSUE_POINTS[item.priority]}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{item.description}</p>
                          {item.action && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 text-[10px] px-2 gap-1 mt-1 text-primary hover:text-primary hover:bg-primary/10 rounded-md"
                              onClick={() => handleApply(item)}
                            >
                              {item.action.enableSection ? (
                                <>
                                  <Check className="h-2.5 w-2.5" /> {item.action.label}
                                </>
                              ) : (
                                <>
                                  <Zap className="h-2.5 w-2.5" /> {item.action.label}
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                        {item.source === "ai" && (
                          <span className="text-[8px] font-medium text-primary/50 bg-primary/5 px-1 py-0.5 rounded shrink-0">AI</span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {allSuggestions.length === 0 && (
                <div className="text-center py-3">
                  <Check className="h-5 w-5 text-primary mx-auto mb-1" />
                  <p className="text-[11px] font-medium text-primary">Your card is optimized!</p>
                  <p className="text-[10px] text-muted-foreground">Great job — keep it updated.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

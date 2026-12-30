import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles, X, ChevronRight, Star, Image, CalendarCheck,
  MessageSquare, Palette, Type, Eye, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

/** What a tip's button does: open (and switch on) a section, or open the colours. */
export type SuggestionAction = { section: string } | { colours: true };

interface BuilderAISuggestionsProps {
  sections: Array<{ id: string; enabled: boolean; content?: any }>;
  /** "draft" until the card is live. */
  cardStatus?: string;
  /** True once the pro has picked their own colours, so the colour tip stops showing. */
  hasOwnColours?: boolean;
  /** Runs a tip. Without it the tips are read-only. */
  onAct?: (action: SuggestionAction) => void;
}

interface Suggestion {
  id: string;
  icon: typeof Star;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  applicable: boolean;
  action?: SuggestionAction;
  actionLabel?: string;
}

/** The tips that apply to a card right now. Each one names a real section of the card. */
export function cardSuggestions({ sections, cardStatus, hasOwnColours }: Pick<BuilderAISuggestionsProps, "sections" | "cardStatus" | "hasOwnColours">): Suggestion[] {
  const on = (id: string) => sections.some((s) => s.id === id && s.enabled);
  const about = sections.find((s) => s.id === "about");
  const aboutEmpty = !about?.enabled || !String(about?.content?.text ?? "").trim();
  const sectionTip = (id: string) => ({ action: { section: id } as SuggestionAction, actionLabel: on(id) ? "Open" : "Switch on" });
  const all: Suggestion[] = [
    { id: "testimonials", icon: Star, title: "Add testimonials", description: "Reviews help visitors trust you and reach out.", priority: "high", applicable: !on("testimonials"), ...sectionTip("testimonials") },
    { id: "gallery", icon: Image, title: "Add work photos", description: "Photos of your work help visitors trust you.", priority: "high", applicable: !on("gallery"), ...sectionTip("gallery") },
    { id: "booking", icon: CalendarCheck, title: "Enable online booking", description: "Let visitors pick a time themselves.", priority: "high", applicable: !on("booking"), ...sectionTip("booking") },
    { id: "contact", icon: MessageSquare, title: "Add a contact form", description: "Visitors can leave their details when you can't pick up.", priority: "medium", applicable: !on("contact"), ...sectionTip("contact") },
    { id: "theme", icon: Palette, title: "Customize your colors", description: "A card in your own colours looks like your business.", priority: "low", applicable: !hasOwnColours, action: { colours: true }, actionLabel: "Open colours" },
    { id: "bio", icon: Type, title: "Write a short About", description: "A few lines about you and your work help visitors decide.", priority: "medium", applicable: aboutEmpty, ...sectionTip("about") },
    { id: "publish", icon: Eye, title: "Publish your card", description: "Your card is still a draft. Switch on \"Card is live\" under Share.", priority: "high", applicable: cardStatus === "draft" },
  ];
  const order = { high: 0, medium: 1, low: 2 };
  return all.filter((s) => s.applicable).sort((a, b) => order[a.priority] - order[b.priority]);
}

export default function BuilderAISuggestions({ sections, cardStatus, hasOwnColours, onAct }: BuilderAISuggestionsProps) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState(false);

  const activeSuggestions = cardSuggestions({ sections, cardStatus, hasOwnColours }).filter((s) => !dismissed.has(s.id)).slice(0, 4);

  if (activeSuggestions.length === 0) return null;

  const priorityStyles = {
    high: "border-l-warning/70 bg-warning/5",
    medium: "border-l-primary/50 bg-primary/5",
    low: "border-l-muted-foreground/30 bg-muted/30",
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-xl border border-border bg-card overflow-hidden"
    >
      {/* Header */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-expanded={!collapsed}
        className="w-full flex items-center gap-2 px-4 py-3 hover:bg-muted/30 transition-colors"
      >
        <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center">
          <Sparkles className="h-3 w-3 text-primary" />
        </div>
        <span className="text-xs font-semibold flex-1 text-left">AI Suggestions</span>
        <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-2 py-0.5">
          {activeSuggestions.length}
        </span>
        <ChevronRight className={`h-3 w-3 text-muted-foreground transition-transform ${collapsed ? "" : "rotate-90"}`} />
      </button>

      {/* Suggestions List */}
      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-1.5">
              {activeSuggestions.map((s, i) => (
                <motion.div
                  key={s.id}
                  data-suggestion={s.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border-l-[3px] transition-colors ${priorityStyles[s.priority]}`}
                >
                  <s.icon className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                    s.priority === "high" ? "text-warning" :
                    s.priority === "medium" ? "text-primary" :
                    "text-muted-foreground"
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium leading-tight">{s.title}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">{s.description}</p>
                    {s.action && onAct && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-1 h-7 gap-1 rounded-md px-2 text-[11px] text-primary hover:bg-primary/10 hover:text-primary [[data-editor-sheet]_&]:h-11 [[data-editor-sheet]_&]:text-sm"
                        onClick={() => onAct(s.action!)}
                        aria-label={`${s.actionLabel}: ${s.title}`}
                      >
                        <Zap className="h-3 w-3" aria-hidden /> {s.actionLabel}
                      </Button>
                    )}
                  </div>
                  {/* Always visible: a phone has no hover. */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 shrink-0 p-0 opacity-70 hover:opacity-100 focus-visible:opacity-100 [[data-editor-sheet]_&]:h-11 [[data-editor-sheet]_&]:w-11"
                    onClick={() => setDismissed((prev) => new Set(prev).add(s.id))}
                    aria-label={`Dismiss tip: ${s.title}`}
                    title="Dismiss"
                  >
                    <X className="h-3 w-3 text-muted-foreground" />
                  </Button>
                </motion.div>
              ))}

              <Button
                variant="ghost"
                size="sm"
                className="w-full h-7 text-[10px] gap-1 text-muted-foreground hover:text-primary [[data-editor-sheet]_&]:h-11 [[data-editor-sheet]_&]:text-sm"
                onClick={() => navigate("/app/assistant")}
              >
                <Zap className="h-3 w-3" />
                Get personalized tips from AI Coach
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

import { Loader2, CloudOff, ChevronLeft, Sparkles, MessageCircle, Wand2, PenLine, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useNavigate } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CardShareMenu from "./CardShareMenu";
import { useEffect, useState } from "react";
import { SavedCheck } from "./editorFx";

interface Props {
  globalSaveState: "idle" | "saving" | "saved" | "error";
  published: boolean;
  onPublishToggle: (val: boolean) => void;
  handle?: string | null;
  name?: string | null;
  /** Desktop "Improve my card" menu: the AI tools that used to float over the page. */
  onAskAssistant: () => void;
  onDesignAssistant: () => void;
  onWriteCopy: () => void;
  isWriting: boolean;
  cardSwitcher?: React.ReactNode;
  shareSheetOpen: boolean;
  onShareSheetOpenChange: (open: boolean) => void;
}

export default function CardBuilderHeader({
  globalSaveState, published, onPublishToggle, handle, name,
  onAskAssistant, onDesignAssistant, onWriteCopy, isWriting, cardSwitcher,
  shareSheetOpen, onShareSheetOpenChange,
}: Props) {
  const navigate = useNavigate();
  // Each finished save redraws the check; it then stays put.
  const [saves, setSaves] = useState(0);
  useEffect(() => { if (globalSaveState === "saved") setSaves((n) => n + 1); }, [globalSaveState]);
  const press = "transition-transform duration-100 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

  const saveLabel = globalSaveState === "saving" ? "Saving…" : globalSaveState === "saved" ? "Saved" : globalSaveState === "error" ? "Error" : "Synced";
  const liveLabel = published ? "Card is live" : "Card is off";

  return (
    <TooltipProvider delayDuration={200}>
      <div
        data-card-editor-header
        className="flex flex-nowrap items-center gap-1.5 lg:gap-3 px-2 lg:px-4 py-1.5 lg:py-2 border-b border-border/15 bg-background/95 backdrop-blur-xl shrink-0 shadow-sm"
      >
        {/* ── Left: Back + title + card picker + Live dot + save status ── */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={`h-11 w-11 lg:h-8 lg:w-8 shrink-0 rounded-lg hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring ${press}`}
              onClick={() => navigate("/app")}
              aria-label="Back to Dashboard"
            >
              <ChevronLeft className="h-5 w-5 lg:h-4 lg:w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Back to Dashboard</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-5 hidden lg:block" />

        <h1 className="text-sm lg:text-base font-semibold whitespace-nowrap shrink-0">Card Editor</h1>

        <div className="min-w-0 shrink [&>button]:transition-transform [&>button]:duration-100 [&>button]:active:scale-[0.97] motion-reduce:[&>button]:active:scale-100 [&>button]:max-w-full max-lg:[&>button]:h-11 lg:[&>button]:max-w-[190px]">
          {cardSwitcher}
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="status"
              aria-label={liveLabel}
              tabIndex={0}
              className="flex shrink-0 items-center gap-1.5 rounded-full px-1 py-1 text-[11px] font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span data-live-dot={published ? "on" : "off"} className={`h-2.5 w-2.5 rounded-full ${published ? "bg-primary live-dot-pulse" : "bg-muted-foreground/40"}`} />
              <span className="hidden sm:inline">{published ? "Live" : "Off"}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{liveLabel}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="status"
              aria-label={saveLabel}
              tabIndex={0}
              className={`${globalSaveState === "idle" || globalSaveState === "saved" ? "max-lg:hidden" : ""} flex items-center gap-1 text-[10px] font-medium px-1.5 lg:px-2 py-1 lg:py-0.5 rounded-full shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                globalSaveState === "saving" || globalSaveState === "saved" ? "text-primary bg-primary/5"
                : globalSaveState === "error" ? "text-destructive bg-destructive/5"
                : "text-muted-foreground bg-muted/30"
              }`}
            >
              {globalSaveState === "saving" && <Loader2 className="h-3 w-3 animate-spin" />}
              {globalSaveState === "error" && <CloudOff className="h-3 w-3" />}
              {(globalSaveState === "saved" || globalSaveState === "idle") && <SavedCheck key={saves} draw={saves > 0} />}
              <span className="hidden lg:inline">{saveLabel}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{saveLabel}</TooltipContent>
        </Tooltip>

        <div className="flex-1 min-w-0" />

        {/* ── Improve my card (desktop; phones have it in the Sections sheet) ── */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={`hidden lg:inline-flex h-9 shrink-0 gap-1.5 rounded-lg border-primary/30 text-primary hover:bg-primary/5 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring ${press}`}
            >
              <Sparkles className="h-4 w-4" />
              Improve my card
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem className="gap-2 py-2" onSelect={onAskAssistant}>
              <MessageCircle className="h-4 w-4 text-primary" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">Ask the card assistant</span>
                <span className="block text-xs text-muted-foreground">Get help with wording and ideas</span>
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 py-2" onSelect={onDesignAssistant}>
              <Wand2 className="h-4 w-4 text-primary" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">AI Design Assistant</span>
                <span className="block text-xs text-muted-foreground">Build a whole card from a few answers</span>
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 py-2" disabled={isWriting} onSelect={onWriteCopy}>
              {isWriting ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <PenLine className="h-4 w-4 text-primary" />}
              <span className="min-w-0">
                <span className="block text-sm font-medium">{isWriting ? "Writing…" : "AI Write Copy"}</span>
                <span className="block text-xs text-muted-foreground">Draft a tagline and bio</span>
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* ── Right: one Share menu ── */}
        <CardShareMenu
          handle={handle}
          name={name}
          published={published}
          onPublishToggle={onPublishToggle}
          sheetOpen={shareSheetOpen}
          onSheetOpenChange={onShareSheetOpenChange}
        />
      </div>
    </TooltipProvider>
  );
}

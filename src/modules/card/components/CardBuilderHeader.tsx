import { Loader2, Cloud, CloudOff, ChevronLeft, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useNavigate } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import CardShareMenu from "./CardShareMenu";

interface Props {
  globalSaveState: "idle" | "saving" | "saved" | "error";
  published: boolean;
  onPublishToggle: (val: boolean) => void;
  handle?: string | null;
  name?: string | null;
  previewDevice: "phone" | "tablet";
  onPreviewDeviceChange: (d: "phone" | "tablet") => void;
  cardSwitcher?: React.ReactNode;
  shareSheetOpen: boolean;
  onShareSheetOpenChange: (open: boolean) => void;
}

export default function CardBuilderHeader({
  globalSaveState, published, onPublishToggle, handle, name,
  previewDevice, onPreviewDeviceChange, cardSwitcher,
  shareSheetOpen, onShareSheetOpenChange,
}: Props) {
  const navigate = useNavigate();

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
              className="h-11 w-11 lg:h-8 lg:w-8 shrink-0 rounded-lg hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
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

        <div className="min-w-0 shrink [&>button]:max-w-full max-lg:[&>button]:h-11 lg:[&>button]:max-w-[190px]">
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
              <span className={`h-2.5 w-2.5 rounded-full ${published ? "bg-primary" : "bg-muted-foreground/40"}`} />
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
              {(globalSaveState === "saved" || globalSaveState === "idle") && <Cloud className="h-3 w-3" />}
              <span className="hidden lg:inline">{saveLabel}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{saveLabel}</TooltipContent>
        </Tooltip>

        <div className="flex-1 min-w-0" />

        {/* ── Device preview toggle (desktop only) ── */}
        <div className="hidden lg:flex shrink-0 items-center gap-0.5 rounded-lg border border-border/40 bg-muted/20 p-0.5">
          {([
            { id: "phone" as const, icon: Smartphone, label: "Phone" },
            { id: "tablet" as const, icon: Tablet, label: "Tablet" },
          ]).map((d) => (
            <Tooltip key={d.id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => onPreviewDeviceChange(d.id)}
                  aria-label={`${d.label} preview`}
                  aria-pressed={previewDevice === d.id}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    previewDevice === d.id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <d.icon className="h-3.5 w-3.5" />
                  <span>{d.label}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{d.label} preview</TooltipContent>
            </Tooltip>
          ))}
        </div>

        <div className="hidden lg:block flex-1 min-w-0" />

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

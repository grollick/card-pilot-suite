import { useEffect, useRef, useState } from "react";
import { Drawer as Vaul } from "vaul";
import { ChevronLeft, ChevronsDown, ChevronsUp, X } from "lucide-react";
import { Drawer, DrawerTitle } from "@/components/ui/drawer";

const HALF = 0.5;
const TALL = 0.9;
/** Drag strip (28px) plus the title row (48px). */
const HEADER_PX = 76;

const iconButton =
  "h-11 w-11 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Shows a back arrow in the title row. */
  onBack?: () => void;
  /** Changes when the sheet shows something else, so it starts from the top. */
  viewKey?: string | null;
  /** Left edge and width of the editor, so the sheet sits beside the side menu on tablets. */
  bounds?: { left: number; width: number };
  children: React.ReactNode;
}

/**
 * The phone card editor's settings sheet. It opens at half height and can be
 * pulled to 90%. It never dims or blocks the card above it: taps on a card
 * section pass through, and any other tap on the editor closes the sheet.
 */
export default function EditorBottomSheet({ open, onOpenChange, title, onBack, viewKey, bounds, children }: Props) {
  const [snap, setSnap] = useState<number | string | null>(HALF);

  useEffect(() => {
    if (open) setSnap(HALF);
  }, [open]);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [viewKey, title]);

  const tall = snap === TALL;
  const visible = typeof snap === "number" ? snap : HALF;

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      modal={false}
      shouldScaleBackground={false}
      snapPoints={[HALF, TALL]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      handleOnly
    >
      <Vaul.Portal>
        <Vaul.Content
          aria-describedby={undefined}
          data-editor-sheet
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => {
            const target = e.target as HTMLElement | null;
            // Menus, pop-ups and the app's top bar are not "outside" for this purpose.
            if (!target?.closest?.("[data-card-editor-root]")) return;
            // Tapping another part of the card switches to it instead of closing.
            if (target.closest("[data-card-section],[data-card-header]")) return;
            onOpenChange(false);
          }}
          style={bounds && bounds.width > 0 ? { left: bounds.left, width: bounds.width, right: "auto" } : undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex h-[100dvh] flex-col rounded-t-2xl border-t border-border bg-background shadow-[0_-10px_40px_-12px_rgba(15,23,42,0.35)] outline-none"
        >
          <div className="flex h-7 shrink-0 items-center justify-center">
            <Vaul.Handle className="!h-1.5 !w-12 !bg-muted-foreground/40" />
          </div>
          <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border/60 px-2">
            {onBack ? (
              <button type="button" className={iconButton} onClick={onBack} aria-label="Back" title="Back">
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : (
              <span className="w-2" />
            )}
            <DrawerTitle className="min-w-0 flex-1 truncate text-base font-semibold">{title}</DrawerTitle>
            <button
              type="button"
              className={iconButton}
              onClick={() => setSnap(tall ? HALF : TALL)}
              aria-label={tall ? "Make this panel shorter" : "Make this panel taller"}
              title={tall ? "Shorter" : "Taller"}
            >
              {tall ? <ChevronsDown className="h-5 w-5" /> : <ChevronsUp className="h-5 w-5" />}
            </button>
            <button type="button" className={iconButton} onClick={() => onOpenChange(false)} aria-label="Close" title="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div
            data-editor-sheet-scroll
            ref={scrollRef}
            className="overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
            style={{ height: `calc(${visible * 100}dvh - ${HEADER_PX}px)` }}
          >
            {children}
          </div>
        </Vaul.Content>
      </Vaul.Portal>
    </Drawer>
  );
}

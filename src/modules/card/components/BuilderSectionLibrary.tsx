import { GripVertical, Copy, Trash2, MoreHorizontal, ChevronRight } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import Tip from "@/components/Tip";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CardSection } from "@/hooks/useCard";
import { motion, AnimatePresence, LayoutGroup, MotionConfig, useReducedMotion } from "framer-motion";
import { SectionIconTile } from "./editorFx";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function SortableSection({ section, selected, calm, onEdit, onToggle, onDuplicate, onDelete }: {
  section: CardSection;
  selected: boolean;
  calm: boolean;
  onEdit: (id: string) => void;
  onToggle: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });

  const style = {
    // The picked-up row grows a touch, unless less motion was asked for.
    transform: `${CSS.Transform.toString(transform) ?? ""}${isDragging && !calm ? " scale(1.03)" : ""}` || undefined,
    transition,
    zIndex: isDragging ? 10 : undefined,
  };

  // Match what the customer sees on the card.
  const rowLabel = section.id === "quote_calculator" ? "Instant Quote" : section.label;
  const canRemove = !!onDelete && !["hero", "contact", "social"].includes(section.id);

  return (
    <TooltipProvider delayDuration={200}>
      <div
        ref={setNodeRef}
        style={style}
        data-section-row={section.id}
        data-dragging={isDragging ? "" : undefined}
        className={`group relative flex items-center gap-0.5 min-h-[44px] pl-0.5 pr-1 min-w-0 w-full rounded-xl transition-[transform,box-shadow,background-color] duration-150 ${
          isDragging
            ? "bg-background shadow-xl ring-1 ring-primary/40"
            : selected
              ? ""
              : `hover:-translate-y-px hover:shadow-md motion-reduce:hover:translate-y-0 ${section.enabled ? "hover:bg-muted/70" : "bg-muted/30 hover:bg-muted/60"}`
        }`}
      >
        {/* Blue bar and tint that slide to whichever row is selected */}
        {selected && (
          <motion.span
            layoutId="section-row-selected"
            aria-hidden
            data-row-selected
            className="absolute inset-0 overflow-hidden rounded-xl bg-primary/[0.08] ring-1 ring-inset ring-primary/25"
            transition={{ type: "spring", stiffness: 520, damping: 40 }}
          >
            <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-primary" />
          </motion.span>
        )}
        <Tip label="Drag to reorder" side="top">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className={`relative flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing touch-none transition-colors ${focusRing}`}
            aria-label={`Drag to reorder ${rowLabel}`}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        </Tip>

        <button
          type="button"
          className={`relative flex flex-1 min-w-0 items-center gap-2 self-stretch rounded-md px-1 text-left ${focusRing}`}
          onClick={() => onEdit(section.id)}
          aria-pressed={selected}
          aria-label={`Edit ${rowLabel}`}
        >
          <SectionIconTile id={section.id} enabled={section.enabled} />
          <span className={`min-w-0 text-[13px] block truncate whitespace-nowrap ${selected ? "font-semibold text-foreground" : section.enabled ? "font-medium text-foreground" : "font-medium text-muted-foreground"}`}>
            {rowLabel}
          </span>
        </button>

        {(onDuplicate || canRemove) && (
          <DropdownMenu modal={false}>
            <Tip label="More options" side="top">
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`relative h-8 w-6 shrink-0 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors ${focusRing}`}
                  aria-label={`More options for ${rowLabel}`}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end">
              {onDuplicate && (
                <DropdownMenuItem onClick={() => onDuplicate(section.id)}>
                  <Copy className="h-3.5 w-3.5 mr-2" /> Duplicate
                </DropdownMenuItem>
              )}
              {canRemove && (
                <DropdownMenuItem className="text-destructive" onClick={() => onDelete!(section.id)}>
                  <Trash2 className="h-3.5 w-3.5 mr-2" /> Remove
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <Switch
          checked={section.enabled}
          onCheckedChange={() => onToggle(section.id)}
          className="relative scale-[0.8] shrink-0"
          aria-label={section.enabled ? `Hide ${rowLabel}` : `Show ${rowLabel}`}
        />

        <Tip label={`${rowLabel} settings`} side="right">
          <button
            type="button"
            onClick={() => onEdit(section.id)}
            className={`relative h-8 w-6 shrink-0 rounded-md flex items-center justify-center transition-colors hover:bg-muted ${selected ? "text-primary" : "text-muted-foreground hover:text-foreground"} ${focusRing}`}
            aria-label={`Open ${rowLabel} settings`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </Tip>
      </div>
    </TooltipProvider>
  );
}

interface Props {
  sections: CardSection[];
  setSections: React.Dispatch<React.SetStateAction<CardSection[]>>;
  toggleSection: (id: string) => void;
  setEditingSection: (id: string | null) => void;
  saveSections: (s: CardSection[], immediate?: boolean) => void;
  onDuplicate?: (id: string) => void;
  onDelete?: (id: string) => void;
  /** The section whose settings are open in the right panel. */
  selectedId?: string | null;
  /** The pro moved a section: the public card must follow this order from now on. */
  onReorder?: () => void;
}

export default function BuilderSectionLibrary({
  sections, setSections, toggleSection, setEditingSection, saveSections,
  onDuplicate, onDelete, selectedId, onReorder,
}: Props) {
  const calm = !!useReducedMotion();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    onReorder?.();
    setSections((prev) => {
      const oldIndex = prev.findIndex((s) => s.id === active.id);
      const newIndex = prev.findIndex((s) => s.id === over.id);
      const next = arrayMove(prev, oldIndex, newIndex);
      saveSections(next);
      return next;
    });
  };

  return (
    <MotionConfig reducedMotion="user">
    <LayoutGroup id="card-editor-sections">
    <div className="space-y-0.5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-0.5">
            <AnimatePresence initial={false}>
              {sections.map((section) => (
                <motion.div
                  key={section.id}
                  initial={{ opacity: 0, height: 0, scale: 0.95 }}
                  animate={{ opacity: 1, height: "auto", scale: 1 }}
                  exit={{ opacity: 0, height: 0, scale: 0.95 }}
                  transition={{ duration: calm ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <SortableSection
                    section={section}
                    selected={selectedId === section.id}
                    calm={calm}
                    onEdit={setEditingSection}
                    onToggle={toggleSection}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </SortableContext>
      </DndContext>
    </div>
    </LayoutGroup>
    </MotionConfig>
  );
}

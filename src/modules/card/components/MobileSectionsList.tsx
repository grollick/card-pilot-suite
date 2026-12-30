import { ChevronRight, GripVertical } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, arrayMove, useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CardSection } from "@/hooks/useCard";
import { useReducedMotion } from "framer-motion";
import { SectionIconTile } from "./editorFx";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Row({ section, onOpen, onToggle }: {
  section: CardSection;
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });
  const calm = useReducedMotion();
  // Match what the customer sees on the card.
  const label = section.id === "quote_calculator" ? "Instant Quote" : section.label;

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: `${CSS.Transform.toString(transform) ?? ""}${isDragging && !calm ? " scale(1.03)" : ""}` || undefined,
        transition, zIndex: isDragging ? 10 : undefined,
      }}
      data-section-row={section.id}
      className={`relative flex min-h-[52px] items-center gap-1 rounded-xl border bg-card pr-1 transition-shadow duration-150 ${
        isDragging ? "border-primary/40 shadow-xl" : "border-border/60"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className={`flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground active:cursor-grabbing ${focusRing}`}
        aria-label={`Drag to reorder ${label}`}
        title="Drag to reorder"
      >
        <GripVertical className="h-5 w-5" />
      </button>
      <SectionIconTile id={section.id} enabled={section.enabled} large />
      <span className={`ml-1 min-w-0 flex-1 truncate text-sm font-medium ${section.enabled ? "text-foreground" : "text-muted-foreground"}`}>
        {label}
      </span>
      <span className="flex h-11 w-12 shrink-0 items-center justify-center">
        <Switch
          checked={section.enabled}
          onCheckedChange={() => onToggle(section.id)}
          aria-label={section.enabled ? `Hide ${label}` : `Show ${label}`}
        />
      </span>
      <button
        type="button"
        onClick={() => onOpen(section.id)}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground ${focusRing}`}
        aria-label={`Open ${label} settings`}
        title={`${label} settings`}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

interface Props {
  sections: CardSection[];
  setSections: React.Dispatch<React.SetStateAction<CardSection[]>>;
  toggleSection: (id: string) => void;
  onOpenSection: (id: string) => void;
  saveSections: (s: CardSection[], immediate?: boolean) => void;
  /** The pro moved a section: the public card must follow this order from now on. */
  onReorder?: () => void;
}

/** The phone editor's sections list: reorder, switch on or off, open settings. */
export default function MobileSectionsList({ sections, setSections, toggleSection, onOpenSection, saveSections, onReorder }: Props) {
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
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {sections.map((section) => (
            <Row key={section.id} section={section} onOpen={onOpenSection} onToggle={toggleSection} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

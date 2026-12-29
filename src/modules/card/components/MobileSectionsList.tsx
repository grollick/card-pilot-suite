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

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Row({ section, onOpen, onToggle }: {
  section: CardSection;
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });
  // Match what the customer sees on the card.
  const label = section.id === "quote_calculator" ? "Instant Quote" : section.label;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1, zIndex: isDragging ? 10 : undefined }}
      className="flex min-h-[52px] items-center gap-1 rounded-xl border border-border/60 bg-card pr-1"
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
      <span className={`min-w-0 flex-1 truncate text-sm font-medium ${section.enabled ? "text-foreground" : "text-muted-foreground"}`}>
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
}

/** The phone editor's sections list: reorder, switch on or off, open settings. */
export default function MobileSectionsList({ sections, setSections, toggleSection, onOpenSection, saveSections }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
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

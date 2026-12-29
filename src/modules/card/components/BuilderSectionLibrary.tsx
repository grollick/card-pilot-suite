import {
  Star, Image, Briefcase, MessageSquare, CalendarCheck, FileText,
  Megaphone, Share2, Phone, MapPin, Type, Layout,
  GripVertical, Copy, Trash2, MoreHorizontal, ChevronRight,
} from "lucide-react";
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
import { motion, AnimatePresence } from "framer-motion";

const SECTION_ICONS: Record<string, typeof Star> = {
  hero: Type, about: FileText, services: Briefcase, gallery: Image,
  projects: Layout, testimonials: Star, booking: CalendarCheck,
  contact: Phone, lead_form: FileText, promo: Megaphone,
  social: Share2, map: MapPin,
};

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function SortableSection({ section, selected, onEdit, onToggle, onDuplicate, onDelete }: {
  section: CardSection;
  selected: boolean;
  onEdit: (id: string) => void;
  onToggle: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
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
        className={`group flex items-center gap-0.5 min-h-[40px] pl-0.5 pr-1 min-w-0 w-full rounded-xl border transition-colors duration-150 ${
          selected
            ? "border-primary/40 bg-primary/[0.06]"
            : section.enabled
              ? "border-transparent hover:bg-accent/40"
              : "border-transparent bg-muted/30 hover:bg-muted/50"
        }`}
      >
        <Tip label="Drag to reorder" side="top">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className={`flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing touch-none transition-colors ${focusRing}`}
            aria-label={`Drag to reorder ${rowLabel}`}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        </Tip>

        <button
          type="button"
          className={`flex-1 min-w-0 self-stretch rounded-md px-1 text-left ${focusRing}`}
          onClick={() => onEdit(section.id)}
          aria-pressed={selected}
          aria-label={`Edit ${rowLabel}`}
        >
          <span className={`text-[13px] font-medium block truncate whitespace-nowrap ${selected ? "text-primary" : section.enabled ? "text-foreground" : "text-muted-foreground"}`}>
            {rowLabel}
          </span>
        </button>

        {(onDuplicate || canRemove) && (
          <DropdownMenu modal={false}>
            <Tip label="More options" side="top">
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`h-8 w-6 shrink-0 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors ${focusRing}`}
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
          className="scale-[0.8] shrink-0"
          aria-label={section.enabled ? `Hide ${rowLabel}` : `Show ${rowLabel}`}
        />

        <Tip label={`${rowLabel} settings`} side="right">
          <button
            type="button"
            onClick={() => onEdit(section.id)}
            className={`h-8 w-6 shrink-0 rounded-md flex items-center justify-center transition-colors hover:bg-accent ${selected ? "text-primary" : "text-muted-foreground hover:text-foreground"} ${focusRing}`}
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
}

export default function BuilderSectionLibrary({
  sections, setSections, toggleSection, setEditingSection, saveSections,
  onDuplicate, onDelete, selectedId,
}: Props) {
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
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <SortableSection
                    section={section}
                    selected={selectedId === section.id}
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
  );
}

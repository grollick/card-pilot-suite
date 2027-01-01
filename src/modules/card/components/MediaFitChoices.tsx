import { Button } from "@/components/ui/button";
import type { MediaFit } from "@/lib/mediaFit";

export default function MediaFitChoices({ value, onChange }: { value: MediaFit; onChange: (fit: MediaFit) => void }) {
  return <div className="space-y-2">
    <div role="group" aria-label="Upload fit" className="flex gap-2">
      <Button type="button" variant="outline" className={`transition-none text-foreground ${value === "cover" ? "border-primary bg-primary/10 font-semibold" : ""}`} aria-pressed={value === "cover"} onClick={() => onChange("cover")}>Fill space</Button>
      <Button type="button" variant="outline" className={`transition-none text-foreground ${value === "contain" ? "border-primary bg-primary/10 font-semibold" : ""}`} aria-pressed={value === "contain"} onClick={() => onChange("contain")}>Show whole upload</Button>
    </div>
    <p className="text-xs text-muted-foreground">{value === "cover" ? "Fills the space. Edges may be cropped." : "Keeps the whole upload visible. Borders may remain."}</p>
  </div>;
}
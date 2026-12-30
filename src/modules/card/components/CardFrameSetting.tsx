import { cardFrameOf, frameBackdropOf, type CardFrame, type FrameBackdrop } from "@/lib/cardFrame";

const FRAMES: { id: CardFrame; label: string; note: string }[] = [
  { id: "full", label: "Full screen", note: "Your card fills the whole phone screen." },
  { id: "framed", label: "Framed", note: "A floating card with rounded corners and a shadow." },
];
const BACKDROPS: { id: FrameBackdrop; label: string }[] = [
  { id: "tint", label: "Soft colour" },
  { id: "cover", label: "Blurred cover photo" },
];

const choice = (on: boolean) =>
  `min-h-[44px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 ${
    on ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground"
  }`;

/** Style > Card frame: full screen or framed, and what shows behind a framed card. Saves only its own two fields. */
export default function CardFrameSetting({ themeJson, hasCover, onChange }: {
  themeJson: Record<string, any> | null | undefined;
  hasCover: boolean;
  onChange: (fields: { card_frame?: CardFrame; card_frame_backdrop?: FrameBackdrop }) => void;
}) {
  const frame = cardFrameOf(themeJson);
  const backdrop = frameBackdropOf(themeJson);
  return (
    <div className="space-y-3" data-testid="card-frame-setting">
      <div role="group" aria-label="Card frame" className="grid grid-cols-2 gap-2">
        {FRAMES.map((f) => (
          <button key={f.id} type="button" aria-pressed={frame === f.id} className={choice(frame === f.id)} onClick={() => onChange({ card_frame: f.id })}>
            {f.label}
          </button>
        ))}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{FRAMES.find((f) => f.id === frame)!.note}</p>
      {frame === "framed" && (
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-foreground">Behind the card</p>
          <div role="group" aria-label="Behind the card" className="grid grid-cols-2 gap-2">
            {BACKDROPS.map((b) => (
              <button key={b.id} type="button" aria-pressed={backdrop === b.id && (b.id !== "cover" || hasCover)} disabled={b.id === "cover" && !hasCover}
                className={choice(backdrop === b.id && (b.id !== "cover" || hasCover))} onClick={() => onChange({ card_frame_backdrop: b.id })}>
                {b.label}
              </button>
            ))}
          </div>
          {!hasCover && <p className="text-[11px] leading-snug text-muted-foreground">Add a cover photo to use it behind your card.</p>}
        </div>
      )}
    </div>
  );
}

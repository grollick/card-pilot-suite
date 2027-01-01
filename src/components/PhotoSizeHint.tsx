import { Info } from "lucide-react";
import {
  CROP_REPOSITION_TEXT, cropText, photoAdvice, photoCheck, photoHintText, smallPhotoText, type PhotoSpot,
} from "@/lib/photoSizes";

/**
 * The short "Best: ..." line under an upload button and, once a picture is in, a gentle note when
 * it is small or will be cropped. Advice only: it never stops an upload.
 */
export default function PhotoSizeHint({ spot, templateId, size, vector = false, onReposition, repositionLabel = "Reposition", hideHint = false, className = "" }: {
  spot: PhotoSpot;
  /** The template the card wears; leave out where there is no card template (onboarding, Brand Kit). */
  templateId?: string | null;
  /** The size of the picture just uploaded, when known. */
  size?: { w: number; h: number } | null;
  vector?: boolean;
  /** Opens the control that moves the picture inside its box, where there is one. */
  onReposition?: () => void;
  repositionLabel?: string;
  /** Only the notes, where the "Best: ..." line already shows once above a list of pictures. */
  hideHint?: boolean;
  className?: string;
}) {
  const advice = photoAdvice(spot, templateId);
  const check = photoCheck(advice, size, vector);
  const note = "flex items-start gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1.5 text-[12px] leading-snug text-foreground";
  return (
    <div className={`space-y-1.5 ${className}`}>
      {!hideHint && <p data-photo-hint={spot} className="text-[11px] leading-snug text-muted-foreground">{photoHintText(advice)}</p>}
      {check.small && (
        <p role="status" data-photo-warning="small" className={note}>
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span>{smallPhotoText(advice)}</span>
        </p>
      )}
      {check.crop && (
        <p role="status" data-photo-warning="crop" className={note}>
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span>
            {cropText(spot)}
            {onReposition && (
              <>
                {" "}{CROP_REPOSITION_TEXT}{" "}
                <button type="button" data-photo-reposition onClick={onReposition}
                  className="inline-flex min-h-[44px] items-center font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0">
                  {repositionLabel}
                </button>
              </>
            )}
          </span>
        </p>
      )}
    </div>
  );
}

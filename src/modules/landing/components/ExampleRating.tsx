import { Star } from "lucide-react";

/** How much of star number `index` (0-4) is filled for a rating, from 0 to 1. */
export function starFill(rating: number, index: number) {
  return Math.min(1, Math.max(0, rating - index));
}

/** Five stars for an example card, with the last one partly filled to match the rating. */
export default function ExampleRating({ rating, starClassName, className = "" }: { rating: number; starClassName: string; className?: string }) {
  return (
    <span role="img" aria-label={`Example rating: ${rating.toFixed(1)} out of 5`} className={`inline-flex items-center gap-0.5 ${className}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="relative inline-flex">
          <Star className={`${starClassName} text-warning/40`} />
          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${starFill(rating, i) * 100}%` }}>
            <Star className={`${starClassName} max-w-none fill-warning text-warning`} />
          </span>
        </span>
      ))}
    </span>
  );
}

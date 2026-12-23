// The setup steps a new pro actually walks through, in order.
// The progress bar draws one segment per entry, so it can never show more steps than exist.
export const STEP_PHOTO = 20;
export const PROGRESS_STEPS = [1, 2, STEP_PHOTO, 3, 4, 5, 6] as const;

export function progressFor(step: number): { show: boolean; index: number; total: number } {
  const index = (PROGRESS_STEPS as readonly number[]).indexOf(step);
  return { show: index >= 0, index, total: PROGRESS_STEPS.length };
}

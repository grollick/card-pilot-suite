// Demo (example) accounts are never offered to customers and never receive jobs.
export const EXAMPLE_CARD_CODE = "example_card";
export const EXAMPLE_CARD_MESSAGE = "This is an example card";

/** Keeps only real accounts: rows marked is_demo are dropped. */
export function realOnly<T extends { is_demo?: boolean | null }>(rows: T[] | null | undefined): T[] {
  return (rows ?? []).filter((r) => !r?.is_demo);
}

/** Ids that may be matched to a job: only those with a real (non-demo) profile. */
export function realIds(ids: string[], profiles: { id: string; is_demo?: boolean | null }[] | null | undefined): string[] {
  const real = new Set(realOnly(profiles).map((p) => p.id));
  return ids.filter((id) => real.has(id));
}

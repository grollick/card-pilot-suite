// Which cards go in the sitemap, and at what address. Kept apart so it can be tested.
export interface ShareListRow {
  handle?: string | null;
  slug?: string | null;
  listed?: boolean | null;
  updated_at?: string | null;
}

const PART = /^[a-z0-9][a-z0-9_-]*$/i;

/** /handle for a main card, /handle/slug for an extra card; only accounts that confirmed their email. */
export function cardSitemapEntries(rows: ShareListRow[]): { path: string; lastmod: string | null }[] {
  const seen = new Set<string>();
  const out: { path: string; lastmod: string | null }[] = [];
  for (const row of rows) {
    if (!row?.listed || typeof row.handle !== "string" || !PART.test(row.handle)) continue;
    if (row.slug != null && (typeof row.slug !== "string" || !PART.test(row.slug))) continue;
    const path = row.slug ? `/${row.handle}/${row.slug}` : `/${row.handle}`;
    if (seen.has(path)) continue;
    seen.add(path);
    const date = row.updated_at ? new Date(row.updated_at) : null;
    out.push({ path, lastmod: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null });
  }
  return out;
}

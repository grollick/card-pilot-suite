// The last few public cards this visitor opened, kept on their own device so the cards still open
// with no connection. Only what the public card already shows is stored; nothing is sent anywhere.

const KEY = "guzzl.recent-cards.v1";
export const RECENT_CARD_LIMIT = 5;

export interface RecentCard {
  path: string;
  name: string;
  detail: string;
  photo: string | null;
  savedAt: number;
  data: unknown;
}

export const recentCardPath = (handle: string, slug?: string | null) =>
  `/${handle.toLowerCase()}${slug ? `/${slug.toLowerCase()}` : ""}`;

function read(): RecentCard[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((c) => c && typeof c.path === "string") : [];
  } catch { return []; }
}

function write(list: RecentCard[]) {
  // A full device store drops the oldest card and tries again rather than failing the page.
  for (let keep = list.length; keep >= 0; keep--) {
    try { window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, keep))); return; } catch { /* try fewer */ }
  }
}

/** Remember a card the public can see; the newest comes first and only the last few are kept. */
export function rememberCard(card: Omit<RecentCard, "savedAt">, now = Date.now()) {
  const rest = read().filter((c) => c.path !== card.path);
  write([{ ...card, savedAt: now }, ...rest].slice(0, RECENT_CARD_LIMIT));
}

export function recalledCard(path: string): RecentCard | null {
  return read().find((c) => c.path === path.toLowerCase()) ?? null;
}

/** For the offline page: names and addresses only. */
export function recentCards(): Pick<RecentCard, "path" | "name" | "detail" | "photo">[] {
  return read().map(({ path, name, detail, photo }) => ({ path, name, detail, photo }));
}

export function forgetCard(path: string) {
  write(read().filter((c) => c.path !== path.toLowerCase()));
}

/** True for a failure caused by having no connection, not by the card being gone. */
export function isOfflineFailure(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const message = error instanceof Error ? error.message : String((error as any)?.message ?? "");
  return /failed to fetch|networkerror|load failed|network request failed/i.test(message);
}

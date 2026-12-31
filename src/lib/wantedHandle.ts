// "Want this name?" on the not-found page: the name a visitor asked for is remembered on this
// device until their card is created, then used as its address if it is still free.
const KEY = "guzzl:wanted_handle";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** A card address: lowercase letters, numbers and dashes, 3 to 30 long. Anything else is not offered. */
export function cleanHandle(value: unknown): string | null {
  const handle = typeof value === "string" ? value.trim().toLowerCase() : "";
  // "trade-in-city" addresses open a search page, so they are never offered as a card name.
  return /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(handle) && !handle.includes("--") && !/^.+-in-.+$/.test(handle)
    ? handle
    : null;
}

export function rememberWantedHandle(value: unknown): void {
  const handle = cleanHandle(value);
  if (!handle) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ handle, at: Date.now() }));
  } catch { /* private mode: the card just gets its usual address */ }
}

export function wantedHandle(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!saved || typeof saved.at !== "number" || Date.now() - saved.at > MAX_AGE_MS) return null;
    return cleanHandle(saved.handle);
  } catch {
    return null;
  }
}

export function forgetWantedHandle(): void {
  try {
    localStorage.removeItem(KEY);
  } catch { /* nothing to forget */ }
}

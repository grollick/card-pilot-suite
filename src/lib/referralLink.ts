// The share code a visitor arrived with (guzzl.pro/{handle}?ref=CODE), kept for this browser tab
// only, so the card's forms and the booking page can pass it to the server. The server decides
// whether it counts; nothing here is trusted.
const key = (handle: string) => `guzzl-ref:${handle.trim().toLowerCase()}`;

export function rememberRef(handle: string | null | undefined, code: string | null | undefined): void {
  if (!handle || !code) return;
  try { sessionStorage.setItem(key(handle), code); } catch { /* private mode: the code is simply not kept */ }
}

export function refFor(handle: string | null | undefined): string | null {
  if (!handle) return null;
  try { return sessionStorage.getItem(key(handle)); } catch { return null; }
}

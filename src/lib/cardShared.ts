// Remembers, on this device, that the pro has shared their card
// (copied the link, opened the QR code or used a share button),
// so the "Share your card" checklist step can tick itself off.

export const CARD_SHARED_EVENT = "guzzl:card-shared";
const key = (userId: string) => `guzzl.card-shared.${userId}`;

export function hasSharedCard(userId: string | null | undefined): boolean {
  if (!userId) return false;
  try { return window.localStorage.getItem(key(userId)) === "1"; } catch { return false; }
}

export function markCardShared(userId: string | null | undefined): void {
  if (!userId) return;
  try { window.localStorage.setItem(key(userId), "1"); } catch { /* Sharing must never fail because of storage. */ }
  try { window.dispatchEvent(new Event(CARD_SHARED_EVENT)); } catch { /* no window */ }
}

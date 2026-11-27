/** Accept paths and legacy Storage links, never sign an unrelated URL. */
export function receiptPath(value: string): string | null {
  const input = value.trim();
  if (!input) return null;
  if (/^https?:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      const match = url.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/receipts\/(.+)$/);
      return match ? decodeURIComponent(match[1]) : null;
    } catch {
      return null;
    }
  }
  if (input.includes("://") || input.startsWith("/") || input.split("/").some(part => part === "..")) return null;
  return input;
}

export const RECEIPT_LINK_SECONDS = 3600;
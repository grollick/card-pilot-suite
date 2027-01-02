/** Only pictures kept in this app's own public card storage are saved with a quote request. */
export function ownQuotePhotoUrls(urls: string[], supabaseUrl: string): string[] {
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/card-assets/`;
  return urls.filter((u) => typeof u === "string" && u.startsWith(prefix) && !u.includes("..") && !/[?#\s]/.test(u)).slice(0, 10);
}

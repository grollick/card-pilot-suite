// Pulls image addresses out of scraped HTML in linear time.
// Scraped pages are untrusted: every search here is bounded, so a crafted page
// (thousands of unclosed tags) cannot stall the function.

export const MAX_HTML_SCAN = 1_500_000;
const MAX_TAG_LENGTH = 4_000;
const MAX_TAGS = 3_000;

export function boundHtml(html: unknown): string {
  const text = typeof html === "string" ? html : "";
  return text.length > MAX_HTML_SCAN ? text.slice(0, MAX_HTML_SCAN) : text;
}

/** Each `<name ...>` tag, skipping any tag that is unclosed or longer than MAX_TAG_LENGTH. */
function findTags(html: string, name: "img" | "meta"): string[] {
  const opener = name === "img" ? /<img\b/gi : /<meta\b/gi;
  const found: string[] = [];
  let m: RegExpExecArray | null;
  while (found.length < MAX_TAGS && (m = opener.exec(html)) !== null) {
    const window = html.slice(m.index, m.index + MAX_TAG_LENGTH);
    const end = window.indexOf(">");
    if (end === -1) continue;
    found.push(window.slice(0, end + 1));
  }
  return found;
}

function attr(tag: string, name: string): string | undefined {
  const exact = new RegExp(`\\s${name}\\s?=\\s?["']([^"']*)["']`, "i").exec(tag);
  return exact?.[1];
}

export function extractOgImages(rawHtml: unknown): string[] {
  const urls: string[] = [];
  for (const tag of findTags(boundHtml(rawHtml), "meta")) {
    if ((attr(tag, "property") ?? "").toLowerCase() !== "og:image") continue;
    const content = attr(tag, "content");
    if (content) urls.push(content);
  }
  return urls;
}

export function extractImgTags(rawHtml: unknown): { url: string; alt: string; width?: number }[] {
  const images: { url: string; alt: string; width?: number }[] = [];
  for (const tag of findTags(boundHtml(rawHtml), "img")) {
    const url = attr(tag, "src") ?? attr(tag, "data-src");
    if (!url) continue;
    const widthText = /\swidth\s?=\s?["']?(\d{1,6})/i.exec(tag)?.[1];
    images.push({ url, alt: attr(tag, "alt") ?? "", width: widthText ? parseInt(widthText, 10) : undefined });
  }
  return images;
}

import DOMPurify from "dompurify";

/** Blog pages always point search engines at the live site, never a preview address. */
export const BLOG_ORIGIN = "https://guzzl.pro";
export const blogUrl = (slug?: string) => (slug ? `${BLOG_ORIGIN}/blog/${encodeURIComponent(slug)}` : `${BLOG_ORIGIN}/blog`);

/** Share the live article address, never the preview address the reader may be using. */
export function socialShareUrl(network: "facebook" | "linkedin", articleUrl: string): string {
  const url = encodeURIComponent(articleUrl);
  return network === "facebook"
    ? `https://www.facebook.com/sharer/sharer.php?u=${url}`
    : `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
}

export interface BlogArticleSummary {
  id?: string | number;
  slug: string;
  title: string;
  meta_description?: string | null;
  published?: string | null;
  updated?: string | null;
  read_time?: number | string | null;
  keywords?: unknown;
  featured_image?: unknown;
  language?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
  hero_image_url?: string | null;
}

export interface BlogArticle extends BlogArticleSummary {
  content_html?: string | null;
  jsonLd?: unknown;
}

export interface TocEntry {
  id: string;
  text: string;
}

const ALLOWED_TAGS = [
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "div", "span", "section",
  "ul", "ol", "li", "dl", "dt", "dd",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
  "a", "blockquote", "strong", "em", "b", "i", "u", "s", "del", "mark", "sup", "sub",
  "code", "pre", "kbd", "img", "figure", "figcaption", "details", "summary",
];
const ALLOWED_ATTR = [
  "href", "title", "id", "target", "rel", "src", "alt", "width", "height", "loading",
  "colspan", "rowspan", "scope", "start", "lang", "dir",
];

/** Removes anything that could run code: script, style, iframe, on* handlers and javascript: links. */
export function sanitizeArticleHtml(html: string | null | undefined): string {
  if (!html) return "";
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  }) as string;
}

const isKeyTakeaways = (text: string) => /^key\s+takeaways\s*:?$/i.test(text.trim());

function slugify(text: string): string {
  return text.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "section";
}

/**
 * Cleans the article HTML and builds the table of contents from its h2 headings.
 * "Key takeaways" and anything marked id="faq" are left out of the contents list.
 */
export function prepareArticle(html: string | null | undefined): { html: string; toc: TocEntry[] } {
  const clean = sanitizeArticleHtml(html);
  if (!clean) return { html: "", toc: [] };
  const doc = new DOMParser().parseFromString(`<body>${clean}</body>`, "text/html");
  const body = doc.body;

  // The page title is the only h1.
  body.querySelectorAll("h1").forEach((h1) => {
    const h2 = doc.createElement("h2");
    if (h1.id) h2.id = h1.id;
    h2.innerHTML = h1.innerHTML;
    h1.replaceWith(h2);
  });

  body.querySelectorAll("a[target]").forEach((a) => a.setAttribute("rel", "noopener noreferrer"));

  const used = new Set<string>();
  body.querySelectorAll("[id]").forEach((el) => used.add(el.id));
  const toc: TocEntry[] = [];
  body.querySelectorAll("h2").forEach((h2) => {
    const text = (h2.textContent || "").trim();
    if (!text || isKeyTakeaways(text)) return;
    if (h2.id === "faq" || h2.closest('[id="faq"]')) return;
    if (!h2.id) {
      const base = slugify(text);
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      h2.id = id;
    }
    toc.push({ id: h2.id, text });
  });

  return { html: body.innerHTML, toc };
}

/**
 * JSON-LD text for the page head, or null when there is nothing to add.
 * "<" is escaped so the text can never close its own script tag.
 */
export function jsonLdText(jsonLd: unknown, canonical: string): string | null {
  if (!jsonLd || typeof jsonLd !== "object" || Array.isArray(jsonLd)) return null;
  if (Object.keys(jsonLd as object).length === 0) return null;
  const data: Record<string, unknown> = { ...(jsonLd as Record<string, unknown>) };
  if (!data.url) {
    data.url = canonical;
    data.mainEntityOfPage = canonical;
  }
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** The Blog link is shown only once at least one article has loaded. */
export function shouldShowBlogLink(articles: unknown): boolean {
  return Array.isArray(articles) && articles.length > 0;
}

const RTL = new Set(["ar", "he", "fa", "ur"]);

/** lang for non-English articles, plus dir="rtl" for right-to-left languages. */
export function articleLangAttrs(language: string | null | undefined): { lang?: string; dir?: "rtl" } {
  const lang = (language || "").trim();
  if (!lang) return {};
  const base = lang.toLowerCase().split(/[-_]/)[0];
  if (base === "en") return {};
  return RTL.has(base) ? { lang, dir: "rtl" } : { lang };
}

export function formatBlogDate(value: string | null | undefined): string {
  if (!value) return "";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const d = dateOnly ? new Date(+dateOnly[1], +dateOnly[2] - 1, +dateOnly[3]) : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export function formatReadTime(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number" || /^\d+$/.test(String(value).trim())) return `${Number(value)} min read`;
  return String(value);
}

export function articleThumbnail(a: BlogArticleSummary): string | null {
  const f = a.featured_image as any;
  const url = a.hero_image_url || (typeof f === "string" ? f : f?.url);
  return typeof url === "string" && /^https:\/\//.test(url) ? url : null;
}

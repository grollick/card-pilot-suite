import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { fetchAllArticles } from "../_shared/heycatch.ts";
import { mergeBlogArticles } from "../_shared/editorialArticles.ts";

const SITE = "https://guzzl.pro";

// Public marketing pages only. Nothing under /app, /auth, /onboarding or any private page.
const PAGES = [
  "/",
  "/pricing",
  "/about",
  "/products",
  "/discover",
  "/marketplace",
  "/request-service",
  "/for/contractors",
  "/for/barbers",
  "/for/realtors",
  "/for/photographers",
  "/for/landscapers",
  "/security",
  "/privacy",
  "/terms",
  "/blog",
  "/demo/demo-contractor",
  "/demo/demo-barber",
  "/demo/demo-realtor",
  "/demo/demo-photographer",
  "/demo/demo-landscaper",
  "/demo/demo-trainer",
];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** lastmod only from the article's own `updated` value; left out when it is not a real date. */
function lastmod(updated: unknown): string | null {
  if (typeof updated !== "string" || !updated.trim()) return null;
  const v = updated.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let articles: any[] = [];
  let ok = true;
  try {
    articles = await fetchAllArticles();
  } catch (e) {
    ok = false;
    console.error("sitemap: articles unavailable", (e as { status?: number })?.status ?? "");
  }

  const urls = PAGES.map((p) => `  <url><loc>${esc(SITE + p)}</loc></url>`);
  for (const a of mergeBlogArticles(articles)) {
    if (typeof a?.slug !== "string" || !a.slug) continue;
    const mod = lastmod(a.updated);
    urls.push(
      `  <url><loc>${esc(`${SITE}/blog/${encodeURIComponent(a.slug)}`)}</loc>${mod ? `<lastmod>${esc(mod)}</lastmod>` : ""}</url>`,
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/xml; charset=utf-8",
      // A sitemap built while articles could not be read is not kept for long.
      "Cache-Control": ok ? "public, max-age=300" : "public, max-age=60",
    },
  });
});

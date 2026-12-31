import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { fetchAllArticles } from "../_shared/heycatch.ts";
import { mergeBlogArticles } from "../_shared/editorialArticles.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { cardSitemapEntries } from "./cards.ts";

const SITE = "https://guzzl.pro";

// Public marketing pages only. Nothing under /app, /auth, /onboarding or any private page.
const PAGES = [
  "/",
  "/pricing",
  "/about",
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

  // Published cards the public can see, extra cards included. Demo, suspended and unconfirmed accounts are left out.
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data, error } = await db.rpc("get_card_share_list");
    if (error) throw error;
    for (const entry of cardSitemapEntries(data ?? [])) {
      urls.push(`  <url><loc>${esc(SITE + entry.path)}</loc>${entry.lastmod ? `<lastmod>${esc(entry.lastmod)}</lastmod>` : ""}</url>`);
    }
  } catch (e) {
    ok = false;
    console.error("sitemap: cards unavailable", (e as { code?: string })?.code ?? "");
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

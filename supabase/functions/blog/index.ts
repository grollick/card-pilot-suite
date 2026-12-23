import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { fetchAllArticles, fetchArticle, HeyCatchError } from "../_shared/heycatch.ts";
import { mergeBlogArticles, getEditorialArticle } from "../_shared/editorialArticles.ts";

const CACHE = "public, max-age=120";

const json = (status: number, body: unknown, cache = "no-store") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": cache },
  });

const Input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }),
  z.object({ action: z.literal("get"), slug: z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Unknown article") }),
]);

const LISTED_TTL_MS = 120_000;
let listed: { at: number; slugs: Set<string> } | null = null;
const rememberListed = (articles: any[]) => {
  listed = { at: Date.now(), slugs: new Set(articles.map((a) => a?.slug).filter((s) => typeof s === "string")) };
};
async function isListedSlug(slug: string): Promise<boolean> {
  const age = listed ? Date.now() - listed.at : Infinity;
  // A miss re-reads the list at most every 15 seconds, so guessing cannot flood the article service.
  if (age > LISTED_TTL_MS || (!listed!.slugs.has(slug) && age > 15_000)) rememberListed(await fetchAllArticles());
  return listed!.slugs.has(slug);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let raw: unknown;
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    raw = { action: q.get("action") ?? "list", slug: q.get("slug") ?? undefined };
  } else {
    try {
      raw = await req.json();
    } catch {
      return json(400, { error: "Send a JSON body with an action." });
    }
  }
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return json(400, { error: parsed.error.flatten().fieldErrors });

  try {
    if (parsed.data.action === "list") {
      const remote = await fetchAllArticles();
      rememberListed(remote);
      const articles = mergeBlogArticles(remote);
      return json(200, { articles, total: articles.length }, CACHE);
    }
    const editorial = getEditorialArticle(parsed.data.slug);
    // Only articles on the public list can be opened, so a guessed address never reaches an unlisted one.
    if (!editorial && !(await isListedSlug(parsed.data.slug))) return json(404, { error: "not_found" }, CACHE);
    const article = editorial ?? await fetchArticle(parsed.data.slug);
    if (!article || typeof article !== "object") return json(404, { error: "not_found" }, CACHE);
    return json(200, { article }, CACHE);
  } catch (e) {
    const status = e instanceof HeyCatchError ? e.status : 500;
    console.error("blog:", parsed.data.action, status);
    // Independent editorial posts stay available when HeyCatch cannot answer.
    if (parsed.data.action === "list") {
      const articles = mergeBlogArticles([]);
      return json(200, { articles, total: articles.length }, "public, max-age=30");
    }
    if ((status === 404 || status === 403) && parsed.data.action === "get") return json(404, { error: "not_found" }, CACHE);
    return json(502, { error: "unavailable" });
  }
});

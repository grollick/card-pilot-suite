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
      const articles = mergeBlogArticles(await fetchAllArticles());
      return json(200, { articles, total: articles.length }, CACHE);
    }
    const article = getEditorialArticle(parsed.data.slug) ?? await fetchArticle(parsed.data.slug);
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

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { proLogoFor } from "../_shared/brandLogoServer.ts";
import { LOGO_PLACE_BG } from "../_shared/brandLogoPick.ts";

// App details for ONE public card, so a customer can keep that card on their home screen: the icon
// opens guzzl.pro/handle (or /handle/slug) with the pro's name and photo. Public, read-only, and it
// answers only for a card the public can already see (read with the public key, so the same access
// rules as the card page apply). No contact details are returned.

const PART = /^[a-z0-9][a-z0-9_-]{0,62}$/;
const ORIGINS = ["https://guzzl.pro", "https://www.guzzl.pro", "https://card-pilot-suite.lovable.app"];
const Query = z.object({
  handle: z.string().regex(PART),
  slug: z.string().regex(PART).optional(),
  origin: z.string().max(100).optional(),
});

const STORAGE_MARKER = "/storage/v1/object/public/";
function squareIcon(photo: unknown, size: number, fit: "cover" | "contain" = "cover"): string | null {
  const value = typeof photo === "string" ? photo.trim() : "";
  const at = value.indexOf(STORAGE_MARKER);
  if (!/^https:\/\//i.test(value) || at === -1) return null;
  const path = value.slice(at + STORAGE_MARKER.length).split("?")[0];
  return `${value.slice(0, at)}/storage/v1/render/image/public/${path}?width=${size}&height=${size}&resize=${fit}&quality=80`;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": status === 200 ? "application/manifest+json" : "application/json",
      "Cache-Control": status === 200 ? "public, max-age=300" : "no-store",
    },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return reply({ error: "Method not allowed" }, 405);
  try {
    const params = new URL(req.url).searchParams;
    const parsed = Query.safeParse({
      handle: (params.get("handle") || "").toLowerCase(),
      slug: params.get("slug")?.toLowerCase() || undefined,
      origin: params.get("origin") || undefined,
    });
    if (!parsed.success) return reply({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const { handle, slug } = parsed.data;
    const origin = ORIGINS.includes(parsed.data.origin ?? "") ? parsed.data.origin! : ORIGINS[0];

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: rows } = await db.rpc("get_public_card_profile", { p_handle: handle });
    const profile = (rows as Record<string, unknown>[] | null)?.[0];
    if (!profile?.id) return reply({ error: "Card not found" }, 404);

    // Read as the public: an unpublished or paused card is simply not there.
    let cards = db.from("cards").select("company, label, slug, is_primary").eq("user_id", profile.id as string).eq("status", "published");
    cards = slug ? cards.eq("slug", slug) : cards.eq("is_primary", true);
    const { data: card } = await cards.limit(1).maybeSingle();
    if (!card) return reply({ error: "Card not found" }, 404);

    const path = slug ? `/${handle}/${slug}` : `/${handle}`;
    const name = clean(profile.name, 45) || clean(card.company, 45) || clean(profile.company, 45) || "guzzl.pro";
    const short = (clean(profile.name, 40).split(" ")[0] || name).slice(0, 12);
    // The pro's brand logo is the icon when they have one (the copy that reads on white, fitted whole into the square); else their photo.
    const logo = await proLogoFor(db, profile.id as string, { background: LOGO_PLACE_BG.listing, raster: true, mustRead: true });
    const photoIcons = [192, 512].map((size) => ({ src: logo ? squareIcon(logo, size, "contain") : squareIcon(profile.avatar_url, size), sizes: `${size}x${size}` })).filter((i) => i.src);
    const icons = photoIcons.length
      ? photoIcons.map((i) => ({ ...i, purpose: "any" }))
      : [
          { src: `${origin}/pwa/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: `${origin}/pwa/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
        ];

    return reply({
      id: `${origin}${path}`,
      name,
      short_name: short,
      description: `${name} on guzzl.pro`,
      start_url: `${origin}${path}?source=homescreen`,
      scope: `${origin}/`,
      display: "standalone",
      theme_color: "#3B82F6",
      background_color: "#FFFFFF",
      icons,
    });
  } catch (error) {
    console.error("card-manifest error", error instanceof Error ? error.message : error);
    return reply({ error: "Something went wrong" }, 500);
  }
});

import fs from "node:fs";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";
import { addCardsToSitemap, cardPreviewPages, type CardShareRow } from "./src/lib/cardShareMeta";

// Publishing refuses a site with more than 50,000 files; card preview pages stay far below that.
const MAX_CARD_PREVIEW_PAGES = Number(process.env.MAX_CARD_PREVIEW_PAGES) || 5000;

/**
 * After the site is built, writes dist/<handle>/index.html (and dist/<handle>/<slug>/index.html)
 * for every card the public can see: the same app page, with that card's name, trade, city and
 * photo in the link-preview tags. Link-preview robots do not run the app, so this is what they read.
 * The pages are as fresh as the last publish. If the card list cannot be read, the build still succeeds.
 */
export function cardPreviews(): Plugin {
  let outDir = "dist";
  let env: Record<string, string> = {};
  return {
    name: "guzzl-card-previews",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      env = loadEnv(config.mode, config.root, "VITE_");
    },
    async closeBundle() {
      const url = env.VITE_SUPABASE_URL;
      const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const indexFile = path.join(outDir, "index.html");
      if (!url || !key || !fs.existsSync(indexFile) || process.env.SKIP_CARD_PREVIEWS === "1") return;
      try {
        const res = await fetch(`${url}/rest/v1/rpc/get_card_share_list`, {
          method: "POST",
          headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: "{}",
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw new Error(`card list answered ${res.status}`);
        const rows = (await res.json()) as CardShareRow[];
        const pages = cardPreviewPages(Array.isArray(rows) ? rows : [], fs.readFileSync(indexFile, "utf8"), MAX_CARD_PREVIEW_PAGES);
        // Never write over something the build itself produced.
        const builtNames = new Set(fs.readdirSync(outDir).map((n) => n.toLowerCase()));
        let written = 0;
        for (const page of pages) {
          const file = path.join(outDir, page.file);
          if (!file.startsWith(outDir + path.sep) || builtNames.has(page.file.split("/")[0].toLowerCase())) continue;
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, page.html);
          written++;
        }
        const sitemap = path.join(outDir, "sitemap.xml");
        if (fs.existsSync(sitemap)) fs.writeFileSync(sitemap, addCardsToSitemap(fs.readFileSync(sitemap, "utf8"), pages));
        console.log(`card previews: ${written} page${written === 1 ? "" : "s"} written`);
      } catch (error) {
        console.warn(`card previews skipped: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  };
}

// Writes looks.json: the saved look (theme_json) of every template, for audit.py.
import { CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook } from "../../src/lib/cardTemplates";
const out: Record<string, any> = {};
for (const t of [...WHOLE_CARD_TEMPLATES, ...CARD_TEMPLATES_V2]) out[t.id] = buildTemplateLook(t, {}, { keepColours: false });
out.modern = { cardLayout: "modern" };
await Bun.write(new URL("./looks.json", import.meta.url).pathname, JSON.stringify(out));
console.log(Object.keys(out).length, "looks written");

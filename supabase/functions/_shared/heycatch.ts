// HeyCatch blog API client. The key is only ever sent as the `key` query
// parameter, and the request URL is never logged because it carries the key.
const BASE = "https://api.heycatch.ai/v1";
const PAGE = 50;
const MAX_PAGES = 40;
const TIMEOUT_MS = 8000;
const MAX_RETRY_WAIT_S = 10;

export class HeyCatchError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call(path: string, params: Record<string, string> = {}): Promise<any> {
  const key = Deno.env.get("HEYCATCH_API_KEY");
  if (!key) throw new HeyCatchError(503, "HEYCATCH_API_KEY is not set");
  const url = new URL(BASE + path);
  url.searchParams.set("key", key);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      throw new HeyCatchError(504, "HeyCatch did not answer in time");
    }
    if (res.status === 429 && attempt === 0) {
      await res.body?.cancel();
      const wait = Math.min(Math.max(Number(res.headers.get("Retry-After")) || 1, 0), MAX_RETRY_WAIT_S);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue; // retry once only
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new HeyCatchError(res.status, `HeyCatch answered ${res.status}`);
    }
    try {
      return await res.json();
    } catch {
      throw new HeyCatchError(502, "HeyCatch sent an unreadable answer");
    }
  }
  throw new HeyCatchError(429, "HeyCatch is rate limiting");
}

/** Every published article, newest first, read page by page. */
export async function fetchAllArticles(): Promise<any[]> {
  const all: any[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await call("/articles", { limit: String(PAGE), offset: String(all.length) });
    const batch = Array.isArray(data?.articles) ? data.articles : [];
    all.push(...batch);
    const total = typeof data?.total === "number" ? data.total : all.length;
    if (batch.length === 0 || all.length >= total) break;
  }
  return all;
}

export async function fetchArticle(slug: string): Promise<any> {
  const data = await call(`/articles/${encodeURIComponent(slug)}`);
  return data?.article ?? data;
}

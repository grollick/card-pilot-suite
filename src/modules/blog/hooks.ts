import { useQuery } from "@tanstack/react-query";
import type { BlogArticle, BlogArticleSummary } from "@/lib/blog";
import { shouldShowBlogLink } from "@/lib/blog";

// The browser only ever talks to our own `blog` function; the HeyCatch key stays on the server.
const BLOG_FN = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/blog`;
const TWO_MINUTES = 2 * 60 * 1000;

async function callBlog<T>(query: string): Promise<T> {
  const res = await fetch(`${BLOG_FN}?${query}`);
  if (!res.ok) {
    const err = new Error(`Blog request failed (${res.status})`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/** All articles, newest first. Earlier results stay on screen if a later refresh fails. */
export function useBlogArticles() {
  return useQuery({
    queryKey: ["blog", "list"],
    queryFn: async () => {
      const data = await callBlog<{ articles?: BlogArticleSummary[] }>("action=list");
      return (Array.isArray(data.articles) ? data.articles : []).filter((a) => a && a.slug && a.title);
    },
    staleTime: TWO_MINUTES,
    retry: 1,
  });
}

export function useBlogArticle(slug: string | undefined) {
  return useQuery({
    queryKey: ["blog", "article", slug],
    enabled: !!slug,
    queryFn: async () => {
      const data = await callBlog<{ article: BlogArticle }>(`action=get&slug=${encodeURIComponent(slug!)}`);
      return data.article;
    },
    staleTime: TWO_MINUTES,
    retry: (count, error: any) => error?.status !== 404 && count < 1,
  });
}

/** True only when the blog has at least one article to show. */
export function useBlogLinkVisible(): boolean {
  const { data } = useBlogArticles();
  return shouldShowBlogLink(data);
}

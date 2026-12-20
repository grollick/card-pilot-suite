import { describe, it, expect } from "vitest";
import { EDITORIAL_ARTICLES, getEditorialArticle, mergeBlogArticles } from "../../supabase/functions/_shared/editorialArticles";
import { prepareArticle, jsonLdText } from "@/lib/blog";

describe("owner-approved blog articles", () => {
  it("adds three app-focused articles without removing HeyCatch posts", () => {
    const remote = { slug: "field-service-engineer-job-guide", title: "Field service", published: "2026-12-19" };
    const list = mergeBlogArticles([remote]);
    expect(list).toHaveLength(4);
    expect(list).toContainEqual(remote);
    expect(EDITORIAL_ARTICLES).toHaveLength(3);
  });
  it("keeps local articles available with no upstream articles", () => {
    expect(mergeBlogArticles([])).toHaveLength(3);
    for (const article of EDITORIAL_ARTICLES) {
      expect(getEditorialArticle(article.slug)).toBe(article);
      const prepared = prepareArticle(article.content_html);
      expect(prepared.toc.length).toBeGreaterThanOrEqual(5);
      expect(prepared.html).not.toContain("<h1");
      expect(JSON.parse(jsonLdText(article.jsonLd, `https://guzzl.pro/blog/${article.slug}`)).url).toBe(`https://guzzl.pro/blog/${article.slug}`);
    }
  });
  it("deduplicates slugs and uses newest-first publication order", () => {
    const list = mergeBlogArticles([
      { slug: EDITORIAL_ARTICLES[0].slug, title: "Collision" },
      { slug: "newest", title: "Newest", published_at: "2026-12-21T00:00:00Z" },
    ]);
    expect(list).toHaveLength(4);
    expect(list[0].slug).toBe("newest");
    expect(list.find(a => a.slug === EDITORIAL_ARTICLES[0].slug).title).toBe(EDITORIAL_ARTICLES[0].title);
    expect(getEditorialArticle("unknown")).toBeUndefined();
  });
});
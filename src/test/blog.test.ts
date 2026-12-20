import { describe, expect, it } from "vitest";
import { articleLangAttrs, blogUrl, jsonLdText, prepareArticle, sanitizeArticleHtml, shouldShowBlogLink, socialShareUrl } from "@/lib/blog";

describe("blog article sanitizer", () => {
  const dirty = `
    <h2 id="why-it-matters" onclick="steal()">Why it matters</h2>
    <p style="color:red" onmouseover="steal()">Hello <strong>there</strong> <em>pro</em> <code>x</code></p>
    <script>alert(1)</script><style>p{display:none}</style>
    <iframe src="https://evil.example"></iframe>
    <a href="javascript:alert(1)">bad</a> <a href="https://guzzl.pro/pricing">good</a>
    <ul><li>one</li></ul><blockquote>quote</blockquote>
    <table><tr><td>cell</td></tr></table>`;
  const clean = sanitizeArticleHtml(dirty);

  it("strips script, style and iframe", () => {
    expect(clean).not.toMatch(/<script|<style|<iframe/i);
    expect(clean).not.toContain("alert(1)");
  });
  it("strips on* handlers, inline styles and javascript: links", () => {
    expect(clean).not.toMatch(/onclick|onmouseover|style=/i);
    expect(clean).not.toMatch(/javascript:/i);
  });
  it("keeps h2 ids and ordinary content", () => {
    expect(clean).toContain('<h2 id="why-it-matters">Why it matters</h2>');
    expect(clean).toContain('href="https://guzzl.pro/pricing"');
    expect(clean).toMatch(/<strong>there<\/strong>/);
    expect(clean).toMatch(/<table>[\s\S]*<td>cell<\/td>/);
    expect(clean).toMatch(/<blockquote>quote<\/blockquote>/);
  });
  it("returns an empty string for missing content", () => {
    expect(sanitizeArticleHtml(null)).toBe("");
  });
});

describe("blog table of contents", () => {
  const { html, toc } = prepareArticle(`
    <h1>Second title</h1>
    <h2 id="key-takeaways">Key takeaways</h2><ul><li>a</li></ul>
    <h2 id="first">First part</h2><p>x</p>
    <h2>No id here</h2>
    <h2>No id here</h2>
    <h2 id="faq">Frequently asked questions</h2>
    <section id="faq-wrap"><div id="faq"><h2 id="inner">Questions</h2></div></section>`);

  it("skips Key takeaways and anything marked id=faq", () => {
    const texts = toc.map((t) => t.text);
    expect(texts).not.toContain("Key takeaways");
    expect(texts).not.toContain("Frequently asked questions");
    expect(texts).not.toContain("Questions");
    expect(texts).toContain("First part");
  });
  it("keeps existing ids and gives unique ids to headings without one", () => {
    expect(toc.find((t) => t.text === "First part")?.id).toBe("first");
    const ids = toc.filter((t) => t.text === "No id here").map((t) => t.id);
    expect(ids).toEqual(["no-id-here", "no-id-here-2"]);
    expect(html).toContain('id="no-id-here-2"');
  });
  it("leaves the page title as the only h1", () => {
    expect(html).not.toMatch(/<h1/i);
    expect(toc[0].text).toBe("Second title");
  });
});

describe("blog JSON-LD", () => {
  const canonical = "https://guzzl.pro/blog/my-post";
  it("escapes < so the text cannot close its script tag", () => {
    const out = jsonLdText({ "@type": "Article", url: canonical, headline: "</script><script>alert(1)</script>" }, canonical)!;
    expect(out).not.toContain("<");
    expect(out).toContain("\\u003c/script>");
    expect(JSON.parse(out).headline).toBe("</script><script>alert(1)</script>");
  });
  it("fills url and mainEntityOfPage only when url is missing", () => {
    const filled = JSON.parse(jsonLdText({ "@type": "Article" }, canonical)!);
    expect(filled.url).toBe(canonical);
    expect(filled.mainEntityOfPage).toBe(canonical);
    const kept = JSON.parse(jsonLdText({ url: "https://guzzl.pro/x", mainEntityOfPage: "keep" }, canonical)!);
    expect(kept.url).toBe("https://guzzl.pro/x");
    expect(kept.mainEntityOfPage).toBe("keep");
  });
  it("adds nothing for empty or non-object values", () => {
    for (const v of [null, undefined, {}, [], "text", 3]) expect(jsonLdText(v, canonical)).toBeNull();
  });
});

describe("blog social sharing", () => {
  it("shares the production homepage and industry landing addresses", () => {
    for (const pageUrl of ["https://guzzl.pro/", "https://guzzl.pro/for/contractors"]) {
      expect(new URL(socialShareUrl("facebook", pageUrl)).searchParams.get("u")).toBe(pageUrl);
      expect(new URL(socialShareUrl("linkedin", pageUrl)).searchParams.get("url")).toBe(pageUrl);
    }
  });
  it("shares the encoded live article URL on Facebook and LinkedIn", () => {
    const articleUrl = blogUrl("capture leads & book jobs");
    const encoded = encodeURIComponent(articleUrl);
    expect(articleUrl).toBe("https://guzzl.pro/blog/capture%20leads%20%26%20book%20jobs");
    expect(socialShareUrl("facebook", articleUrl)).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encoded}`);
    expect(socialShareUrl("linkedin", articleUrl)).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`);
  });
});

describe("blog navigation and language rules", () => {
  it("hides the Blog link while the list is empty, loading or failed", () => {
    expect(shouldShowBlogLink(undefined)).toBe(false);
    expect(shouldShowBlogLink(null)).toBe(false);
    expect(shouldShowBlogLink([])).toBe(false);
    expect(shouldShowBlogLink([{ slug: "a", title: "A" }])).toBe(true);
  });
  it("sets lang only for non-English and rtl for ar, he, fa, ur", () => {
    expect(articleLangAttrs("en")).toEqual({});
    expect(articleLangAttrs("en-US")).toEqual({});
    expect(articleLangAttrs(undefined)).toEqual({});
    expect(articleLangAttrs("es")).toEqual({ lang: "es" });
    for (const l of ["ar", "he", "fa", "ur"]) expect(articleLangAttrs(l)).toEqual({ lang: l, dir: "rtl" });
  });
});

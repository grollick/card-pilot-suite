import { describe, expect, it } from "vitest";
import { extractImgTags, extractOgImages, MAX_HTML_SCAN } from "../../supabase/functions/_shared/htmlImages";

describe("scraped page image extraction", () => {
  it("finds og:image and img tags with alt and width", () => {
    const html = `<meta property="og:image" content="https://example.com/og.jpg">
      <img class="a" src="https://example.com/a.jpg" alt="Deck" width="640">
      <img src='/b.png'>`;
    expect(extractOgImages(html)).toEqual(["https://example.com/og.jpg"]);
    expect(extractImgTags(html)).toEqual([
      { url: "https://example.com/a.jpg", alt: "Deck", width: 640 },
      { url: "/b.png", alt: "", width: undefined },
    ]);
  });

  it("stays fast on a crafted page of unclosed tags", () => {
    const crafted = "<img a ".repeat(MAX_HTML_SCAN / 4) + "<meta property ".repeat(200_000);
    const started = Date.now();
    expect(extractImgTags(crafted)).toEqual([]);
    expect(extractOgImages(crafted)).toEqual([]);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

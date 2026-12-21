import { describe, expect, it } from "vitest";
import { publicHttpUrl } from "../../supabase/functions/_shared/safeUrl";

describe("publicHttpUrl", () => {
  it("accepts ordinary public websites and adds https when missing", () => {
    expect(publicHttpUrl("example.com/about")).toBe("https://example.com/about");
    expect(publicHttpUrl("http://www.instagram.com/some.pro")).toBe("http://www.instagram.com/some.pro");
  });

  it("refuses internal, numeric-private and odd addresses", () => {
    for (const bad of [
      "http://localhost/admin", "https://127.0.0.1", "https://10.0.0.5/x", "https://192.168.1.1",
      "https://169.254.169.254/latest/meta-data", "https://172.20.0.1", "https://[::1]/", "https://intranet",
      "https://db.internal/x", "ftp://example.com", "file:///etc/passwd", "javascript:alert(1)",
      "https://user:pw@example.com", "https://example.com:8443", "https://2130706433", "", null, 42,
    ]) expect(publicHttpUrl(bad)).toBeNull();
  });

  it("can require https", () => {
    expect(publicHttpUrl("http://example.com/a.png", { httpsOnly: true })).toBeNull();
    expect(publicHttpUrl("https://example.com/a.png", { httpsOnly: true })).toBe("https://example.com/a.png");
  });
});

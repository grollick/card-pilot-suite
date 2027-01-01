import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import {
  installPromptsAllowed, isIosDevice, isPreviewHost, pwaLandingPath, swAllowed, SW_HOSTS,
} from "@/lib/pwa";
import { forgetCard, recalledCard, recentCards, RECENT_CARD_LIMIT, rememberCard, isOfflineFailure } from "@/lib/recentCards";
import { cardIconLabel, cardManifestUrl, squareIconUrl } from "@/lib/cardInstall";
import { hasUsedFindAPro } from "@/components/pwa/InstallHint";
import { offlineWorker } from "../../pwa.config";

const auth = vi.hoisted(() => ({ user: null as null | { id: string }, loading: false, roles: [] as { role: string }[] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: auth.user, loading: auth.loading }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: any = { select: () => q, eq: () => q, limit: () => Promise.resolve({ data: auth.roles }) };
      return q;
    },
  },
}));
import PwaOpenRoute from "@/components/pwa/PwaOpenRoute";

const read = (p: string) => readFileSync(p, "utf8");
const live = { prod: true, inIframe: false, hostname: "guzzl.pro", search: "" };

describe("offline support never runs in the editor preview", () => {
  it("runs only on guzzl.pro and www.guzzl.pro", () => {
    expect(SW_HOSTS).toEqual(["guzzl.pro", "www.guzzl.pro"]);
    expect(swAllowed(live)).toBe(true);
    expect(swAllowed({ ...live, hostname: "WWW.guzzl.pro" })).toBe(true);
  });

  it.each([
    "id-preview--8d135371-349f-4cc6-923b-fa087fca0e52.lovable.app",
    "preview--card-pilot-suite.lovable.app",
    "id-preview-2--8d135371.lovable.app",
    "card-pilot-suite.lovable.app",
    "project--8d135371-dev.lovable.app",
    "abc.lovableproject.com",
    "x.lovableproject-dev.com",
    "beta.lovable.dev",
    "localhost",
    "evil-guzzl.pro",
    "guzzl.pro.example.com",
  ])("is refused on %s", (hostname) => {
    expect(swAllowed({ ...live, hostname })).toBe(false);
  });

  it("is refused in an iframe, in development and with ?sw=off, even on the live address", () => {
    expect(swAllowed({ ...live, inIframe: true })).toBe(false);
    expect(swAllowed({ ...live, prod: false })).toBe(false);
    expect(swAllowed({ ...live, search: "?sw=off" })).toBe(false);
  });

  it("knows a preview address from a published one", () => {
    expect(isPreviewHost("id-preview--abc.lovable.app")).toBe(true);
    expect(isPreviewHost("card-pilot-suite.lovable.app")).toBe(false);
    expect(isPreviewHost("preview-v2--shop.example.com")).toBe(false);
  });

  it("has one place that registers the worker, and it removes old ones where it may not run", () => {
    const wrapper = read("src/lib/registerServiceWorker.ts");
    expect(wrapper).toContain("if (!swAllowed({ prod: import.meta.env.PROD, ...env })) { void removeAppWorkers(); return; }");
    expect(read("src/main.tsx")).toContain("registerServiceWorker();");
    expect(read("index.html")).not.toMatch(/serviceWorker/);
    expect(offlineWorker.injectRegister).toBeNull();
    expect(offlineWorker.devOptions).toEqual({ enabled: false });
    expect(offlineWorker.filename).toBe("sw.js");
  });
});

describe("what the offline worker keeps", () => {
  const rules = offlineWorker.workbox!.runtimeCaching!;
  const self = { location: { origin: "https://guzzl.pro" } };
  const match = (i: number, href: string, mode = "cors", method = "GET") => {
    // The rules are copied into the worker as written; run them the way the worker would.
    const fn = new Function("self", `return (${String(rules[i].urlPattern)})`)(self);
    return !!fn({ url: new URL(href), request: { mode, method } });
  };

  it("loads pages from the network first and never keeps a page as the first choice", () => {
    expect(rules[0].handler).toBe("NetworkFirst");
    expect(match(0, "https://guzzl.pro/mike", "navigate")).toBe(true);
    expect(match(0, "https://guzzl.pro/~oauth/callback", "navigate")).toBe(false);
    expect(offlineWorker.workbox!.navigateFallback).toBeNull();
    expect(offlineWorker.workbox!.globPatterns).toEqual(["index.html"]);
    expect(offlineWorker.workbox!.cleanupOutdatedCaches).toBe(true);
  });

  it("keeps only built files with a hash in their name", () => {
    expect(rules[1].handler).toBe("CacheFirst");
    expect(match(1, "https://guzzl.pro/assets/index-B3x9KqLm.js")).toBe(true);
    expect(match(1, "https://guzzl.pro/assets/index.js")).toBe(false);
    expect(match(1, "https://guzzl.pro/sitemap.xml")).toBe(false);
  });

  it.each([
    "https://yxsn.supabase.co/rest/v1/leads?select=*",
    "https://yxsn.supabase.co/auth/v1/token?grant_type=refresh_token",
    "https://yxsn.supabase.co/functions/v1/create-booking",
    "https://yxsn.supabase.co/storage/v1/object/sign/receipts/u/1.jpg?token=abc",
    "https://yxsn.supabase.co/storage/v1/object/authenticated/receipts/u/1.jpg",
    "https://guzzl.pro/api/anything",
  ])("never keeps %s", (href) => {
    for (let i = 0; i < rules.length; i++) expect(match(i, href)).toBe(false);
  });

  it.each([
    "https://yxsn.supabase.co/storage/v1/object/public/card-assets/u/cover-video-1.mp4",
    "https://yxsn.supabase.co/storage/v1/object/public/card-assets/u/clip.webm",
    "https://yxsn.supabase.co/storage/v1/object/public/card-assets/u/intro.MOV",
  ])("leaves the card video %s to the browser, so it plays after a refresh", (href) => {
    for (let i = 0; i < rules.length; i++) expect(match(i, href)).toBe(false);
  });

  it("clears videos an earlier version kept beside the photos", () => {
    const worker = readFileSync("public/push-worker.js", "utf8");
    expect(worker).toMatch(/addEventListener\('activate'/);
    expect(worker).toContain("caches.open('public-photos')");
    expect(match(3, "https://yxsn.supabase.co/storage/v1/render/image/public/card-assets/u/a.png?width=180")).toBe(true);
  });

  it("keeps public card photos and fonts for a short time, with a size limit", () => {
    expect(match(3, "https://yxsn.supabase.co/storage/v1/object/public/card-assets/u/photo.jpg")).toBe(true);
    expect(match(2, "https://fonts.gstatic.com/s/inter/v1/a.woff2")).toBe(true);
    for (const i of [2, 3]) {
      expect(rules[i].handler).toBe("StaleWhileRevalidate");
      const exp = (rules[i].options as any).expiration;
      expect(exp.maxEntries).toBeLessThanOrEqual(60);
      expect(exp.maxAgeSeconds).toBeLessThanOrEqual(7 * 24 * 60 * 60);
    }
  });
});

describe("where the home-screen icon opens", () => {
  it("a signed-in pro goes to the dashboard, everyone else to Find a pro", () => {
    expect(pwaLandingPath({ search: "?source=pwa", signedIn: true, isCustomerAccount: false })).toBe("/app");
    expect(pwaLandingPath({ search: "?source=pwa", signedIn: false, isCustomerAccount: false })).toBe("/marketplace");
    expect(pwaLandingPath({ search: "?source=pwa", signedIn: true, isCustomerAccount: true })).toBe("/marketplace");
  });

  it("a normal visit to the homepage stays on the homepage", () => {
    expect(pwaLandingPath({ search: "", signedIn: true, isCustomerAccount: false })).toBeNull();
    expect(pwaLandingPath({ search: "?ref=card&from=mike", signedIn: false, isCustomerAccount: false })).toBeNull();
  });

  function Where() { return <p>at {useLocation().pathname}</p>; }
  const open = (url: string) => render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/" element={<PwaOpenRoute><p>homepage</p></PwaOpenRoute>} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  beforeEach(() => { auth.user = null; auth.loading = false; auth.roles = []; });

  it("routes on open in the app itself", async () => {
    open("/?source=pwa");
    await waitFor(() => expect(screen.getByText("at /marketplace")).toBeInTheDocument());
  });
  it("sends a signed-in pro to the dashboard", async () => {
    auth.user = { id: "pro" };
    open("/?source=pwa");
    await waitFor(() => expect(screen.getByText("at /app")).toBeInTheDocument());
  });
  it("sends a signed-in customer account to Find a pro", async () => {
    auth.user = { id: "customer" };
    auth.roles = [{ role: "client" }];
    open("/?source=pwa");
    await waitFor(() => expect(screen.getByText("at /marketplace")).toBeInTheDocument());
  });
  it("leaves the homepage alone otherwise", () => {
    auth.user = { id: "pro" };
    open("/");
    expect(screen.getByText("homepage")).toBeInTheDocument();
  });
});

describe("the app details", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));

  it("has the name, colours, opening address and standalone display", () => {
    expect(manifest).toMatchObject({ name: "guzzl.pro", short_name: "guzzl", display: "standalone", scope: "/", start_url: "/?source=pwa" });
    // blue, never green
    expect(manifest.theme_color).toBe("#3B82F6");
    expect(read("index.html")).toContain('<link rel="manifest" href="/manifest.webmanifest">');
    expect(read("index.html")).toContain("viewport-fit=cover");
  });

  it("has 192, 512 and a maskable 512 icon, the iPhone icon and two phone screenshots, all present", () => {
    expect(manifest.icons.map((i: any) => `${i.sizes} ${i.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const item of [...manifest.icons, ...manifest.screenshots]) expect(existsSync(`public${item.src}`), item.src).toBe(true);
    expect(existsSync("public/apple-touch-icon.png")).toBe(true);
    expect(manifest.screenshots).toHaveLength(2);
  });

  it("has the four shortcuts, each to a page that exists", () => {
    expect(manifest.shortcuts.map((s: any) => [s.name, s.url])).toEqual([
      ["My card", "/app/card"], ["Job requests", "/app/job-requests"], ["Bookings", "/app/bookings"], ["Find a pro", "/marketplace"],
    ]);
    const app = read("src/App.tsx");
    for (const path of ['path="card"', 'path="job-requests"', 'path="bookings"', 'path="/marketplace"']) expect(app).toContain(path);
  });
});

describe("install prompts", () => {
  it("never show in the editor preview, on a preview address or once installed", () => {
    const ok = { inIframe: false, hostname: "guzzl.pro", standalone: false };
    expect(installPromptsAllowed(ok)).toBe(true);
    expect(installPromptsAllowed({ ...ok, inIframe: true })).toBe(false);
    expect(installPromptsAllowed({ ...ok, standalone: true })).toBe(false);
    expect(installPromptsAllowed({ ...ok, hostname: "id-preview--abc.lovable.app" })).toBe(false);
  });

  it("tells an iPhone from other phones", () => {
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe(false);
  });

  it("the Find a pro hint waits for a second visit or a search", () => {
    expect(hasUsedFindAPro(1, false)).toBe(false);
    expect(hasUsedFindAPro(2, false)).toBe(true);
    expect(hasUsedFindAPro(1, true)).toBe(true);
  });
});

describe("saving one card to the home screen", () => {
  it("points the browser at that card's own details", () => {
    expect(cardManifestUrl("https://x.supabase.co/", "Mike", null, "https://guzzl.pro"))
      .toBe("https://x.supabase.co/functions/v1/card-manifest?handle=mike&origin=https%3A%2F%2Fguzzl.pro");
    expect(cardManifestUrl("https://x.supabase.co", "mike", "roofing", "https://guzzl.pro")).toContain("&slug=roofing");
    expect(cardManifestUrl("https://x.supabase.co", "../etc", null, "https://guzzl.pro")).toBeNull();
  });

  it("uses the pro's name and their stored photo, cut square", () => {
    expect(cardIconLabel("Mike Reynolds", "Reynolds Contracting")).toBe("Mike Reynolds");
    expect(cardIconLabel("", "Reynolds Contracting")).toBe("Reynolds Contracting");
    expect(squareIconUrl("https://x.supabase.co/storage/v1/object/public/card-assets/u/a.png?t=5", 180))
      .toBe("https://x.supabase.co/storage/v1/render/image/public/card-assets/u/a.png?width=180&height=180&resize=cover&quality=80&t=5");
    expect(squareIconUrl("https://elsewhere.example/a.png", 180)).toBeNull();
  });

  it("the server answers only for a card the public can see and gives no contact details", () => {
    const fn = read("supabase/functions/card-manifest/index.ts");
    expect(fn).toContain('Deno.env.get("SUPABASE_ANON_KEY")');
    expect(fn).not.toContain("SERVICE_ROLE");
    expect(fn).toContain('.eq("status", "published")');
    expect(fn).not.toMatch(/profile\.(email|phone)/);
  });
});

describe("cards kept for offline viewing", () => {
  beforeEach(() => window.localStorage.clear());
  const card = (n: number) => ({ path: `/pro${n}`, name: `Pro ${n}`, detail: "Plumber", photo: null, data: { n } });

  it("keeps only the last few, newest first", () => {
    for (let n = 1; n <= RECENT_CARD_LIMIT + 2; n++) rememberCard(card(n), n);
    expect(recentCards().map((c) => c.path)).toEqual(["/pro7", "/pro6", "/pro5", "/pro4", "/pro3"]);
    expect(recalledCard("/pro1")).toBeNull();
    expect(recalledCard("/PRO7")?.data).toEqual({ n: 7 });
  });

  it("opening a card again moves it to the front without a second copy", () => {
    rememberCard(card(1), 1); rememberCard(card(2), 2); rememberCard(card(1), 3);
    expect(recentCards().map((c) => c.path)).toEqual(["/pro1", "/pro2"]);
    forgetCard("/pro1");
    expect(recentCards().map((c) => c.path)).toEqual(["/pro2"]);
  });

  it("only a lost connection brings out the saved copy, not a missing card", () => {
    expect(isOfflineFailure(new TypeError("Failed to fetch"))).toBe(true);
    expect(isOfflineFailure(new Error("Card not found"))).toBe(false);
    const hook = read("src/hooks/useCard.ts");
    expect(hook).toContain('if (data.card?.status === "published")');
    expect(hook).toContain("const kept = isOfflineFailure(error) ? recalledCard(path) : null;");
  });
});

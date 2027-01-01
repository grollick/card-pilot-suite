import type { VitePWAOptions } from "vite-plugin-pwa";

// The worker's own global; these functions are copied into the built worker as written.
declare const self: { location: { origin: string } };

const WEEK = 7 * 24 * 60 * 60;

/**
 * The offline worker (built as /sw.js). It is registered only from src/lib/registerServiceWorker.ts,
 * and only on guzzl.pro.
 * - Pages: always from the network first, so a new publish shows up straight away. With no
 *   connection, the page as last loaded, else the app shell kept at install.
 * - Built files with a hash in their name never change, so they are kept after first use.
 * - Fonts and public card photos: a short-lived, size-limited copy.
 * - Nothing else is touched: the database, sign-in, signed files and server functions always go to
 *   the network and are never stored.
 */
export const offlineWorker: Partial<VitePWAOptions> = {
  registerType: "autoUpdate",
  injectRegister: null,
  devOptions: { enabled: false },
  filename: "sw.js",
  manifest: false,
  workbox: {
    importScripts: ["/push-worker.js"],
    // Only the app shell is stored up front; it is used when a page cannot be reached at all.
    globPatterns: ["index.html"],
    navigateFallback: null,
    directoryIndex: null as unknown as string,
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: true,
    runtimeCaching: [
      {
        urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin && !url.pathname.startsWith("/~oauth"),
        handler: "NetworkFirst",
        options: {
          cacheName: "pages",
          networkTimeoutSeconds: 6,
          expiration: { maxEntries: 30, maxAgeSeconds: WEEK },
          cacheableResponse: { statuses: [200] },
          precacheFallback: { fallbackURL: "index.html" },
        },
      },
      {
        urlPattern: ({ url }) => url.origin === self.location.origin && /^\/assets\/.+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/.test(url.pathname),
        handler: "CacheFirst",
        options: { cacheName: "built-files", expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 }, cacheableResponse: { statuses: [200] } },
      },
      {
        urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com",
        handler: "StaleWhileRevalidate",
        options: { cacheName: "fonts", expiration: { maxEntries: 40, maxAgeSeconds: WEEK }, cacheableResponse: { statuses: [0, 200] } },
      },
      {
        // Public pictures only: signed files, the database, sign-in and functions never match.
        urlPattern: ({ url, request }) => request.method === "GET" && url.hostname.endsWith(".supabase.co")
          && (url.pathname.startsWith("/storage/v1/object/public/") || url.pathname.startsWith("/storage/v1/render/image/public/"))
          // Videos and other files are left to the browser: a stored copy cannot answer the part-by-part
          // requests a video player makes, and the whole file would be fetched again on every visit.
          && /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(url.pathname),
        handler: "StaleWhileRevalidate",
        options: { cacheName: "public-photos", expiration: { maxEntries: 60, maxAgeSeconds: WEEK, purgeOnQuotaError: true }, cacheableResponse: { statuses: [0, 200] } },
      },
    ],
  },
};

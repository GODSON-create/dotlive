/**
 * BUILD by DOT — Lightweight PWA Service Worker.
 *
 * Security & privacy design:
 * - Precaches ONLY public static shell files (`/offline.html`, `/manifest.webmanifest`, app icons).
 * - NEVER caches `/api/*`, `/_serverFn/*`, Supabase calls, or authenticated HTML responses.
 * - Provides branded `BUILD by DOT` offline recovery when a document navigation fails offline.
 */
const CACHE_NAME = "build-by-dot-shell-v1";
const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_serverFn")) return;

  // Serve precached PWA icons/manifest cache-first for fast installation & splash launch
  if (PRECACHE_URLS.includes(url.pathname) && url.pathname !== "/offline.html") {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request)),
    );
    return;
  }

  // Document navigations: network-first (never store private SSR HTML), fallback to /offline.html
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offline = await caches.match("/offline.html");
        return offline || Response.error();
      }),
    );
  }
});

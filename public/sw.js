// FitTrack service worker — network-first for pages, cache shell as fallback.
// Update detection: new SW installs but waits in "waiting" state until the
// page posts SKIP_WAITING, then activates and the page reloads.
const CACHE = "fittrack-v3";
const SHELL = [
  "/", "/nutrition", "/goals", "/lifting", "/sleep", "/profile", "/manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})
  );
  // Do NOT call skipWaiting() — stay in "waiting" so the app can show a banner.
});

// The app posts this message when the user taps "Refresh" on the update banner.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never cache API responses.
  if (url.pathname.startsWith("/api")) return;

  // Network-first; fall back to cache for offline.
  event.respondWith(
    fetch(request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(request).then((r) => r || caches.match("/")))
  );
});

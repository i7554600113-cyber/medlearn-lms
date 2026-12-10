// Study House service worker — caches app static assets only.
// Pages and API calls always go to the network, so logins, OTPs and
// fresh data are never served stale.
const CACHE = "study-house-v1";
const STATIC_PREFIXES = ["/_next/static/", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  const isStatic = STATIC_PREFIXES.some((p) => url.pathname.startsWith(p));
  if (!isStatic) return; // pages + API: network only
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(event.request).then(
        (hit) =>
          hit ||
          fetch(event.request).then((res) => {
            if (res.ok) cache.put(event.request, res.clone());
            return res;
          })
      )
    )
  );
});

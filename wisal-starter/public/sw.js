const CACHE_NAME = "wisal-public-home-v1";
const CACHE_PREFIX = "wisal-public-";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.add("/"))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Cache only immutable Next.js build assets and the public brand directory.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (!response.ok || response.type !== "basic") return response;
          return caches.open(CACHE_NAME)
            .then((cache) => cache.put(request, response.clone()))
            .catch(() => undefined)
            .then(() => response);
        });
      })
    );
    return;
  }

  // Only the public homepage gets an offline HTML fallback.
  if (request.mode !== "navigate" || url.pathname !== "/") return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (!response.ok || response.type !== "basic") return response;
        return caches.open(CACHE_NAME)
          .then((cache) => cache.put("/", response.clone()))
          .catch(() => undefined)
          .then(() => response);
      })
      .catch(async () => (await caches.match("/")) || Response.error())
  );
});

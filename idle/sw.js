/* Un Millón de Ninjas · service worker (M11)
   Cache-first para assets del juego; la API nunca se cachea.
   Sube la versión al cambiar assets para invalidar cachés viejas. */
const CACHE = "umn-m14-v1";
const ASSETS = [
  "/",
  "/index.html",
  "/css/style.css",
  "/js/config.js",
  "/js/economy.js",
  "/js/state.js",
  "/js/scene.js",
  "/js/world.js",
  "/js/audio.js",
  "/js/ui.js",
  "/js/main.js",
  "/js/cloud.js",
  "/assets/fonts/pixelify-sans-latin-400-normal.woff2",
  "/assets/fonts/pixelify-sans-latin-700-normal.woff2",
  "/assets/fonts/silkscreen-latin-400-normal.woff2",
  "/assets/fonts/silkscreen-latin-700-normal.woff2",
  "/manifest.webmanifest",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return res;
      });
    })
  );
});

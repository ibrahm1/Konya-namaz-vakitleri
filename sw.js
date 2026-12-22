// Önbellek sürümünü değiştirdiğinde eski önbellekler otomatik temizlenir.
const CACHE_NAME = "konya-vakitler-v3";
const CORE_ASSETS = ["./", "./index.html", "./manifest.json", "./sw.js"];

// Kurulum aşamasında temel dosyaları tek tek dene; biri takılırsa diğerlerini düşürme.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_ASSETS.map((asset) => cache.add(asset).catch(() => null))
        )
      )
      .then(() => self.skipWaiting())
  );
});

// Etkinleşme aşamasında güncel olmayan önbellekleri sil ve kontrolü al.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Ağ isteklerini yönet:
// - Aladhan API: ağ öncelikli, sadece ok yanıtları önbelleğe al
// - Sayfa geçişleri (navigate): ağ öncelikli, offline'da index.html / cache fallback
// - Diğer statik dosyalar: önbellek + arka planda güncelleme
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.hostname.includes("api.aladhan.com")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put("./index.html", copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || caches.match("./index.html") || caches.match("./");
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

// Sürümü artırınca bu uygulamanın eski önbelleği silinir.
const CACHE_NAME = "konya-vakitler-v19";
const CORE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./style.css",
  "./app.js",
  "./diyanet.js",
  "./takip.js",
  "./gorunum.js",
  "./hatim.js",
  "./takvim.js",
  "./ekstra.js",
  "./yay.js",
  "./yeni.js",
  "./ozel.js",
  "./semazen.js",
  "./menu.js",
  "./hadis.js",
  "./riyazussalihin_hadisler.json",
  "./duyurular.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
    .then((cache) => Promise.allSettled(CORE.map((a) => cache.add(new Request(a, { cache: "reload" })))))
    .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
    // Yalnızca bu uygulamanın eski önbellekleri silinir
    .then((keys) => Promise.all(keys
      .filter((k) => k.startsWith("konya-vakitler-") && k !== CACHE_NAME)
      .map((k) => caches.delete(k))))
    .then(() => self.clients.claim())
  );
});

function save(key, response) {
  if (!response.ok && response.type !== "opaque") return Promise.resolve();
  const copy = response.clone();
  return caches.open(CACHE_NAME).then((c) => c.put(key, copy)).catch(() => {});
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  // Vakitler: önce ağ, olmazsa önbellek
  if (url.hostname === "api.aladhan.com") {
    const network = fetch(request);
    event.waitUntil(network.then((r) => save(request, r)).catch(() => {}));
    event.respondWith(network.catch(() => caches.match(request)));
    return;
  }

  // Sayfa: önce ağ, 2,5 saniyede gelmezse önbellek
  if (request.mode === "navigate" && sameOrigin) {
    const network = fetch(request, { cache: "no-cache" });
    event.waitUntil(network.then((r) => r.ok && save("./index.html", r)).catch(() => {}));
    event.respondWith((async () => {
      const cached = await caches.match("./index.html");
      if (!cached) return network;
      const fresh = network.then((r) => (r.ok ? r : cached), () => cached);
      const slow = new Promise((resolve) => setTimeout(() => resolve(cached), 2500));
      return Promise.race([fresh, slow]);
    })());
    return;
  }

  // Kod ve hadis dosyaları: önce ağ, 2,5 saniyede gelmezse önbellek
  if (sameOrigin && /\.(js|css|json)$/.test(url.pathname)) {
    const network = fetch(request, { cache: "no-cache" });
    event.waitUntil(network.then((r) => save(request, r)).catch(() => {}));
    event.respondWith(caches.match(request).then((cached) => !cached ? network : Promise.race([
      network.then((r) => (r.ok ? r : cached), () => cached),
      new Promise((resolve) => setTimeout(() => resolve(cached), 2500))
    ])));
    return;
  }

  // İkonlar, yazı tipleri ve diğer dosyalar: önbellekten ver, arkada güncelle
  const isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!sameOrigin && !isFont) return;
  const network = fetch(request);
  event.waitUntil(network.then((r) => save(request, r)).catch(() => {}));
  event.respondWith(caches.match(request).then((cached) => cached || network));
});

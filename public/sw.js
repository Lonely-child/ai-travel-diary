// 旅记 Service Worker：预缓存离线页；静态资源 / 已看过的照片 / 地图瓦片可离线回放。
const CACHE_NAME = "travel-diary-v2";
const PRECACHE = ["/offline", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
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

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigate(request));
    return;
  }

  if (isCacheableAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
});

function isCacheableAsset(url) {
  if (url.origin === location.origin) {
    return (
      url.pathname.startsWith("/_next/static") ||
      url.pathname.startsWith("/icon") ||
      url.pathname.startsWith("/apple-icon") ||
      url.pathname === "/icon.svg" ||
      url.pathname === "/manifest.webmanifest"
    );
  }
  if (url.hostname.endsWith(".supabase.co") && url.pathname.includes("/storage/")) {
    return true;
  }
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    return true;
  }
  return false;
}

async function networkFirstNavigate(request) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, res.clone());
    }
    return res;
  } catch {
    const cached = await caches.match(request);
    return cached || (await caches.match("/offline")) || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) {
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, res.clone());
  }
  return res;
}

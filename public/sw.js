const CACHE_NAME = 'sky-dolphin-v2';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './assets/dolphin_cute.png',
  './assets/donut_pink.png',
  './assets/donut_gold.png',
  './assets/donut_pile.png',
  './assets/donut_rainbow.png',
  './assets/cloud_bouncy.png',
  './assets/thundercloud.png',
  './assets/tnt_hazard.png',
  './assets/octopus.png',
  './assets/crow.png',
  './assets/boost_trampoline.png',
  './assets/boost_balloon.png',
  './assets/boost_toilet.png',
  './assets/boost_rocket.png',
  './assets/boost_moto.png',
  './assets/bg_city_sky.jpg',
  './assets/bg_space.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request)),
  );
});

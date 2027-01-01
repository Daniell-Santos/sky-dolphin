const CACHE_NAME = 'sky-dolphin-v8.1';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './assets/logo_title.png',
  './assets/skin_classic.png',
  './assets/skin_halloween.png',
  './assets/skin_natal.png',
  './assets/skin_astronaut.png',
  './assets/skin_pirate.png',
  './assets/skin_narwhal.png',
  './assets/cloud_1.png',
  './assets/cloud_2.png',
  './assets/cloud_3.png',
  './assets/cloud_fragile.png',
  './assets/hz_seagull.png',
  './assets/hz_mine.png',
  './assets/hz_thunder.png',
  './assets/hz_tnt.png',
  './assets/hz_drone.png',
  './assets/hz_plasma.png',
  './assets/hz_ufo.png',
  './assets/hz_asteroid.png',
  './assets/hz_jellyfish.png',
  './assets/hz_plant.png',
  './assets/donut_pink.png',
  './assets/donut_gold.png',
  './assets/donut_pile.png',
  './assets/donut_rainbow.png',
  './assets/boost_trampoline.png',
  './assets/boost_balloon.png',
  './assets/boost_toilet.png',
  './assets/boost_rocket.png',
  './assets/boost_moto.png',
  './assets/boost_pizza.png',
  './assets/boost_monkey.png',
  './assets/boost_money.png',
  './assets/boost_lips.png',
  './assets/skin_classic_sheet.png',
  './assets/skin_halloween_sheet.png',
  './assets/skin_natal_sheet.png',
  './assets/skin_astronaut_sheet.png',
  './assets/skin_pirate_sheet.png',
  './assets/skin_narwhal_sheet.png',
  './assets/hz_plant_sheet.png',
  './assets/hz_seagull_sheet.png',
  './assets/hz_jellyfish_sheet.png',
  './assets/hz_thunder_sheet.png',
  './assets/boost_monkey_sheet.png',
  './assets/boost_lips_sheet.png',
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

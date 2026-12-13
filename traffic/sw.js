const name = 'bibika-traffic-roads-8';
const assets = [
  './',
  './index.html',
  './icon.svg',
  './style.css?v=roads8',
  './game.mjs?v=roads8',
  './scene.mjs?v=roads8',
  './scenery.mjs?v=roads8',
  './puzzle.mjs?v=roads8',
  './vendor/three/three.module.min.js',
  './vendor/three/three.core.min.js',
  './vendor/three/RoundedBoxGeometry.js',
];

self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(name)
      .then((cache) => cache.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
);

self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('bibika-traffic-') && key !== name).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(event.request, {
        ignoreSearch: event.request.mode === 'navigate',
      }),
    ),
  );
});

// Service worker: cache app shell + aset lokal, stale-while-revalidate untuk CDN.
// Naikkan VERSION setiap kali ada perubahan file supaya cache lama diganti.
const VERSION = 'lunara-v1';
const SHELL = [
  './', './index.html', './peta-awan.html', './manifest.json',
  './css/style.css', './css/peta-awan.css', './css/lumina.css',
  './js/boot.js', './js/peta-boot.js', './js/dodge-3d.js',
  './js/main.js', './js/peta-main.js', './js/lumina.js',
  './js/assets/textures.js', './js/assets/grass.js',
  './js/assets/peta-textures.js', './js/assets/peta-grass.js',
  './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (cached) { e.waitUntil(network); return cached; }
      const res = await network;
      return res || new Response('Offline', { status: 503, statusText: 'Offline' });
    })
  );
});

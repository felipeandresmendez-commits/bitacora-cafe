/* Service worker: guarda la app para que funcione sin internet. Sube VERSION al publicar cambios. */
const VERSION = 'bitacora-cafe-v3';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/data.js', 'js/engine.js', 'js/schema.js', 'js/store.js', 'js/ui.js', 'js/view-recetas.js', 'js/view-preparar.js',
  'js/view-bitacora.js', 'js/view-equipo.js', 'js/cronometro.js', 'js/app.js',
  'assets/icon.svg', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/cafes/cheraka.jpg', 'assets/cafes/limu.jpg', 'assets/cafes/tarrazu.jpg',
  'assets/cafes/qawale.jpg', 'assets/cafes/huila.jpg', 'assets/cafes/wineyeast.jpg'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;
  /* Archivos propios: primero la red (para ver cambios), si falla el caché. Fuentes: caché primero. */
  if (isFont) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const cp = res.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); return res; }).catch(() => hit)));
  } else {
    e.respondWith(fetch(req).then((res) => { const cp = res.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); return res; }).catch(() => caches.match(req).then((hit) => hit || caches.match('index.html'))));
  }
});

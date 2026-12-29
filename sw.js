// Offline-Betrieb wie bei SATZ und PFAD: zuerst Netzwerk (immer die neueste Version), nach 3 s Zwischenspeicher.
// Bei jeder Veröffentlichung CACHE erhöhen, damit installierte Apps die alten Dateien verwerfen.
const CACHE = 'begleiter-v2.1.0';
const FILES = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/research.js', 'js/core.js', 'js/planner.js', 'js/demo.js', 'js/extract.js', 'js/worker.js', 'js/parser.js', 'js/data.json', 'manifest.webmanifest',
  'fonts/roboto-latin-400-normal.woff2', 'fonts/roboto-latin-500-normal.woff2', 'fonts/roboto-latin-700-normal.woff2', 'fonts/roboto-latin-900-normal.woff2',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => { // nur eigene alte Stände löschen: SATZ und PFAD teilen sich dieselbe Adresse
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('begleiter-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    const cached = () => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? c.match('index.html') : null));
    const timeout = new Promise(res => setTimeout(res, 3000, 'timeout'));
    try {
      const first = await Promise.race([net, timeout]);
      if (first !== 'timeout') return first;
      e.waitUntil(net.catch(() => {}));
      return (await cached()) || await net;
    } catch { return (await cached()) || Response.error(); }
  })());
});

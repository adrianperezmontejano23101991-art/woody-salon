// Woody Salón · guarda la app en el móvil para que abra sin conexión (las portadas se guardan según las ves)
const CACHE = 'woody-salon-4ee9fe0a98', PORTADAS = 'woody-salon-portadas';
const ARCHIVOS = ["./", "index.html", "app.js", "style.css", "fisico.css", "movil.css", "salon.css", "datos.json", "manifest.webmanifest", "icono-192.png", "icono-512.png", "icono-apple.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  const viejas = (await caches.keys()).filter(k => k !== CACHE && k !== PORTADAS);
  await Promise.all(viejas.map(k => caches.delete(k)));
  await self.clients.claim();
  if (viejas.length) for (const c of await self.clients.matchAll({type: 'window'})) c.navigate(c.url).catch(() => {});
})()); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/portadas/')) {
    e.respondWith(caches.open(PORTADAS).then(async c => (await c.match(u.pathname)) || fetch(e.request).then(r => { if (r.ok) c.put(u.pathname, r.clone()); return r; })));
    return;
  }
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request)));
});

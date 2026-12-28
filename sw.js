// Prima la rete, poi la copia salvata: sempre aggiornata online, giocabile offline.
const CACHE = 'sottobanco';
const FILE = ['./', 'stile.css', 'app.js', 'regole.js', 'dati.js', 'ui.js', 'icona.svg', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const risposta = await fetch(e.request);
      if (risposta.ok) await cache.put(e.request, risposta.clone());
      return risposta;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) ?? Response.error();
    }
  })());
});

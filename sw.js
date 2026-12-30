// Keeps the app working without a signal, and holds an update back until the person says yes.
importScripts('version.js');
const PREFIX = APP.id + '-', CACHE = PREFIX + APP.version, READER = PREFIX + 'reader-7.0.0';
const FILES = ['./', 'index.html', 'style.css', 'kit.css', 'version.js', 'checks.js', 'beta.js', 'working.js', 'working.css', 'back.js', 'config.js', 'kit.js', 'reader.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
// Clears this app's old copies only: other apps at the same address keep theirs.
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE && k !== READER).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('message', e => {
  if (e.data === 'about') e.ports[0].postMessage(APP);
  if (e.data === 'update') self.skipWaiting();
});
self.addEventListener('fetch', e => {
  const r = e.request, home = self.registration.scope;
  if (r.method !== 'GET' || !r.url.startsWith(home)) return; // Google sign-in and the records go straight to the internet, and are never kept here
  // The photo reader is large, so it's kept the first time a photo is read, not before.
  if (r.url.startsWith(home + 'reader/')) {
    e.respondWith(caches.open(READER).then(async c => { const hit = await c.match(r.url); if (hit) return hit; const res = await fetch(r.url); if (res.ok) await c.put(r.url, res.clone()); return res; }));
    return;
  }
  if (r.url.startsWith(home + 'version.json')) return;
  // config.js holds the addresses, so the newest one wins.
  if (r.url.startsWith(home + 'config.js')) { e.respondWith(fetch(r, { cache: 'no-cache' }).catch(() => caches.open(CACHE).then(c => c.match('config.js')))); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true })).then(hit => hit || fetch(r)));
});

// MiGymApp - Service Worker (v5.22)
// Estrategia: red primero (siempre la versión más nueva) y caché como respaldo sin conexión.
// Solo borra cachés antiguas de esta app (migymapp-v…), nunca las de la Beta (migymapp-beta-…).
const CACHE = 'migymapp-v5.22';
const POSE_CACHE = 'migym-pose-v1';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(ASSETS.map(url => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('migymapp-beta') !== 0 && k !== CACHE && k !== POSE_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Detector de pose (carpeta mediapipe/, ~43 MB): primero la caché propia, así no se vuelve a descargar y funciona sin conexión.
  // Se guarda en una caché aparte (migym-pose-v1) que no se borra al subir de versión.
  if (new URL(req.url).pathname.indexOf('/mediapipe/') >= 0) {
    event.respondWith(caches.open(POSE_CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  // La página principal se pide siempre con una marca de tiempo para saltarse la caché de GitHub Pages
  const net = req.mode === 'navigate'
    ? fetch(req.url + (req.url.indexOf('?') < 0 ? '?' : '&') + '_v=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
    : fetch(req, { cache: 'no-cache' });
  event.respondWith(
    net
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});

// Avisos push (recordatorio para beber agua). Los manda la función "waterpush" de Supabase.
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Hora de beber agua', {
    body: d.body || '', tag: d.tag || 'agua', renotify: true,
    icon: './icon-192.png', badge: './icon-192.png', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) { c.postMessage({ type: 'open-agua' }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});

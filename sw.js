const CACHE_NAME = 'aydinci-pwa-v9.13.2-canli';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './css/style.css',
  './js/config.js',
  './js/utils.js',
  './js/themes.js',
  './js/api.js',
  './js/ui-public.js',
  './js/ui-resident.js',
  './js/ui-admin.js',
  './js/qr.js',
  './js/send.js',
  './js/bugun.js',
  './js/bildir.js',
  './js/bildirim.js',
  './js/deneme.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML & config.js so live updates appear immediately
  const isFreshPriority = url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('config.js');
  // Sayfalar adresteki ?t=, ?sekme= gibi ekler olmadan saklanır: giriş anahtarı önbelleğe yazılmaz, bildirimden açılış da hızlı olur.
  const sayfa = url.origin + url.pathname;
  // Hız: internet yavaşsa 2 saniye sonra eldeki kopya açılır, yenisi arkada önbelleğe yazılır.
  if (isFreshPriority) {
    const ag = fetch(event.request).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(sayfa, copy));
      }
      return res;
    });
    const bekle = new Promise((resolve) => setTimeout(() => resolve(caches.match(sayfa)), 2000));
    event.respondWith(
      Promise.race([ag, bekle])
        .then((res) => res || ag)
        .catch(() => caches.match(sayfa).then((c) => c || ag))
    );
    event.waitUntil(ag.catch(() => {}));
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

// ---------------- TELEFON BİLDİRİMLERİ ----------------
// Firebase'den gelen mesaj { data: { title, body, url } } biçimindedir.
// iPhone, gelen her mesajda bildirim gösterilmesini şart koşar; bu yüzden her zaman gösterilir.
self.addEventListener('push', (event) => {
  let j = {};
  try { j = event.data ? event.data.json() : {}; } catch (e) {
    j = { data: { body: event.data ? event.data.text() : '' } };
  }
  const d = j.data || {};
  const n = j.notification || {};
  const title = d.title || n.title || 'Aydıncı Sitesi';
  const options = {
    body: d.body || n.body || '',
    icon: './icon-192.png',
    data: { url: d.url || './' },
    lang: 'tr',
    vibrate: [120, 60, 120]
  };
  // Etiket kullanılmaz: her bildirim ayrı durur, yenisi eskisinin yerine geçmez.
  event.waitUntil(Promise.all([
    self.registration.showNotification(title, options),
    (self.navigator && self.navigator.setAppBadge) ? self.navigator.setAppBadge().catch(() => {}) : Promise.resolve()
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          c.postMessage({ tip: 'git', url: target });
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

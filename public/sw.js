// Card Check service worker: site bir kez açıldıktan sonra internetsiz de çalışır.
// Sayfalar: önce ağ, olmazsa önbellek. Dosyalar (adları içerikle değişir): önbellek, arkada güncelle.
// Ses kayıtları: çalındıkça önbelleğe girer.
const CACHE = 'cardcheck-v1';
const PAGES = ['./', './index.html', './blackjack.html', './poker.html', './antrenman.html', './hi-lo.html', './istatistik.html', './ayarlar.html'];
const STATIC = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './voice/manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...PAGES, ...STATIC]).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req));
    return;
  }
  const sameOrigin = url.origin === self.location.origin;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (sameOrigin && url.pathname.endsWith('/voice/manifest.json')) {
    e.respondWith(networkFirst(req));
    return;
  }
  if (sameOrigin || fonts) e.respondWith(staleWhileRevalidate(req));
});

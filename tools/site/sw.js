/* 離線快取：程式檔先抓網路（更新立即生效），地形與貼圖先用快取 */
const V = '__VER__', APP = 'app-' + V, DATA = 'data-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(__APP__.map(u => new Request(u, { cache: 'no-cache' }))) /* 跟伺服器核對過再存，剛上線那十分鐘才不會存到舊的 */)); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== APP && n !== DATA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (u.origin !== location.origin && !font) return;
  const keep = (n, a) => { if (a.ok && a.status === 200) { const b = a.clone(); e.waitUntil(caches.open(n).then(c => c.put(r, b)).catch(() => {})); } return a; };
  if (font || u.pathname.includes('/data/')) e.respondWith(caches.match(r).then(m => m || fetch(r).then(a => keep(DATA, a))));
  else e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(a => keep(APP, a)).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

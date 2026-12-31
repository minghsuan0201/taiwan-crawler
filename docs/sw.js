/* 離線快取：程式檔先抓網路（更新立即生效），地形與貼圖先用快取 */
const V = '4aedc2ca3c', APP = 'app-' + V, DATA = 'data-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(["./","./index.html","./js/audio.js","./js/cabin.js","./js/cabkit.js","./js/cardress.js","./js/carkit.js","./js/carmodel.js","./js/charm.js","./js/core.js","./js/course.js","./js/damage.js","./js/engine.js","./js/fx.js","./js/game.js","./js/gen.js","./js/ground.js","./js/hud.js","./js/input.js","./js/lib/SunLight.js","./js/lib/SunLightShadow.js","./js/lib/peerjs.LICENSE","./js/lib/peerjs.min.js","./js/lib/three.core.js","./js/lib/three.module.js","./js/litter.js","./js/main.js","./js/materials.js","./js/mesh.js","./js/mods.js","./js/music.js","./js/net.js","./js/order.js","./js/pad.js","./js/parts.js","./js/perf.js","./js/physics.js","./js/post.js","./js/quality.js","./js/rig.js","./js/route.js","./js/shadow.js","./js/shell.js","./js/sight.js","./js/sky.js","./js/topo.js","./js/trailer.js","./js/veg.js","./js/vehicles.js","./js/wheels.js","./js/winch.js","./js/worker.js","./js/world.js","./css/game.css"]))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== APP && n !== DATA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (u.origin !== location.origin && !font) return;
  const keep = (n, a) => { if (a.ok && a.status === 200) { const b = a.clone(); e.waitUntil(caches.open(n).then(c => c.put(r, b)).catch(() => {})); } return a; };
  if (font || u.pathname.includes('/data/')) e.respondWith(caches.match(r).then(m => m || fetch(r).then(a => keep(DATA, a))));
  else e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(a => keep(APP, a)).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

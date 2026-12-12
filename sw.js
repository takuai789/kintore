// つみあげ Service Worker（自動アップデート対応）
// HTML本体はネットワーク優先、静的アセットはキャッシュ優先。
// リリース時は index.html の APP_VERSION と CACHE をセットで上げる。
const CACHE = 'tsumiage-v3-49-1';
const ASSETS = ['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k)=>k!==CACHE).map((k)=>caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

// 通知をタップしたらアプリを前面に（開いていなければ開く）
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    // 同じドメインの別アプリの画面に飛ばないよう、マッスル自身の画面だけを探す
    const scope = self.registration.scope;
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if (c.url.startsWith(scope) && 'focus' in c) { await c.focus(); return; } }
    if (self.clients.openWindow) await self.clients.openWindow(scope);
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) {
    e.respondWith(fetch(req).then((res)=>{ const c=res.clone(); caches.open(CACHE).then(x=>x.put(req,c)); return res; }).catch(()=>caches.match(req)));
    return;
  }
  const isHTML = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (isHTML) {
    e.respondWith(fetch(req).then((res)=>{ const c=res.clone(); caches.open(CACHE).then(x=>x.put(req,c)); return res; }).catch(()=>caches.match(req).then((c)=>c||caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(req).then((cached)=> cached || fetch(req).then((res)=>{ const c=res.clone(); caches.open(CACHE).then(x=>x.put(req,c)); return res; })));
});

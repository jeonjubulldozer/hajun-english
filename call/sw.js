// 하준이 전화영어: 화면을 빨리 열어 주는 도우미 (통화는 항상 인터넷으로)
const CACHE = 'hajun-call-v1';
const CORE = ['./', './index.html', './vad.js', './vad.bin', './flash.png', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hajun-call') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return; const url = new URL(req.url);
  if (url.origin !== location.origin || !/\/call\//.test(url.pathname)) return;
  if (/\/call\/(index\.html|vad\.js)?$/.test(url.pathname)) {   // 화면은 새 버전 먼저, 인터넷이 없으면 저장본
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => caches.match(req).then(h => h || caches.match('./index.html')))); return;
  }
  e.respondWith(caches.match(req).then(h => h || fetch(req)));
});

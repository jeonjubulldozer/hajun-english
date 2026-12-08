// Daily Step: 앱으로 설치했을 때 빨리 열리고, 한 번 들은 녹음은 인터넷이 없어도 나오게 해 주는 도우미
const CACHE = 'daily-step-v2';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('daily-step') && k !== CACHE && k !== 'daily-step-audio-2').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                        // 성우 목소리 새로 받기(일레븐랩스)는 그대로 인터넷으로
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.includes('/daily/')) return;
  if (/\/audio\/[0-9a-f]{8}\.mp3$/.test(url.pathname)) {   // 녹음 파일은 한 번 받으면 저장해 두고 계속 씀
    e.respondWith(caches.open('daily-step-audio-2').then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  // 화면과 녹음 목록은 새 내용이 바로 보이게 인터넷 먼저, 안 되면 저장본
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })
    .catch(() => caches.match(req).then(m => m || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});

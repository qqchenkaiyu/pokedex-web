/* 宝可梦图鉴 · Service Worker
   策略：应用外壳（HTML/CSS/JS/meta/列表）预缓存；详情与远程媒体运行时缓存，
   实现「看过的内容离线可复用」。改版本号为每次发布强制刷新缓存。 */
const VERSION = 'v2';
const SHELL = `pk-web-shell-${VERSION}`;
const DATA = `pk-web-data-${VERSION}`;
const MEDIA = `pk-web-media-${VERSION}`;

const SHELL_ASSETS = [
  './',
  'index.html',
  'app.js',
  'style.css',
  'manifest.webmanifest',
  'favicon.svg',
  'data/meta.json',
  'data/pokemon.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL)
      .then((c) => Promise.allSettled(SHELL_ASSETS.map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, DATA, MEDIA].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreSearch: false });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 导航请求：优先网络，失败回退到缓存的 index.html（离线打开）
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(async () => {
        const c = await caches.open(SHELL);
        return (await c.match(req)) || (await c.match('index.html')) || (await c.match('./'));
      })
    );
    return;
  }

  // 详情 JSON / 本地数据：运行时缓存优先
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('/api/health')) return; // 静态版无后端
    e.respondWith(cacheFirst(req, DATA).catch(() => caches.match(req)));
    return;
  }

  // 远程媒体（立绘 / 叫声 CDN）：缓存优先，供离线复用
  e.respondWith(cacheFirst(req, MEDIA).catch(() => Response.error()));
});

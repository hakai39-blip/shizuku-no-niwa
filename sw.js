// オフラインでも遊べるように全ファイルを保存。更新時は V を上げる。
const V = 'shizuku-9';
const F = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/three.module.min.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['main', 'rng', 'catalog', 'economy', 'garden', 'items3d', 'make', 'worker', 'audio', 'gen/pipes', 'gen/queens', 'gen/nonogram', 'gen/sort', 'gen/mines', 'gen/net', 'gen/moons', 'gen/tsuki', 'gen/hbed', 'gen/secret', 'gen/index', 'worldmap', 'gen/koto', 'gen/koto-levels', 'rules', 'trail', 'guide', 'tutorial', 'ui/mines', 'ui/koto', 'ui/net', 'ui/moons', 'ui/tsuki', 'ui/secret', 'ui/index', 'ui/dom', 'ui/pipes', 'ui/queens', 'ui/nonogram', 'ui/sort'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('shizuku-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });

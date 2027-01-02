// 圏外でも起動できるように、ツール一式を端末に保存する。入力データは扱わない。
const CACHE = 'jdat-toyama-plus-v91';
const FILES = ['./', 'manifest.webmanifest', 'home.css', 'cloud.js', 'voice.js', 'renshu.js', 'nyuryoku/', 'nyuryoku/home.js', 'nyuryoku/kantan.js', 'nyuryoku/gaikoku.js', 'nyuryoku/hinanjo.js', 'nyuryoku/hinanjo-okayama.js', 'shika/', 'shika/mihon.js', 'shika/shika.js', 'iin/', 'iin/iin.js', 'kensa.js', 'area.js', 'settei/', 'settei/settei.js', 'settei/hyou.txt', 'settei/qr.js', 'shozoku.js', 'jibun.js', 'handover.js', 'd24h.js', 'soukatsu/', 'soukatsu/home.js', 'soukatsu/kantan.js', 'soukatsu/chiiki.js', 'hayami/', 'tsukaikata/', 'kenshu/', 'hozon/', 'ugoki/', 'shiryo/', 'shiryo/ugoki.js', 'henko/', 'nyuryoku/manifest.webmanifest', 'soukatsu/manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jdat-toyama-plus-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 通信できれば最新版、4秒以内に届かなければ保存済みのものを使う
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname.replace(/index\.html$/, '');
  const network = fetch(e.request).then(async r => {
    if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(key);
    if (!cached) return network;
    const late = new Promise(res => setTimeout(() => res(null), 4000));
    const r = await Promise.race([network.catch(() => null), late]);
    return r && r.ok ? r : cached;
  })());
});

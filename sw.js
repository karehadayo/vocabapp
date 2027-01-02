// 単語アプリ Service Worker: オフライン対応。ネットワーク優先(短いタイムアウト) + キャッシュ代替。
const VERSION = '2027.01.03-3';
const CACHE = 'vh-' + VERSION;
const SHELL = [
  './', 'index.html', 'manifest.json', 'css/app.css',
  'js/main.js', 'js/util.js', 'js/store.js', 'js/srs.js', 'js/stats.js', 'js/audio.js', 'js/ui.js', 'js/lib.js', 'js/session.js', 'js/cloud.js', 'js/cloud-config.js',
  'js/decks/eng.js', 'js/decks/kobun.js',
  'js/screens/home.js', 'js/screens/study.js', 'js/screens/words.js', 'js/screens/detail.js', 'js/screens/stats.js', 'js/screens/settings.js', 'js/screens/scope.js', 'js/screens/notebook.js', 'js/screens/grammar.js', 'js/patchnotes.js', 'js/grade.js', 'js/check.js', 'js/screens/check.js',
  'eng/data/meta.json', 'eng/data/core.json', 'eng/data/words.json', 'eng/data/sentences.json', 'eng/data/etymology.json', 'eng/data/grammar.json',
  'kobun/data/words.json', 'kobun/data/grammar.json',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', e => {
  self.skipWaiting();   // 新しいバージョンをすぐ有効にする
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^(vh|vocab|kobun|hub)-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
function networkFirst(req, ms) {
  return new Promise(resolve => {
    let done = false;
    const fromCache = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
    const timer = setTimeout(() => { if (!done) fromCache().then(r => { if (r && !done) { done = true; resolve(r); } }); }, ms);
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      clearTimeout(timer);
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      if (!done) { done = true; resolve(res); }
    }).catch(() => { clearTimeout(timer); if (!done) fromCache().then(r => { done = true; resolve(r || Response.error()); }); });
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(networkFirst(req, req.mode === 'navigate' ? 2500 : 4000));
});

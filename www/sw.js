const CACHE_PREFIX = 'bossxor-wiz-holdem-';
const C = CACHE_PREFIX + 'v4';
const FILES = ['./', 'index.html', 'manifest.json', 'icon.png','fonts/jua-korean-400-normal.woff2','fonts/jua-latin-400-normal.woff2', 'vendor/react.min.js', 'vendor/react-dom.min.js', 'vendor/babel.min.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k === 'wiz-v3' || (k.startsWith(CACHE_PREFIX) && k !== C)).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => e.respondWith(caches.open(C).then(c => c.match(e.request)).then(r => r || fetch(e.request))));

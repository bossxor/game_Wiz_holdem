const CACHE_PREFIX = 'bossxor-wiz-holdem-';
const C = CACHE_PREFIX + 'v9';
const FILES = ['./', 'index.html', 'manifest.json', 'icon.png','fonts/jua-korean-400-normal.woff2','fonts/jua-latin-400-normal.woff2', 'vendor/react.min.js', 'vendor/react-dom.min.js', 'vendor/babel.min.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k === 'wiz-v3' || (k.startsWith(CACHE_PREFIX) && k !== C)).map(k => caches.delete(k))))));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  event.respondWith(caches.open(C).then(async cache => {
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      // Shared/bookmarked app links may have query parameters; do not serve
      // the shell for unrelated navigations or assets.
      const scope = new URL(self.registration.scope);
      const url = new URL(request.url);
      if (request.mode === 'navigate' && url.origin === scope.origin &&
          (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html')) {
        const shell = await cache.match(new URL('index.html', scope).href);
        if (shell) return shell;
      }
      throw error;
    }
  }));
});

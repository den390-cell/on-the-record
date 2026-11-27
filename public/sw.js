const CACHE_NAME = 'otr-app-shell-v2';
const APP_SHELL = ['/', '/app.css?v=0.48.0', '/app.js?v=0.48.0'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => (key.startsWith('note-app-shell-') || key.startsWith('otr-app-shell-')) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Keep Notion and Supabase-backed API/auth data fresh and out of the offline cache.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(url.pathname === '/legacy.html' ? '/legacy.html' : '/', response.clone()).catch(() => {});
        }
        return response;
      } catch (_) {
        const cached = await caches.match(url.pathname === '/legacy.html' ? '/legacy.html' : '/');
        if (cached) return cached;
        return new Response('On The Record에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
  }
});

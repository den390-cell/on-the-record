const CACHE_NAME = 'otr-app-shell-v18';
const APP_SHELL = ['/', '/book.css?v=0.63.0', '/app.js?v=0.63.0'];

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
  // 곡 목록은 늘 새로 받되, 인터넷이 끊기면 마지막으로 받은 목록을 보여 줘요
  if (url.pathname === '/api/songs') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) { const cache = await caches.open(CACHE_NAME); cache.put('/api/songs', response.clone()).catch(() => {}); }
        return response;
      } catch (_) {
        return (await caches.match('/api/songs')) || Response.error();
      }
    })());
    return;
  }
  // Keep Notion and Supabase-backed API/auth data fresh and out of the offline cache.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;
  if (request.mode === 'navigate' && url.pathname !== '/admin.html') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok && url.pathname === '/') {
          const cache = await caches.open(CACHE_NAME);
          cache.put('/', response.clone()).catch(() => {});
        }
        return response;
      } catch (_) {
        const cached = await caches.match('/');
        if (cached) return cached;
        return new Response('On The Record에 연결할 수 없어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }
  // 앱 화면 파일(app.js, book.css)은 인터넷이 끊겼을 때 저장해 둔 걸로 열어요
  if (APP_SHELL.includes(url.pathname + url.search)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(url.pathname + url.search)) || Response.error()));
  }
});

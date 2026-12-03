const CACHE = 'globetunity-shell-v1'
const SHELL = ['/', '/opportunities', '/icon.svg']
self.addEventListener('install', (event) => { event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())) })
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()) })
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/dashboard') || url.pathname.startsWith('/applications') || url.pathname.startsWith('/profile') || url.pathname.startsWith('/account')) return
  event.respondWith(fetch(request).catch(() => caches.match(request).then((cached) => cached ?? caches.match('/'))))
})

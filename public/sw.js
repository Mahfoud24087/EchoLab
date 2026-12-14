const CACHE_NAME = 'echolab-offline-v2'
const APP_SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-dark-32x32.png', '/apple-icon.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  const isLocalDev = url.hostname === 'localhost' || url.hostname === '127.0.0.1'

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && !isLocalDev) {
          const clone = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone))
        }
        return res
      })
      .catch(() => caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('/') : undefined))),
  )
})

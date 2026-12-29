// ASSETS and REVISION are added by the build, after hashing the complete app.
const prefix = 'chess-ninja:' + self.registration.scope + ':'
const current = prefix + REVISION
const index = new URL('./index.html', self.registration.scope).href
const urls = new Set(ASSETS.map(path => new URL(path, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== current).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'apply-update') event.waitUntil(self.skipWaiting())
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return
  const url = new URL(req.url)
  url.search = ''
  url.hash = ''
  const key = url.href === self.registration.scope ? index : url.href
  if (!urls.has(key)) return
  event.respondWith(caches.open(current).then(async cache => (await cache.match(key)) || fetch(req)))
})

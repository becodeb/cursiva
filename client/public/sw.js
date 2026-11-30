// Cursiva service worker (hand written, no dependencies).
//
// - Navigations: network first (a deploy is seen on the next open), cached
//   index.html when offline or when the network is too slow.
// - Everything else on this origin: cache first, filled by the precache below
//   and, for anything missed, on first use.
// - Precache: the build writes /precache-manifest.json (see vite.config.ts); the
//   cache is named after its version, so activate drops every older cache.
// - /api/* is never touched (sync API).
// - It never reloads an open page: skipWaiting + clients.claim only change who
//   answers the next fetch; the page in use keeps running its loaded code.

const PREFIX = 'cursiva-'
const SLOW_NAVIGATION_MS = 4000
const PRECACHE_PARALLEL = 4

let cacheNamePromise = null

async function loadManifest() {
  const res = await fetch('/precache-manifest.json', { cache: 'no-store' })
  if (!res.ok) throw new Error('precache manifest unavailable')
  return res.json()
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const manifest = await loadManifest()
      const cache = await caches.open(PREFIX + manifest.version)
      const required = new Set(['/', ...manifest.required])
      const urls = ['/', ...manifest.files]
      let next = 0
      const worker = async () => {
        while (next < urls.length) {
          const url = urls[next++]
          try {
            if (await cache.match(url)) continue
            const res = await fetch(url, { cache: 'reload' })
            if (res.ok) await cache.put(url, res)
            else if (required.has(url)) throw new Error('required file failed: ' + url)
          } catch (err) {
            // A failed optional file is fetched on first use; a failed required
            // one aborts the install so a half-cached build never goes live.
            if (required.has(url)) throw err
          }
        }
      }
      await Promise.all(Array.from({ length: PRECACHE_PARALLEL }, worker))
      self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const manifest = await loadManifest()
        const keep = PREFIX + manifest.version
        const names = await caches.keys()
        await Promise.all(
          names.filter((n) => n.startsWith(PREFIX) && n !== keep).map((n) => caches.delete(n)),
        )
        cacheNamePromise = Promise.resolve(keep)
      } catch {
        // offline at activation: keep whatever exists, clean up next time
      }
      await self.clients.claim()
    })(),
  )
})

async function currentCache() {
  if (!cacheNamePromise) {
    cacheNamePromise = caches
      .keys()
      .then((names) => names.filter((n) => n.startsWith(PREFIX)).sort().pop() || PREFIX + 'runtime')
  }
  return caches.open(await cacheNamePromise)
}

async function navigate(request) {
  const cache = await currentCache()
  const network = fetch(request).then((res) => {
    if (res.ok) cache.put('/', res.clone())
    return res
  })
  const cached = await cache.match('/')
  if (!cached) return network
  const slow = new Promise((resolve) => setTimeout(() => resolve(cached), SLOW_NAVIGATION_MS))
  // The network answer wins when it comes in time; offline it rejects at once.
  return Promise.race([network.catch(() => cached), slow])
}

async function cacheFirst(request) {
  const hit = await caches.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok && res.type === 'basic') {
    const cache = await currentCache()
    cache.put(request, res.clone())
  }
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (request.headers.has('range')) return
  if (
    url.pathname === '/sw.js' ||
    url.pathname === '/precache-manifest.json' ||
    url.pathname === '/manifest.webmanifest'
  ) {
    return
  }
  if (request.mode === 'navigate') {
    event.respondWith(navigate(request))
    return
  }
  event.respondWith(cacheFirst(request))
})

// Cursiva service worker (hand written, no dependencies).
//
// - Navigations: network first (a deploy is seen on the next open), cached
//   index.html when offline or when the network is too slow.
// - Everything else on this origin: cache first, filled by the precache below
//   and, for anything missed, on first use.
// - Precache: the build writes /precache-manifest.json (scripts/precacheManifest.mjs) and
//   its version into this file, so every deploy is a new worker with a cache of its own.
//   Files that did not change are copied from the cache before it, not downloaded again;
//   activate then drops every older cache.
// - /api/* is never touched (sync API).
// - It never reloads an open page: skipWaiting + clients.claim only change who
//   answers the next fetch; the page in use keeps running its loaded code.

const PREFIX = 'cursiva-'
const VERSION = '__BUILD_VERSION__'
const CACHE = PREFIX + VERSION
const MANIFEST = '/precache-manifest.json'
const SLOW_NAVIGATION_MS = 4000
const PRECACHE_PARALLEL = 4

async function loadManifest() {
  const res = await fetch(MANIFEST, { cache: 'no-store' })
  if (!res.ok) throw new Error('precache manifest unavailable')
  const manifest = await res.json()
  // A deploy landed between this file and the manifest: the next open brings the matching pair.
  if (manifest.version !== VERSION) throw new Error('precache manifest is from another build')
  return manifest
}

/** The caches of earlier builds, each with the hashes it was filled from. */
async function earlierCaches() {
  const names = (await caches.keys()).filter((n) => n.startsWith(PREFIX) && n !== CACHE)
  return Promise.all(
    names.map(async (name) => {
      const cache = await caches.open(name)
      const kept = await cache.match(MANIFEST)
      const hashes = kept ? ((await kept.json()).hashes ?? {}) : {}
      return { cache, hashes }
    }),
  )
}

/** Files the bundler named after their own bytes. */
const NAMED_BY_HASH = /^\/assets\/[^/]+-[\w-]{8}\.\w+$/

/** The same bytes from an earlier build, or nothing. */
async function alreadyHere(url, hash, earlier) {
  for (const { cache, hashes } of earlier) {
    if (!NAMED_BY_HASH.test(url) && (!hash || hashes[url] !== hash)) continue
    const hit = await cache.match(url)
    if (hit) return hit
  }
  return undefined
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const manifest = await loadManifest()
      const cache = await caches.open(CACHE)
      const earlier = await earlierCaches().catch(() => [])
      const required = new Set(['/', ...manifest.required])
      const urls = ['/', ...manifest.files]
      let next = 0
      const worker = async () => {
        while (next < urls.length) {
          const url = urls[next++]
          try {
            if (await cache.match(url)) continue
            const kept = await alreadyHere(url, manifest.hashes?.[url], earlier)
            const res = kept ?? (await fetch(url, { cache: 'reload' }))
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
      await cache.put(MANIFEST, new Response(JSON.stringify(manifest)))
      self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)),
      )
      await self.clients.claim()
    })(),
  )
})

async function navigate(request) {
  const cache = await caches.open(CACHE)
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
  const cache = await caches.open(CACHE)
  const hit = await cache.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok && res.type === 'basic') {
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
    url.pathname === MANIFEST ||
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

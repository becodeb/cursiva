// The whole server: `/api` for anonymous progress snapshots, everything else static.
import { createServer } from 'node:http'
import { accessSync, constants } from 'node:fs'
import { createRateLimiter } from './rateLimit.mjs'
import { KEY_PATTERN, ProgressStore, etagOf } from './progressStore.mjs'
import { createStaticHandler } from './static.mjs'
import { MAX_TOUR_BODY_BYTES, TOUR_CODE_PATTERN, TourStore, validateComment } from './tourStore.mjs'
import { ActivityLog, MAX_LOG_BODY_BYTES, isDay, tokenMatches, validateEvents } from './activityLog.mjs'

export const MAX_BODY_BYTES = 1_000_000

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }

function sendJson(res, status, body, extra = {}) {
  const payload = Buffer.from(JSON.stringify(body))
  res.writeHead(status, { ...JSON_HEADERS, 'Content-Length': payload.length, ...extra })
  res.end(payload)
}

/** Reads the body up to `limit` bytes; resolves `null` (and stops reading) when it is bigger. */
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > limit) {
      req.resume()
      resolve(null)
      return
    }
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        chunks.length = 0
        req.removeAllListeners('data')
        req.resume()
        resolve(null)
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/**
 * The address to rate-limit by. Behind one reverse proxy (Coolify's) the LAST entry of
 * `X-Forwarded-For` is the one the proxy itself saw; earlier ones are client-supplied.
 * Set TRUST_PROXY=0 to ignore the header when the container is exposed directly.
 */
export function clientAddress(req, trustProxy = true) {
  const forwarded = trustProxy ? String(req.headers['x-forwarded-for'] ?? '') : ''
  const last = forwarded.split(',').at(-1)?.trim()
  return last || req.socket.remoteAddress || 'unknown'
}

export async function createApp({
  staticDir,
  dataDir,
  maxKeys = 20000,
  // Generous on purpose: a whole classroom can sit behind one school address.
  readLimit = { windowMs: 60_000, max: 600 },
  writeLimit = { windowMs: 60_000, max: 120 },
  logLimit = { windowMs: 60_000, max: 60 },
  reviewToken = process.env.REVIEW_TOKEN,
  trustProxy = true,
} = {}) {
  const store = new ProgressStore(dataDir, { maxKeys })
  await store.init()
  const serveStatic = createStaticHandler(staticDir)
  const reads = createRateLimiter(readLimit)
  const writes = createRateLimiter(writeLimit)
  const logWrites = createRateLimiter(logLimit)
  const activity = new ActivityLog(dataDir)
  const tours = new TourStore(dataDir)

  async function logRoute(req, res, address) {
    if (req.method === 'GET') {
      // Reading is off (404) unless a review token is configured and presented.
      const url = new URL(req.url ?? '/', 'http://localhost')
      const header = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ''))
      const given = header ? header[1] : url.searchParams.get('token')
      if (!tokenMatches(reviewToken, given)) return sendJson(res, 404, { error: 'not_found' })
      const day = url.searchParams.get('day')
      if (!isDay(day)) return sendJson(res, 400, { error: 'invalid_day' })
      const kind = url.searchParams.get('kind') || undefined
      return sendJson(res, 200, { day, events: await activity.read(day, kind) })
    }
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, POST' })
    if (!logWrites.allow(address)) {
      return sendJson(res, 429, { error: 'too_many_requests' }, { 'Retry-After': String(logWrites.retryAfterSeconds(address)) })
    }
    const body = await readBody(req, MAX_LOG_BODY_BYTES)
    if (body === null) return sendJson(res, 413, { error: 'too_large' })
    let parsed
    try {
      parsed = JSON.parse(body.toString('utf8'))
    } catch {
      return sendJson(res, 400, { error: 'invalid_json' })
    }
    const events = validateEvents(parsed)
    if (!events) return sendJson(res, 400, { error: 'invalid_events' })
    try {
      await activity.append(events)
    } catch (error) {
      console.error('log write failed:', error)
      return sendJson(res, 503, { error: 'log_unavailable' })
    }
    return sendJson(res, 200, { ok: true, stored: events.length })
  }

  /** The comments of one tour. The code in the link is the key: whoever has it reads and writes. */
  async function tourRoute(req, res, address, code) {
    if (!TOUR_CODE_PATTERN.test(code)) return sendJson(res, 400, { error: 'invalid_code' })
    if (req.method !== 'GET' && req.method !== 'POST') {
      return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, POST' })
    }
    const limiter = req.method === 'POST' ? writes : reads
    if (!limiter.allow(address)) {
      return sendJson(res, 429, { error: 'too_many_requests' }, { 'Retry-After': String(limiter.retryAfterSeconds(address)) })
    }
    if (req.method === 'GET') return sendJson(res, 200, { comments: await tours.read(code) })
    const body = await readBody(req, MAX_TOUR_BODY_BYTES)
    if (body === null) return sendJson(res, 413, { error: 'too_large' })
    let parsed
    try {
      parsed = JSON.parse(body.toString('utf8'))
    } catch {
      return sendJson(res, 400, { error: 'invalid_json' })
    }
    const comment = validateComment(parsed)
    if (!comment) return sendJson(res, 400, { error: 'invalid_comment' })
    const result = await tours.add(code, comment)
    if (result === 'full') return sendJson(res, 507, { error: 'storage_full' })
    return sendJson(res, 200, { ok: true })
  }

  async function api(req, res, pathname) {
    const address = clientAddress(req, trustProxy)
    if (pathname === '/api/health') {
      try {
        accessSync(dataDir, constants.W_OK)
      } catch {
        return sendJson(res, 503, { status: 'unavailable' })
      }
      return sendJson(res, 200, { status: 'ok' })
    }
    if (pathname === '/api/log') return await logRoute(req, res, address)
    const tour = /^\/api\/recorrido\/([^/]+)$/.exec(pathname)
    if (tour) return await tourRoute(req, res, address, tour[1])
    const match = /^\/api\/progress\/([^/]+)$/.exec(pathname)
    if (!match) return sendJson(res, 404, { error: 'not_found' })
    const key = match[1]
    if (!KEY_PATTERN.test(key)) return sendJson(res, 400, { error: 'invalid_key' })

    const method = req.method
    if (method !== 'GET' && method !== 'HEAD' && method !== 'PUT') {
      return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD, PUT' })
    }
    const limiter = method === 'PUT' ? writes : reads
    if (!limiter.allow(address)) {
      return sendJson(res, 429, { error: 'too_many_requests' }, { 'Retry-After': String(limiter.retryAfterSeconds(address)) })
    }

    if (method === 'PUT') {
      const body = await readBody(req, MAX_BODY_BYTES)
      if (body === null) return sendJson(res, 413, { error: 'too_large' })
      let parsed
      try {
        parsed = JSON.parse(body.toString('utf8'))
      } catch {
        return sendJson(res, 400, { error: 'invalid_json' })
      }
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return sendJson(res, 400, { error: 'invalid_snapshot' })
      }
      const precondition = {}
      if (req.headers['if-none-match'] === '*') precondition.ifNoneMatch = '*'
      if (typeof req.headers['if-match'] === 'string') precondition.ifMatch = req.headers['if-match']
      // Stored compact and re-serialised so the ETag always names the bytes on disk.
      const bytes = Buffer.from(JSON.stringify(parsed))
      const result = await store.put(key, bytes, precondition)
      if (result.status === 'precondition_failed') return sendJson(res, 412, { error: 'precondition_failed' })
      if (result.status === 'full') return sendJson(res, 507, { error: 'storage_full' })
      return sendJson(res, result.status === 'created' ? 201 : 200, { ok: true }, { ETag: result.etag })
    }

    const stored = await store.get(key)
    if (!stored) return sendJson(res, 404, { error: 'not_found' })
    res.writeHead(200, { ...JSON_HEADERS, 'Content-Length': stored.length, ETag: etagOf(stored) })
    res.end(method === 'HEAD' ? undefined : stored)
  }

  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url ?? '/', 'http://localhost')
      if (pathname === '/api' || pathname.startsWith('/api/')) return await api(req, res, pathname)
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' })
      }
      if (!(await serveStatic(req, res, pathname))) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end('Not found')
      }
    } catch (error) {
      console.error('request failed:', error)
      if (!res.headersSent) sendJson(res, 500, { error: 'server_error' })
      else res.destroy()
    }
  })
  server.requestTimeout = 30_000
  server.headersTimeout = 15_000
  server.on('close', () => {
    reads.close()
    writes.close()
    logWrites.close()
  })
  return server
}

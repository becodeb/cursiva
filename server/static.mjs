// Static file serving for the built client: SPA fallback, cache rules, MIME types
// cached brotli/gzip and 304 answers. Everything outside the root is unreachable.
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
}

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.map'])
/** Files the browser must always revalidate: they name the hashed assets or run the offline logic. */
const NO_CACHE = new Set(['/index.html', '/sw.js', '/manifest.webmanifest', '/precache-manifest.json'])

const compress = {
  // Quality 9: within a few percent of the maximum, without holding the first visitor after a
  // deploy for seconds on a small server.
  br: (bytes) => promisify(brotliCompress)(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
  gzip: (bytes) => promisify(gzip)(bytes),
}

/** The best encoding the client takes, or `null` for the plain bytes. */
export function pickEncoding(acceptEncoding) {
  const accepted = new Set(
    String(acceptEncoding ?? '')
      .split(',')
      .map((part) => part.trim().split(/\s*;\s*/))
      .filter(([, q]) => !/^q=0(\.0*)?$/.test(q ?? ''))
      .map(([name]) => name.toLowerCase()),
  )
  return accepted.has('br') ? 'br' : accepted.has('gzip') ? 'gzip' : null
}

/** Whether the copy the browser already holds is the current one. */
function isFresh(reqHeaders, etag, mtime) {
  const tags = reqHeaders['if-none-match']
  // A tag, when sent, is the whole answer: the date is only for clients without one.
  if (tags !== undefined) return tags.split(',').some((t) => t.trim() === etag || t.trim() === '*')
  const since = Date.parse(reqHeaders['if-modified-since'] ?? '')
  return !Number.isNaN(since) && Math.floor(mtime.getTime() / 1000) * 1000 <= since
}

/** `null` when the URL tries to leave the root or is malformed. */
export function resolveSafe(root, urlPath) {
  let decoded
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  const full = normalize(join(root, decoded))
  if (full !== root && !full.startsWith(root + sep)) return null
  return full
}

function cacheControl(urlPath) {
  if (NO_CACHE.has(urlPath) || urlPath === '/') return 'no-cache'
  if (urlPath.startsWith('/assets/')) return 'public, max-age=31536000, immutable'
  return 'public, max-age=3600'
}

export function createStaticHandler(root) {
  const encoded = new Map() // encoding + path -> { mtimeMs, bytes: Promise<Buffer> }

  /** Compressed once per file and encoding; whoever asks meanwhile waits for the same work. */
  function encode(encoding, full, mtimeMs) {
    const key = `${encoding}:${full}`
    const known = encoded.get(key)
    if (known && known.mtimeMs === mtimeMs) return known.bytes
    const bytes = readFile(full).then(compress[encoding])
    encoded.set(key, { mtimeMs, bytes })
    bytes.catch(() => encoded.delete(key))
    return bytes
  }

  async function lookup(urlPath) {
    const full = resolveSafe(root, urlPath)
    if (!full) return null
    try {
      const info = await stat(full)
      if (info.isDirectory()) {
        const index = join(full, 'index.html')
        return { full: index, info: await stat(index), urlPath: join(urlPath, 'index.html') }
      }
      return { full, info, urlPath }
    } catch {
      return null
    }
  }

  return async function serve(req, res, pathname) {
    let target = await lookup(pathname)
    let headers = {}
    if (!target) {
      // A missing file with an extension is a real 404 (a stale asset must not become HTML);
      // a missing extension-less route is the single-page app's.
      if (extname(pathname) !== '') return false
      target = await lookup('/index.html')
      if (!target) return false
    }
    const ext = extname(target.full).toLowerCase()
    // Weak: the same tag stands for the plain, gzip and brotli bytes of one file.
    const etag = `W/"${target.info.size.toString(16)}-${Math.floor(target.info.mtimeMs).toString(16)}"`
    headers = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Cache-Control': cacheControl(target.urlPath),
      'X-Content-Type-Options': 'nosniff',
      'Last-Modified': target.info.mtime.toUTCString(),
      ETag: etag,
      Vary: 'Accept-Encoding',
    }
    if (isFresh(req.headers, etag, target.info.mtime)) {
      res.writeHead(304, headers)
      res.end()
      return true
    }
    const encoding = COMPRESSIBLE.has(ext) && target.info.size > 512 ? pickEncoding(req.headers['accept-encoding']) : null
    if (encoding) {
      const bytes = await encode(encoding, target.full, target.info.mtimeMs)
      res.writeHead(200, { ...headers, 'Content-Encoding': encoding, 'Content-Length': bytes.length })
      res.end(req.method === 'HEAD' ? undefined : bytes)
      return true
    }
    res.writeHead(200, { ...headers, 'Content-Length': target.info.size })
    if (req.method === 'HEAD') {
      res.end()
      return true
    }
    createReadStream(target.full).on('error', () => res.destroy()).pipe(res)
    return true
  }
}

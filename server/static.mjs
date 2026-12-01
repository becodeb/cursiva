// Static file serving for the built client: SPA fallback, cache rules, MIME types
// and cached gzip. Everything outside the root is unreachable.
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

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
  const gzipCache = new Map() // path -> { mtimeMs, buffer }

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
    headers = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Cache-Control': cacheControl(target.urlPath),
      'X-Content-Type-Options': 'nosniff',
      'Last-Modified': target.info.mtime.toUTCString(),
      Vary: 'Accept-Encoding',
    }
    const wantsGzip = COMPRESSIBLE.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? '')) && target.info.size > 512
    if (wantsGzip) {
      let cached = gzipCache.get(target.full)
      if (!cached || cached.mtimeMs !== target.info.mtimeMs) {
        cached = { mtimeMs: target.info.mtimeMs, buffer: gzipSync(await readFile(target.full)) }
        gzipCache.set(target.full, cached)
      }
      res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': cached.buffer.length })
      res.end(req.method === 'HEAD' ? undefined : cached.buffer)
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

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const NOT_PRECACHED = new Set(['sw.js', 'precache-manifest.json', 'index.html'])

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? listFiles(full) : [full]
  })
}

/** What `public/sw.js` holds where the build writes its version. */
export const VERSION_MARK = '__BUILD_VERSION__'

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 12)

/** Vite plugin. Writes `precache-manifest.json` next to the build: every shipped file (no
 *  source maps) with a hash of its bytes, and a version derived from all of them, which
 *  `public/sw.js` uses to name and replace its cache.
 *
 *  The version is also written INTO the shipped `sw.js`. A browser only installs a worker
 *  whose own bytes changed, so with a worker that stayed the same from one build to the next
 *  the new files were never precached and a picture changed in place was never seen again by
 *  a tablet that had already opened the game. */
export function precacheManifest() {
  let outDir = 'dist'
  return {
    name: 'cursiva-precache-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const files = listFiles(outDir)
        .map((f) => ({ file: f, url: '/' + relative(outDir, f).split(sep).join('/') }))
        .filter(({ url }) => !url.endsWith('.map') && !NOT_PRECACHED.has(url.slice(1)))
        .sort((a, b) => (a.url < b.url ? -1 : 1))
      const hashes = {}
      const all = createHash('sha256')
      for (const { file, url } of files) {
        hashes[url] = digest(readFileSync(file))
        all.update(url).update(hashes[url])
      }
      all.update(readFileSync(join(outDir, 'index.html')))
      const version = all.digest('hex').slice(0, 12)
      const urls = files.map((f) => f.url)
      writeFileSync(
        join(outDir, 'precache-manifest.json'),
        JSON.stringify({
          version,
          // Without these the build is unusable offline: install fails if one is missing.
          required: urls.filter((u) => u.startsWith('/assets/')),
          files: urls,
          // Lets the worker keep what did not change instead of downloading it all again.
          hashes,
        }),
      )
      const worker = join(outDir, 'sw.js')
      const source = readFileSync(worker, 'utf8')
      if (!source.includes(VERSION_MARK)) throw new Error('sw.js lost its version mark')
      writeFileSync(worker, source.replace(VERSION_MARK, version))
    },
  }
}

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

/** Vite plugin. Writes `precache-manifest.json` next to the build: every shipped file (no
 *  source maps) and a version derived from their bytes, which `public/sw.js`
 *  uses to name and replace its cache. */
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
      const hash = createHash('sha256')
      for (const { file, url } of files) hash.update(url).update(readFileSync(file))
      hash.update(readFileSync(join(outDir, 'index.html')))
      const urls = files.map((f) => f.url)
      writeFileSync(
        join(outDir, 'precache-manifest.json'),
        JSON.stringify({
          version: hash.digest('hex').slice(0, 12),
          // Without these the build is unusable offline: install fails if one is missing.
          required: urls.filter((u) => u.startsWith('/assets/')),
          files: urls,
        }),
      )
    },
  }
}


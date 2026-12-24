// Renders every glyph and a set of words through the REAL letter pipeline
// (buildLetterConfig / buildWord via a vite SSR load) to PNG, so letter and
// join changes can be judged by eye. Usage:
//   node client/scripts/render-letters.mjs <outDir>
// Draws the guide corridor (translucent), the ideal ink centerline, the ink
// width and the checkpoints, over a ruled sheet.
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium } from 'playwright'

const outDir = path.resolve(process.argv[2] ?? 'letters-shots')
mkdirSync(outDir, { recursive: true })
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const CORRIDOR = 46
const WORDS = ['mano', 'ola', 'luna', 'un', 'no', 'la', 'el', 'le', 'lana', 'beso', 'vaca', 'ave', 'hilo', 'mesa', 'tu', 'ti', 'pan', 'tapa', 'pino', 'pato', 'llama', 'mono', 'oveja', 'nube', 'rosa', 'zorro', 'jugo', 'queso', 'foca', 'taxi', 'yoyo', 'kiwi', 'dedo', 'leche', 'chapa', 'kilo', 'hoja', 'nene', 'sapo', 'papá', 'mamá', 'bebé', 'delfín', 'víbora', 'niño', 'ñandú', 'león', 'tortuga', 'zoo']
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzáéíóúñ'.split('')
const RULES = [180, 300, 420, 540]

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const registry = await vite.ssrLoadModule('/src/letters/registry.ts')
const slant = await vite.ssrLoadModule('/src/letters/slant.ts')
const flatten = await vite.ssrLoadModule('/src/letters/svgLetter.ts')
const comb = await vite.ssrLoadModule('/src/letters/combinations.ts')

// Slant table: mean downstroke lean per glyph, degrees from vertical.
const table = ALPHABET.map((ch) => {
  const pts = flatten.flattenPathD(registry.getLetterConfig(ch).pathDefinition.d).points
  return [ch, slant.measureSlantDeg(pts)]
})
const mean = table.reduce((a, [, v]) => a + v, 0) / table.length
console.log('slant deg:', table.map(([c, v]) => `${c}:${v.toFixed(1)}`).join(' '), `| mean ${mean.toFixed(1)}`)

function bbox(d) {
  const nums = d.match(/-?\d+(\.\d+)?/g).map(Number)
  const xs = nums.filter((_, i) => i % 2 === 0)
  return [Math.min(...xs), Math.max(...xs)]
}

function glyphSvg(cfg, ox, oy, scale = 1) {
  const { d: whole, checkpoints, segments } = cfg.pathDefinition
  // A letter with a dot or a cross is drawn as separate strokes: no line across the pen lift.
  const strokes = segments ?? [whole]
  const cps = checkpoints
    .map((c) => `<circle cx="${c.x}" cy="${c.y}" r="5" fill="#e8590c"/>`)
    .join('')
  return (
    `<g transform="translate(${ox} ${oy}) scale(${scale})">` +
    strokes.map((d) =>
      `<path d="${d}" fill="none" stroke="#38a3ff" stroke-opacity=".28" stroke-width="${CORRIDOR}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="#1b2a49" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.5" stroke-opacity=".6"/>`).join('') +
    cps +
    `</g>`
  )
}

function ruled(x0, x1, y0) {
  return RULES.map(
    (y, i) =>
      `<line x1="${x0}" x2="${x1}" y1="${y + y0}" y2="${y + y0}" stroke="${i === 2 ? '#d9480f' : '#adb5bd'}" stroke-width="${i === 2 ? 2 : 1}" stroke-dasharray="${i === 2 ? '' : '6 6'}"/>`,
  ).join('')
}

// Alphabet sheet: 6 columns x 5 rows, each cell 330 wide, 480 high (crop 150..570).
const cols = 6
const cellW = 330
const cellH = 440
const rows = Math.ceil(ALPHABET.length / cols)
let body = ''
ALPHABET.forEach((ch, i) => {
  const cx = (i % cols) * cellW
  const cy = Math.floor(i / cols) * cellH
  const cfg = registry.getLetterConfig(ch)
  body += ruled(cx, cx + cellW, cy - 150)
  body += glyphSvg(cfg, cx + cellW / 2 - 500, cy - 150)
  body += `<text x="${cx + 8}" y="${cy + 30}" font-size="28" font-family="sans-serif" fill="#495057">${ch}</text>`
})
const sheets = [
  { name: 'alphabet', w: cols * cellW, h: rows * cellH, body },
]

// Taught letters (m n u o a l e) plus the loop letters, bigger, for close judging.
const CORE = ['m', 'n', 'u', 'o', 'a', 'l', 'e', 'b', 'h', 'k', 'f', 'd', 't', 'i', 'p']
{
  const ccols = 4
  let cb = ''
  CORE.forEach((ch, i) => {
    const cx = (i % ccols) * cellW
    const cy = Math.floor(i / ccols) * cellH
    cb += ruled(cx, cx + cellW, cy - 150) + glyphSvg(registry.getLetterConfig(ch), cx + cellW / 2 - 500, cy - 150)
    cb += `<text x="${cx + 8}" y="${cy + 30}" font-size="28" font-family="sans-serif" fill="#495057">${ch}</text>`
  })
  sheets.push({ name: 'core', w: ccols * cellW, h: Math.ceil(CORE.length / ccols) * cellH, body: cb })
}

for (const w of WORDS) {
  const cfg = comb.buildWord(w.split(''))
  const [minX, maxX] = bbox(cfg.pathDefinition.d)
  const pad = 40
  const width = maxX - minX + pad * 2
  const g = ruled(0, width, -150) + glyphSvg(cfg, pad - minX, -150)
  sheets.push({ name: `word-${w}`, w: width, h: 440, body: g + `<text x="8" y="30" font-size="28" font-family="sans-serif" fill="#495057">${w}</text>` })
}

await vite.close()
const browser = await chromium.launch({ ...(existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : null), args: ['--no-sandbox', '--disable-gpu'] })
const page = await browser.newPage()
for (const s of sheets) {
  const w = Math.ceil(s.w)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${s.h}" viewBox="0 0 ${w} ${s.h}"><rect width="100%" height="100%" fill="#fffdf5"/>${s.body}</svg>`
  await page.setViewportSize({ width: w, height: s.h })
  await page.setContent(`<body style="margin:0">${svg}</body>`)
  await page.screenshot({ path: path.join(outDir, `${s.name}.png`) })
}
await browser.close()
console.log(`rendered ${sheets.length} sheets to ${outDir}`)

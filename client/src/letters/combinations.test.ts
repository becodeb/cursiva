// Letter-combinations focused tests (letter-combinations spec): buildWord seam
// continuity (20px gap along the entry tangent, exact placed entry), the
// 24-step Bézier connector with stroke-end tangents, global renumbering, the
// per-segment demo timeline, x-immediate / t-i-deferred ordering, and the
// removal of the ordered-pair registry. The guided/free rail over a word path
// lives in modes.test.ts (integration).
import { describe, expect, it, vi } from 'vitest'
import { buildWord, leadInEnd, JOIN_RUN, BRIDGE_RUN, type SeamDiagnostic } from './combinations'
import * as registryModule from './registry'
import { LETTER_REGISTRY } from './registry'
import { flattenPathD, buildLetterConfig } from './svgLetter'
import type { Point } from './types'

const a = LETTER_REGISTRY.a
const c = LETTER_REGISTRY.c

const round1 = (n: number): number => Math.round(n * 10) / 10

function normalize(v: Point): Point {
  const len = Math.hypot(v.x, v.y)
  if (len < 1e-9) return { x: 1, y: 0 }
  return { x: v.x / len, y: v.y / len }
}

/** a→c is a baseline join: c's flat lead-in is dropped and its upstroke starts
 * JOIN_RUN px to the right of a's exit, on c's own ruled height. */
function seamAC(): { seam: SeamDiagnostic; trim: number; dx: number } {
  const seams: SeamDiagnostic[] = []
  buildWord(['a', 'c'], seams)
  const cFlat = flattenPathD(c.pathDefinition.d).points
  const trim = leadInEnd(cFlat, c.anchors.entry.y)
  return { seam: seams[0], trim, dx: seams[0].entry.x - cFlat[trim].x }
}

describe('buildWord seam continuity (lead-in dropped, short run, no retrace)', () => {
  it('the translated `c` starts at its trimmed upstroke JOIN_RUN px after the exit of a', () => {
    const word = buildWord(['a', 'c'])
    const { seam, trim } = seamAC()
    const flat = flattenPathD(word.pathDefinition.d)
    // Single M: the word is ONE stroke, never split by M.
    expect(flat.starts).toEqual([0])
    const aLen = flattenPathD(a.pathDefinition.d).points.length
    const placed = flat.points[aLen + 24] // first point after a + the 24 connector steps
    expect(placed).toEqual(seam.entry)
    expect(placed.x - a.anchors.exit.x).toBeCloseTo(JOIN_RUN, 1)
    expect(trim).toBeGreaterThan(0) // c really has a lead-in to drop
    // No vertical shift: the letter stays on its ruled line.
    const cFlat = flattenPathD(c.pathDefinition.d).points
    expect(placed.y).toBeCloseTo(cFlat[trim].y, 1)
  })

  it('single-`M` composition: a points, 24 connector steps, then c points minus its lead-in', () => {
    const word = buildWord(['a', 'c'])
    const flat = flattenPathD(word.pathDefinition.d)
    const aFlat = flattenPathD(a.pathDefinition.d).points
    const cFlat = flattenPathD(c.pathDefinition.d).points
    const { trim } = seamAC()
    expect(flat.points).toHaveLength(aFlat.length + 24 + cFlat.length - trim)
  })
})

describe('buildWord connector (24-step Bézier, stroke-end tangents)', () => {
  it('exposes exactly 24 uniform steps whose ends follow the joining strokes tangent directions', () => {
    const word = buildWord(['a', 'c'])
    const flat = flattenPathD(word.pathDefinition.d).points
    const aFlat = flattenPathD(a.pathDefinition.d).points
    const { seam } = seamAC()
    const p0 = seam.exit
    const p3 = seam.entry

    const step1 = flat[aFlat.length]
    const step24 = flat[aFlat.length + 23]
    expect(flat[aFlat.length - 1]).toEqual(p0)
    expect(flat[aFlat.length + 24]).toEqual(p3)

    // step1 leaves along the LAST-3-points tangent of `a`'s stroke.
    const t0 = normalize({
      x: aFlat[aFlat.length - 1].x - aFlat[aFlat.length - 3].x,
      y: aFlat[aFlat.length - 1].y - aFlat[aFlat.length - 3].y,
    })
    const d1 = normalize({ x: step1.x - p0.x, y: step1.y - p0.y })
    expect(d1.x * t0.x + d1.y * t0.y).toBeGreaterThan(0.95)

    // The last connector segment arrives along c's FIRST-3-points tangent.
    const t3 = seam.entryTangent
    const d24 = normalize({
      x: step24.x - flat[aFlat.length + 22].x,
      y: step24.y - flat[aFlat.length + 22].y,
    })
    expect(d24.x * t3.x + d24.y * t3.y).toBeGreaterThan(0.9)
  })
})

describe('buildWord global renumbering', () => {
  it('renumbers a+c to exactly 1..N with no gaps or duplicates (c lead-in checkpoints dropped)', () => {
    const word = buildWord(['a', 'c'])
    const orders = word.pathDefinition.checkpoints.map((cp) => cp.order)
    const full = a.pathDefinition.checkpoints.length + c.pathDefinition.checkpoints.length
    expect(orders).toEqual(Array.from({ length: orders.length }, (_, i) => i + 1))
    expect(orders.length).toBeLessThanOrEqual(full)
    expect(orders.length).toBeGreaterThan(a.pathDefinition.checkpoints.length)
    // Names preserved: the first c checkpoint after a keeps its own name.
    const cNames = new Set(c.pathDefinition.checkpoints.map((cp) => cp.name))
    expect(cNames.has(word.pathDefinition.checkpoints[a.pathDefinition.checkpoints.length].name)).toBe(true)
  })

  it('translates each kept member checkpoint by the member offset (placed start − natural start)', () => {
    const word = buildWord(['a', 'c'])
    const { dx } = seamAC()
    const nA = a.pathDefinition.checkpoints.length
    const placedFirst = word.pathDefinition.checkpoints[nA]
    const source = c.pathDefinition.checkpoints.find((cp) => cp.name === placedFirst.name)!
    expect(placedFirst.x).toBe(round1(source.x + dx))
    expect(placedFirst.y).toBe(round1(source.y))
  })
})

describe('buildWord demo timeline', () => {
  // Synthetic multi-subpath letters through the REAL pipeline, registered for
  // this FILE only (vitest isolates module state per file).
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const xLetter = buildLetterConfig('x', 'M100 420 L320 210 L540 420 M580 240 L260 410')
  const tLetter = buildLetterConfig('t', 'M100 420 L100 180 L820 180 M300 300 L600 300')
  const iLetter = buildLetterConfig(
    'i',
    'M100 420 L100 240 Q100 190 200 190 L220 240 L220 420 L300 420 M520 170 L526 170 L523 176 Z',
  )
  vi.restoreAllMocks()
  LETTER_REGISTRY.x = xLetter
  LETTER_REGISTRY.t = tLetter
  LETTER_REGISTRY.i = iLetter

  it('builds one draw_path per segment with cumulative delays and properties.d', () => {
    const word = buildWord(['a', 'c'])
    const draws = word.animationTimeline.filter((s) => s.type === 'draw_path')
    // a main 1000/2600 → connector 3600/500 → c main 4100/2600.
    expect(draws).toHaveLength(3)
    expect(draws[0]).toMatchObject({ delay: 1000, duration: 2600 })
    expect(draws[1]).toMatchObject({ delay: 3600, duration: 500 })
    expect(draws[2]).toMatchObject({ delay: 4100, duration: 2600 })
    for (const d of draws) {
      expect(typeof (d.properties as { d?: unknown } | undefined)?.d).toBe('string')
    }
    // fade_out at max(delay + duration) + 200.
    const fade = word.animationTimeline.find((s) => s.type === 'fade_out')
    expect(fade).toMatchObject({ delay: 6700 + 200, duration: 600 })
    // slide_in from member 0, family/theme/strokeWidth/zone from the first.
    expect(word.animationTimeline[0].type).toBe('slide_in')
    expect(word.family).toBe('enlazada')
    expect(word.theme).toBe(a.theme)
    expect(word.pathDefinition.strokeWidth).toBe(a.pathDefinition.strokeWidth)
    expect(word.baselineZone).toBe(a.baselineZone)
    expect(word.id).toBe('palabra_ac')
    expect(word.character).toBe('ac')
  })

  it('schedules the x second diagonal inside its letter block, before the following connector', () => {
    const word = buildWord(['x', 'a'])
    const draws = word.animationTimeline.filter((s) => s.type === 'draw_path')
    // x main 1000/2600 → x tail 3600/600 → connector 4200/500 → a main 4700/2600.
    expect(draws.map((d) => [d.delay, d.duration])).toEqual([
      [1000, 2600],
      [3600, 600],
      [4200, 500],
      [4700, 2600],
    ])
    // The x tail is inside the letter block: the SECOND step carries x's tail d.
    expect((draws[1].properties as { d: string }).d.startsWith('M')).toBe(true)
  })

  it('defers t/i secondary steps to the end, after every letter and connector', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const word = buildWord(['t', 'i'])
      const draws = word.animationTimeline.filter((s) => s.type === 'draw_path')
      expect(draws).toHaveLength(5) // t main, connector, i main, t cross, i dot
      // The last two steps are the deferred secondaries, 600ms each, after all others.
      const kinds = draws.map((d) => d.duration)
      expect(kinds).toEqual([2600, 500, 2600, 600, 600])
      const starts = draws.map((d) => d.delay)
      expect(starts[3]!).toBeGreaterThan(starts[2]! + 2600 - 1) // cross starts after i main ends
    } finally {
      vi.restoreAllMocks()
    }
  })
})

describe('buildWord bridge seam — mid/top exit joins into the first stroke', () => {
  it.each(['b', 'o', 'v', 'w'] as const)(
    "%s's exit is bridged BRIDGE_RUN px on, on the next letter's own ruled line (dy === 0)",
    (prevChar) => {
      const prev = LETTER_REGISTRY[prevChar]
      const seams: SeamDiagnostic[] = []
      buildWord([prevChar, 'a'], seams)
      const seam = seams[0]
      // prev is the first member: untranslated, its effective exit is its `d` end.
      expect(prev.pathDefinition.mainEndArc).toBeUndefined()
      const prevFlat = flattenPathD(prev.pathDefinition.d).points
      expect(seam.exit).toEqual(prevFlat[prevFlat.length - 1])
      // The entry point is a vertex of a's OWN stroke, shifted horizontally only.
      const aFlat = flattenPathD(a.pathDefinition.d).points
      const onA = aFlat.some((p) => Math.abs(p.y - seam.entry.y) < 0.02 && Math.abs(p.x + (seam.entry.x - p.x) - seam.entry.x) < 1e-6)
      expect(onA).toBe(true)
      expect(seam.entry.x - seam.exit.x).toBeCloseTo(BRIDGE_RUN, 1)
    },
  )

  it('a baseline-right exit (a→c) keeps the baseline contract: short run, no bridge', () => {
    const { seam } = seamAC()
    expect(seam.entry.x - seam.exit.x).toBeCloseTo(JOIN_RUN, 1)
    // The seam only climbs the foot of c's upstroke, enough to turn without a corner.
    expect(Math.abs(seam.entry.y - seam.exit.y)).toBeLessThan(32)
  })
})

describe("f's effectiveExit golden (design.md Decision 4 — deferred but inert today)", () => {
  it('f is DEFERRED but single-subpath today: no separate deferred step, its effective exit equals the translated `d` end (identical to the single-subpath case)', () => {
    const f = LETTER_REGISTRY.f
    expect(f.pathDefinition.mainEndArc).toBeUndefined() // no crossbar authored yet
    const word = buildWord(['f', 'a'])
    const draws = word.animationTimeline.filter((s) => s.type === 'draw_path')
    // f main → connector → a main: NO extra deferred-tail step, the SAME
    // shape as any baseline two-letter word (e.g. a→c).
    expect(draws.map((d) => d.duration)).toEqual([2600, 500, 2600])
    const flat = flattenPathD(word.pathDefinition.d)
    const fFlat = flattenPathD(f.pathDefinition.d).points
    // f (the FIRST member, untranslated) is emitted uninterrupted, in full.
    for (let k = 0; k < fFlat.length; k++) expect(flat.points[k]).toEqual(fFlat[k])
    // Its effective exit for the seam is exactly its translated exit anchor
    // === its `d` end (this is the golden this test pins: a future crossbar
    // would break it, and that break is the intended signal per Decision 4).
    const seamP0 = flat.points[fFlat.length - 1]
    expect(seamP0).toEqual(f.anchors.exit)
  })
})

describe('COMBO_REGISTRY removal (ordered-pair registry dropped)', () => {
  it('no longer exports COMBO_REGISTRY; the single-letter flow is untouched', () => {
    const combo = (registryModule as unknown as Record<string, unknown>).COMBO_REGISTRY
    expect(combo).toBeUndefined()
    // n=1 passthrough still returns the registry config UNCHANGED.
    expect(buildWord(['a'])).toBe(a)
  })

  it('rejects unregistered names and the empty word', () => {
    // All 26 lowercase letters are registered, so the sentinel is a non-letter.
    expect(() => buildWord(['0'])).toThrow(/Letra no configurada: 0/)
    expect(() => buildWord([])).toThrow(/al menos 1 letra/)
  })
})

describe('a top/mid exit into a letter it cannot enter along the top', () => {
  const place = (pair: string): { seam: SeamDiagnostic; points: Point[] } => {
    const seams: SeamDiagnostic[] = []
    const word = buildWord(pair.split(''), seams)
    return { seam: seams[0], points: flattenPathD(word.pathDefinition.d).points }
  }

  it.each(['be', 'oe', 've', 'we'])('keeps the loop of the e at %s', (pair) => {
    // Entered along its top the e reads as a c: it has to be met on its own rise, from below.
    const { seam } = place(pair)
    expect(420 - seam.entry.y).toBeLessThan(90)
    expect(seam.entryTangent.y).toBeLessThan(-0.6)
    // The bridge comes down under the crossing before it rises, so there is a loop to see.
    expect(Math.max(...seam.samples.map((p) => p.y))).toBeGreaterThan(seam.entry.y + 10)
  })

  it.each(['oi', 'or', 'os', 'ou', 'oy', 'vi', 'wi'])('rises into the pointed top at %s, clear of the letter before', (pair) => {
    const { seam } = place(pair)
    expect(seam.entryTangent.y).toBeLessThan(-0.6)
    // The untrimmed exit is the rightmost point of o v w.
    const first = flattenPathD(LETTER_REGISTRY[pair[0]].pathDefinition.d).points
    expect(seam.entry.x).toBeGreaterThan(Math.max(...first.map((p) => p.x)))
  })

  it.each(['ol', 'ob', 'oh', 'vl'])('brings the tall stem down clear of the letter before at %s', (pair) => {
    const { seam, points } = place(pair)
    const after = points.slice(points.findIndex((p) => p.x === seam.entry.x && p.y === seam.entry.y))
    const first = flattenPathD(LETTER_REGISTRY[pair[0]].pathDefinition.d).points
    const body = Math.max(...first.filter((p) => p.y > 340).map((p) => p.x))
    const stem = Math.min(...after.filter((p) => p.y > 340).map((p) => p.x))
    expect(stem - body).toBeGreaterThan(28)
  })
})

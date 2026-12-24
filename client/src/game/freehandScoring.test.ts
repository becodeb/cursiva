// What a child of five to seven really draws at the copy and memory steps: the
// right letter, but narrow, squat, small, big, off to a side, with a tap or a
// flick of the pen apart from it. Each fixture is the model route of a REAL
// level, transformed, so the thresholds are read against true geometry.
import { describe, expect, it } from 'vitest'
import type { TracePoint } from '../canvas/useTraceInput'
import { buildLevelTarget } from '../levels/buildLevel'
import { getLevel } from '../levels/catalog'
import { reportAt, wobblyFiveYearOldLine, zigzagLine } from '../testing/childStrokes'
import { evaluateLevel } from './evaluateLevel'

type Timed = { x: number; y: number; ms: number }

const LETTERS = ['m', 'a', 'l', 'e', 'o']
const STEPS = ['copia', 'memoria']

function centre(route: ReadonlyArray<{ x: number; y: number }>) {
  const xs = route.map((p) => p.x)
  const ys = route.map((p) => p.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

function transform(line: ReadonlyArray<Timed>, c: { x: number; y: number }, sx: number, sy: number, dx = 0, dy = 0): Timed[] {
  return line.map((p) => ({ ...p, x: c.x + (p.x - c.x) * sx + dx, y: c.y + (p.y - c.y) * sy + dy }))
}

const touch = (strokes: ReadonlyArray<ReadonlyArray<Timed>>): TracePoint[][] => strokes.map((s) => reportAt(s, [16.7]))

describe.each(LETTERS.flatMap((char) => STEPS.map((step) => `${char}-${step}`)))('%s: a correct letter drawn the way a child does', (id) => {
  const target = buildLevelTarget(getLevel(id))
  const c = centre(target.polyline)
  const base = wobblyFiveYearOldLine(target.polyline)
  const passes = (strokes: ReadonlyArray<ReadonlyArray<Timed>>) => evaluateLevel(touch(strokes), target, 'touch').approved

  const variants: Record<string, Timed[]> = {
    'narrow (x 0.7)': transform(base, c, 0.7, 1),
    'squat (y 0.7)': transform(base, c, 1, 0.7),
    'small (0.7 both ways)': transform(base, c, 0.7, 0.7),
    'very small (0.6)': transform(base, c, 0.6, 0.6),
    'big (1.4)': transform(base, c, 1.4, 1.4),
    shifted: transform(base, c, 1, 1, 90, -40),
    'narrow and shifted': transform(base, c, 0.7, 0.85, -70, 30),
  }
  for (const [name, line] of Object.entries(variants)) {
    it(`passes when ${name}`, () => {
      expect(passes([line])).toBe(true)
    })
  }

  const m = transform(base, c, 1, 1)
  it('passes with a stray tap apart from the letter', () => {
    const tap = [0, 40, 80].map((ms, i) => ({ x: m[0].x - 150 + i, y: m[0].y - 120 + i, ms }))
    expect(passes([m, tap])).toBe(true)
  })
  it('passes with a short stray flick apart from the letter', () => {
    const flick = Array.from({ length: 6 }, (_, i) => ({ x: m[0].x - 200 - i * 8, y: m[0].y + 80 + i * 4, ms: i * 30 }))
    expect(passes([m, flick])).toBe(true)
  })

  it('still fails a lone dot', () => {
    const dot = [0, 40, 80].map((ms, i) => ({ x: c.x + i, y: c.y + i, ms }))
    expect(passes([dot])).toBe(false)
  })
  it('still fails a straight horizontal line', () => {
    const line = [{ x: c.x - 80, y: c.y, ms: 0 }, { x: c.x + 80, y: c.y, ms: 600 }]
    expect(passes([line])).toBe(false)
  })
  it('still fails a straight vertical line', () => {
    const line = [{ x: c.x, y: c.y - 80, ms: 0 }, { x: c.x, y: c.y + 80, ms: 600 }]
    expect(passes([line])).toBe(false)
  })
  it('still fails a zigzag, small or big', () => {
    expect(passes([zigzagLine(target.polyline)])).toBe(false)
    expect(passes([transform(zigzagLine(target.polyline), c, 0.7, 0.7)])).toBe(false)
  })
})

describe('a different letter is still a different letter', () => {
  // `l` on an `e` has always passed: the `e` is an `l` with a loop on it.
  const SAME_SHAPE = new Set(['e:l'])
  // The other way round, only the proportions tell them apart (`squatness`).
  for (const want of LETTERS) {
    for (const drew of LETTERS) {
      if (want === drew || SAME_SHAPE.has(`${want}:${drew}`)) continue
      it(`${drew} where ${want} is expected fails`, () => {
        const target = buildLevelTarget(getLevel(`${want}-memoria`))
        const source = buildLevelTarget(getLevel(`${drew}-memoria`))
        const line = wobblyFiveYearOldLine(source.polyline)
        expect(evaluateLevel(touch([line]), target, 'touch').approved).toBe(false)
      })
    }
  }
})

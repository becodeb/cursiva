import { describe, expect, it } from 'vitest'
import { buildLevelTarget } from '../levels/buildLevel'
import { getLevel } from '../levels/catalog'
import { cleanLine, reportAt, wobblyFiveYearOldLine, zigzagLine } from '../testing/childStrokes'
import { evaluateLevel } from './evaluateLevel'
import { alignFreehand, dropStrayInk } from './freehand'

const moved = <P extends { x: number; y: number }>(line: readonly P[], dx: number, dy: number, scale = 1): P[] =>
  line.map((p) => ({ ...p, x: p.x * scale + dx, y: p.y * scale + dy }))

describe('alignFreehand', () => {
  const model = [{ x: 100, y: 300 }, { x: 200, y: 420 }]

  it('brings a stroke written elsewhere onto the model', () => {
    const [aligned] = alignFreehand([[{ x: 500, y: 100 }, { x: 600, y: 220 }]], model)
    expect(aligned[0].x).toBeCloseTo(100, 6)
    expect(aligned[0].y).toBeCloseTo(300, 6)
    expect(aligned[1].x).toBeCloseTo(200, 6)
    expect(aligned[1].y).toBeCloseTo(420, 6)
  })

  it('keeps a stroke in proportion: its wobble is its own', () => {
    const [aligned] = alignFreehand([[{ x: 0, y: 0 }, { x: 40, y: 10 }, { x: 80, y: 0 }]], [
      { x: 0, y: 0 },
      { x: 160, y: 40 },
    ])
    expect(aligned[2].x - aligned[0].x).toBeCloseTo(128, 0) // capped at 1.6, not 2
    expect(aligned[1].y - aligned[0].y).toBeCloseTo(16, 0) // same scale both ways
  })

  it('does not blow a dot up into a letter', () => {
    const [aligned] = alignFreehand([[{ x: 10, y: 10 }, { x: 14, y: 14 }]], model)
    expect(aligned[1].x - aligned[0].x).toBeCloseTo(4 * 1.6, 5)
  })

  it('has nothing to do on an empty attempt', () => {
    expect(alignFreehand([], model)).toEqual([])
  })
})

describe('the steps written from a model or from memory', () => {
  for (const id of ['o-copia', 'o-memoria', 'm-memoria', 'l-memoria', 'e-copia', 'a-memoria']) {
    const target = buildLevelTarget(getLevel(id))
    it(`${id}: a good letter written to one side passes`, () => {
      const line = wobblyFiveYearOldLine(target.polyline)
      expect(evaluateLevel([reportAt(moved(line, 70, -24), [16.7])], target, 'touch').approved).toBe(true)
      expect(evaluateLevel([reportAt(moved(line, -120, 10), [16.7])], target, 'touch').approved).toBe(true)
    })
    it(`${id}: a good letter written a little big passes`, () => {
      const line = cleanLine(target.polyline)
      expect(evaluateLevel([reportAt(moved(line, -60, -60, 1.2), [16.7])], target, 'touch').approved).toBe(true)
    })
    it(`${id}: a zigzag still does not, nor the letter made backwards`, () => {
      expect(evaluateLevel([reportAt(zigzagLine(target.polyline), [16.7])], target, 'touch').approved).toBe(false)
      const backwards = [...cleanLine(target.polyline)].reverse().map((p, i) => ({ ...p, ms: i * 18 }))
      expect(evaluateLevel([reportAt(backwards, [16.7])], target, 'touch').approved).toBe(false)
    })
  }
})

describe('alignFreehand: proportions', () => {
  const model = [{ x: 0, y: 0 }, { x: 100, y: 100 }]

  it('widens a narrow letter to the model proportions', () => {
    const [aligned] = alignFreehand([[{ x: 0, y: 0 }, { x: 70, y: 100 }]], model)
    expect(aligned[1].x - aligned[0].x).toBeCloseTo(100, 0)
    expect(aligned[1].y - aligned[0].y).toBeCloseTo(100, 0)
  })

  it('does not stretch a flat line into a letter', () => {
    const [aligned] = alignFreehand([[{ x: 0, y: 50 }, { x: 100, y: 50 }]], model)
    expect(aligned[1].y - aligned[0].y).toBe(0)
  })

  it('keeps one axis within the aspect limit of the other', () => {
    const [aligned] = alignFreehand([[{ x: 0, y: 0 }, { x: 40, y: 100 }]], [{ x: 0, y: 0 }, { x: 200, y: 60 }])
    const sx = (aligned[1].x - aligned[0].x) / 40
    const sy = (aligned[1].y - aligned[0].y) / 100
    expect(sx / sy).toBeLessThanOrEqual(1.7 + 1e-9)
  })

  it('is stretched less by a short tail on the same stroke', () => {
    const letter = Array.from({ length: 101 }, (_, i) => ({ x: i, y: 0 }))
    const withTail = [...letter, { x: 104, y: 0 }, { x: 108, y: 0 }]
    const plain = alignFreehand([letter], [{ x: 0, y: 0 }, { x: 100, y: 0 }])[0]
    const tailed = alignFreehand([withTail], [{ x: 0, y: 0 }, { x: 100, y: 0 }])[0]
    expect(Math.abs(tailed[50].x - plain[50].x)).toBeLessThan(4) // an untrimmed box would be off by 4.6
  })
})

describe('dropStrayInk', () => {
  const letter = Array.from({ length: 50 }, (_, i) => ({ x: i * 5, y: 0 }))
  it('leaves out a tap or flick much shorter than the letter', () => {
    const tap = [{ x: 500, y: 90 }, { x: 502, y: 91 }]
    expect(dropStrayInk([letter, tap])).toEqual([letter])
  })
  it('keeps a single stroke, however short', () => {
    const dot = [{ x: 0, y: 0 }, { x: 2, y: 2 }]
    expect(dropStrayInk([dot])).toEqual([dot])
  })
  it('keeps a second stroke that is part of the letter', () => {
    const half = letter.slice(0, 25)
    expect(dropStrayInk([letter, half])).toHaveLength(2)
  })
})

describe('a letter with a dot or a cross, written from memory', () => {
  const level = getLevel('i-memoria')
  const target = buildLevelTarget(level)
  const body = reportAt(wobblyFiveYearOldLine(target.routes[0].polyline), [16.7])
  const dot = reportAt(wobblyFiveYearOldLine(target.routes[1].polyline), [16.7])

  it('keeps the dot: a short stroke is part of the letter here, not a flick of the pen', () => {
    expect(evaluateLevel([body, dot], target, 'touch').approved).toBe(true)
  })

  it('is written anywhere on the page, the dot kept in place against the body', () => {
    const shift = (stroke: typeof body) => stroke.map((p) => ({ ...p, x: p.x + 40, y: p.y + 25 }))
    expect(evaluateLevel([shift(body), shift(dot)], target, 'touch').approved).toBe(true)
  })

  it('does not pass with the body alone', () => {
    expect(evaluateLevel([body], target, 'touch').approved).toBe(false)
  })

  it('aligns to the strokes of a model as well as to one line', () => {
    const model = target.routes.map((r) => r.polyline)
    const aligned = alignFreehand([body, dot], model)
    expect(aligned).toHaveLength(2)
  })
})

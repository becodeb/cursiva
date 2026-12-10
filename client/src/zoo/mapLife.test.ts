import { describe, expect, it } from 'vitest'
import { NOTEBOOK_ANIMAL_IDS } from './notebook'
import { ANIMAL_LIFE, CYCLE_SECONDS, joyHop, KEEPSAKE_CLEARANCE, layLine, LIFE_SECONDS, lifePose, marksClearOfLines, MAX_MOVING, movingAt, pointAlong } from './mapLife'
import type { TracedLine } from './tracedLine'

const BOX = { x: 400, y: 200, width: 80, height: 70 }
const LINE: TracedLine = { levelId: 'duck-trail4', w: 1, h: 0.3, strokes: [[[0, 0.1], [0.3, 0.3], [0.6, 0], [1, 0.2]]] }

describe('who moves', () => {
  it('never moves more than a few at once, and everyone gets a turn', () => {
    const seen = new Set<string>()
    for (let clock = 0; clock < CYCLE_SECONDS * 20; clock += 0.5) {
      const moving = movingAt(clock, NOTEBOOK_ANIMAL_IDS)
      expect(moving.length).toBeLessThanOrEqual(MAX_MOVING)
      for (const { id } of moving) seen.add(id)
    }
    expect(seen).toEqual(new Set(NOTEBOOK_ANIMAL_IDS))
  })

  it('rests between turns, and an empty map has nobody moving', () => {
    expect(movingAt(LIFE_SECONDS + 0.5, NOTEBOOK_ANIMAL_IDS)).toEqual([])
    expect(movingAt(1, [])).toEqual([])
  })
})

describe('what each one does', () => {
  it('has something to do for every animal in the zoo', () => {
    for (const id of NOTEBOOK_ANIMAL_IDS) expect(ANIMAL_LIFE[id], id).toBeDefined()
  })

  for (const kind of ['swim', 'fly', 'slither', 'swing', 'leap', 'hop', 'stroll'] as const) {
    it(`${kind}: starts and ends on its own spot, so a turn never jumps`, () => {
      for (const t of [0, LIFE_SECONDS]) {
        const pose = lifePose(kind, t, BOX)
        expect(Math.abs(pose.x), `x at ${t}`).toBeLessThan(0.01)
        expect(Math.abs(pose.y), `y at ${t}`).toBeLessThan(0.01)
      }
      const moves = [1, 2, 3, 4, 5].some((t) => {
        const p = lifePose(kind, t, BOX)
        return Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.tilt) > 2
      })
      expect(moves).toBe(true)
    })
  }

  it('goes along the child\'s line when there is one, and home from it', () => {
    const route = layLine(LINE, BOX)
    expect(Math.abs(lifePose('swim', 0, BOX, route).x)).toBeLessThan(0.01)
    expect(Math.abs(lifePose('swim', LIFE_SECONDS, BOX, route).x)).toBeLessThan(0.01)
    const middle = lifePose('swim', LIFE_SECONDS / 2, BOX, route)
    const end = route[0][route[0].length - 1]
    expect(BOX.x + BOX.width / 2 + middle.x).toBeCloseTo(end[0], 3)
    expect(BOX.y + BOX.height + middle.y).toBeCloseTo(end[1], 3)
  })
})

describe('the keepsake line', () => {
  it('keeps the child\'s proportions and stays near the animal', () => {
    const [stroke] = layLine(LINE, BOX)
    const xs = stroke.map((p) => p[0])
    const ys = stroke.map((p) => p[1])
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(BOX.width * 1.15 + 0.01)
    expect((Math.max(...ys) - Math.min(...ys)) / (Math.max(...xs) - Math.min(...xs))).toBeCloseTo(0.3, 5)
    expect(Math.abs((Math.max(...xs) + Math.min(...xs)) / 2 - (BOX.x + BOX.width / 2))).toBeLessThan(0.01)
  })

  it('walks a line end to end', () => {
    const strokes = [[[0, 0], [10, 0]], [[10, 10], [20, 10]]] as const
    expect(pointAlong(strokes, 0)).toEqual([0, 0])
    expect(pointAlong(strokes, 1)).toEqual([20, 10])
  })
})

describe('a hop of joy', () => {
  it('goes up and lands', () => {
    expect(joyHop(0, 1, 20)).toBe(0)
    expect(joyHop(1, 1, 20)).toBe(0)
    expect(joyHop(0.25, 1, 20)).toBeCloseTo(-20, 5)
  })
})

describe('footprints and the keepsake line', () => {
  const line = [[[100, 100], [200, 100]]] as const
  const mark = (x: number, y: number) => ({ x, y, angle: 0 })

  it('drops the prints that would sit on the child\'s line, near its ends too', () => {
    const marks = [mark(150, 100), mark(150, 100 + KEEPSAKE_CLEARANCE - 2), mark(90, 100), mark(215, 100)]
    expect(marksClearOfLines(marks, line)).toEqual([])
  })

  it('keeps every print that is clear of it, in order', () => {
    const marks = [mark(150, 100 + KEEPSAKE_CLEARANCE + 2), mark(100 - KEEPSAKE_CLEARANCE - 2, 100), mark(400, 400)]
    expect(marksClearOfLines(marks, line)).toEqual(marks)
  })

  it('treats a one-point line as a point and an empty list as nothing to avoid', () => {
    expect(marksClearOfLines([mark(10, 10), mark(60, 60)], [[[10, 10]]])).toEqual([mark(60, 60)])
    const marks = [mark(1, 1)]
    expect(marksClearOfLines(marks, [])).toBe(marks)
  })
})

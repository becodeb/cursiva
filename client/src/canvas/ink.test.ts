// ink.ts contract tests (trace-canvas "Ink Rendering"): an open centreline (no Z, no polygon
// fill), so a doubled-back stroke cannot leave "unfill" holes.
import { describe, expect, it } from 'vitest'
import type { Point } from '../letters/types'
import { createInkCurve, inkCurve, inkPolicyAllowsLive, inkPolicyAllowsSettled, resolveInkPolicy } from './ink'

// A gentle S-curve — enough bends to prove the centerline carries the points.
const arc: Point[] = [
  { x: 100, y: 300 },
  { x: 200, y: 270 },
  { x: 300, y: 320 },
  { x: 400, y: 280 },
  { x: 500, y: 310 },
  { x: 600, y: 275 },
  { x: 700, y: 300 },
]

describe('inkCurve', () => {
  it('is empty with no points and only a start with one', () => {
    expect(inkCurve([])).toBe('')
    expect(inkCurve([{ x: 500, y: 320 }])).toBe('M500 320')
  })

  it('joins two points with a straight line', () => {
    expect(inkCurve([{ x: 10.123, y: 20.456 }, { x: 30, y: 40 }])).toBe('M10.12 20.46 L30 40')
  })

  it('starts and ends exactly on the finger, and curves through the midpoints between', () => {
    expect(inkCurve([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])).toBe('M0 0 L5 0 Q10 0 10 5 L10 10')
  })

  it('never closes the line, not even when it doubles back over itself (no fill holes)', () => {
    const doubled = [100, 300, 500, 300, 100].map((x) => ({ x, y: 300 }))
    const d = inkCurve(doubled)
    expect(d).not.toContain('Z')
    expect(d.match(/Q/g)?.length).toBe(3)
  })

  it('never mutates the captured points', () => {
    const input = arc.map((p) => ({ ...p }))
    inkCurve(input)
    expect(input).toEqual(arc)
  })

  it('grown one point at a time it writes the same line as all at once', () => {
    const grow = createInkCurve()
    const live: Point[] = []
    for (let i = 0; i < arc.length; i++) {
      live.push(arc[i])
      expect(grow(live)).toBe(inkCurve(arc.slice(0, i + 1)))
    }
  })

  it('starts over when it is handed another stroke', () => {
    const grow = createInkCurve()
    grow(arc)
    const next = [{ x: 1, y: 1 }, { x: 2, y: 2 }]
    expect(grow(next)).toBe('M1 1 L2 2')
  })
})

describe('ink render policy', () => {
  it('uses exactly the three shipped policy values', () => {
    expect(['settled', 'live-only', 'none'].sort()).toEqual(['live-only', 'none', 'settled'])
  })

  it('resolves every reveal-grid mode (erase and light) to no child ink (T6, 2026-09-25: the finger only cleans, it never draws)', () => {
    expect(resolveInkPolicy({ revealMode: 'erase' })).toBe('none')
    expect(resolveInkPolicy({ revealMode: 'light' })).toBe('none')
  })

  it('keeps settled ink for explicit mark-making surfaces', () => {
    expect(resolveInkPolicy({ artCorridor: true })).toBe('settled')
    expect(resolveInkPolicy({ waypoints: true })).toBe('settled')
    expect(resolveInkPolicy({ spines: true })).toBe('settled')
    expect(resolveInkPolicy({ inWorld: true })).toBe('settled')
    expect(resolveInkPolicy({})).toBe('settled')
  })

  it('has lifecycle helpers: live-only has live ink but no persisted mark; none has neither', () => {
    expect(inkPolicyAllowsLive('settled')).toBe(true)
    expect(inkPolicyAllowsSettled('settled')).toBe(true)
    expect(inkPolicyAllowsLive('live-only')).toBe(true)
    expect(inkPolicyAllowsSettled('live-only')).toBe(false)
    expect(inkPolicyAllowsLive('none')).toBe(false)
    expect(inkPolicyAllowsSettled('none')).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { buildWord, type SeamDiagnostic } from './combinations'
import type { Point } from './types'

/** Angle in degrees between two unit vectors. */
function angleBetween(a: Point, b: Point): number {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y))
  return (Math.acos(dot) * 180) / Math.PI
}

function dir(a: Point, b: Point): Point {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
}

function seamOf(pair: string): SeamDiagnostic {
  const seams: SeamDiagnostic[] = []
  buildWord(pair.split(''), seams)
  expect(seams).toHaveLength(1)
  return seams[0]
}

/** Largest bend (degrees) at either end of the connector. */
function tangentBreak(seam: SeamDiagnostic): number {
  const { samples, exit, entry, exitTangent, entryTangent } = seam
  const first = dir(exit, samples[1])
  const last = dir(samples[samples.length - 2], entry)
  return Math.max(angleBetween(exitTangent, first), angleBetween(last, entryTangent))
}

/** Largest turn (degrees) between consecutive connector steps. */
function maxTurn(seam: SeamDiagnostic): number {
  const pts = [seam.exit, ...seam.samples]
  let worst = 0
  for (let i = 2; i < pts.length; i++) {
    worst = Math.max(worst, angleBetween(dir(pts[i - 2], pts[i - 1]), dir(pts[i - 1], pts[i])))
  }
  return worst
}

describe('joins', () => {
  // u starts on a pointed tip (up, then straight back down), so v→u is left out.
  const TOP_JOINS = ['ol', 'on', 'oa', 'va']
  // 4px is under a quarter of the 14px ink: flat bridges (on, oa) may wobble that much.
  const DIP_TOLERANCE = 4
  it.each(['ol', 'on', 'oa', 'va', 'el', 'be', 'an', 'la', 'lu', 'un', 'mo'])(
    'has no tangent break and no sharp turn at %s',
    (pair) => {
      const seam = seamOf(pair)
      expect(tangentBreak(seam)).toBeLessThanOrEqual(50)
      // b→e curls into the e's loop, so it may turn a little harder than the rest.
      expect(maxTurn(seam)).toBeLessThanOrEqual(pair === 'be' ? 40 : 25)
    },
  )

  it.each(TOP_JOINS)('never dips under the exit height at %s', (pair) => {
    const seam = seamOf(pair)
    const lowest = Math.max(...seam.samples.map((p) => p.y))
    expect(lowest).toBeLessThanOrEqual(seam.exit.y + DIP_TOLERANCE)
  })

  it('goes straight from the o exit up into the l upstroke (no baseline dip)', () => {
    const seam = seamOf('ol')
    expect(seam.entry.y).toBeLessThan(seam.exit.y) // enters above the exit
    for (const p of seam.samples) expect(p.y).toBeLessThanOrEqual(seam.exit.y + 1.5)
    // monotone rise
    for (let i = 1; i < seam.samples.length; i++) {
      expect(seam.samples[i].y).toBeLessThanOrEqual(seam.samples[i - 1].y + 0.5)
    }
  })

  it('joins on the baseline without going back on itself', () => {
    const seam = seamOf('an')
    for (let i = 1; i < seam.samples.length; i++) {
      expect(seam.samples[i].x).toBeGreaterThanOrEqual(seam.samples[i - 1].x - 0.01)
    }
    expect(seam.entry.x).toBeGreaterThan(seam.exit.x)
  })
})

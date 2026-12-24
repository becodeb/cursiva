// The real t, i and p of the box by the pond (tramo 1): their glyphs through the pipeline
// and the words they build. Apart from wordBuilding.test.ts, which swaps synthetic t and i
// into the registry.
import { describe, expect, it } from 'vitest'
import { LETTER_REGISTRY } from './registry'
import { buildWord } from './combinations'
import { flattenPathD } from './svgLetter'
import type { Point } from './types'

describe('the real t, i and p (tramo 1)', () => {
  const lastPoint = (d: string): Point => {
    const pts = flattenPathD(d).points
    return pts[pts.length - 1]
  }
  const firstPoint = (d: string): Point => flattenPathD(d).points[0]

  it('t and i are a body and one pen-lift stroke, with no line drawn across the lift', () => {
    for (const ch of 'ti') {
      const { segments, mainEndArc } = LETTER_REGISTRY[ch].pathDefinition
      expect(segments, ch).toHaveLength(2)
      expect(mainEndArc, ch).toBeGreaterThan(0)
      // Each stroke is its own polyline; the second starts where the dot or cross is, far from the body's exit.
      const [body, lift] = segments!
      expect(Math.hypot(firstPoint(lift).x - lastPoint(body).x, firstPoint(lift).y - lastPoint(body).y), ch).toBeGreaterThan(60)
      // Stroke by stroke there are no samples between the body and the lift: the cross is short.
      const liftPts = flattenPathD(lift).points
      let length = 0
      for (let k = 1; k < liftPts.length; k++) length += Math.hypot(liftPts[k].x - liftPts[k - 1].x, liftPts[k].y - liftPts[k - 1].y)
      expect(length, ch).toBeLessThan(140)
    }
  })

  it('the t reaches three quarters of an ascender and the i keeps the height of an x-height letter, dot above', () => {
    const top = (ch: string, which: number): number => Math.min(...flattenPathD(LETTER_REGISTRY[ch].pathDefinition.segments![which]).points.map((p) => p.y))
    expect(top('t', 0)).toBeCloseTo(240, 0)
    // The body of the i is as tall as a u (middle line to baseline), whatever its dot adds.
    expect(top('i', 0)).toBeCloseTo(300, 0)
    expect(top('i', 1)).toBeLessThan(290)
  })

  it('no checkpoint hangs in the air between the body and its dot or cross', () => {
    for (const ch of 'tijq') {
      const { checkpoints, segments } = LETTER_REGISTRY[ch].pathDefinition
      const ink = segments!.flatMap((d) => flattenPathD(d).points)
      for (const cp of checkpoints) {
        expect(Math.min(...ink.map((p) => Math.hypot(p.x - cp.x, p.y - cp.y))), `${ch} ${cp.name}`).toBeLessThan(5)
      }
      expect(checkpoints.map((cp) => cp.order)).toEqual(checkpoints.map((_, i) => i + 1))
    }
  })

  it('q goes down and out in one stroke, and its short bar under the line comes after', () => {
    const { segments } = LETTER_REGISTRY.q.pathDefinition
    expect(segments).toHaveLength(2)
    const [body, bar] = segments!.map((d) => flattenPathD(d).points)
    expect(Math.max(...body.map((p) => p.y))).toBeCloseTo(540, 0)
    expect(Math.abs(lastPoint(segments![0]).y - 420)).toBeLessThan(1)
    expect(Math.min(...bar.map((p) => p.y))).toBeGreaterThan(450)
    expect(buildWord(['q', 'u', 'e']).pathDefinition.segments).toHaveLength(2)
  })

  it('p has no pen lift and goes down to the descender line', () => {
    expect(LETTER_REGISTRY.p.pathDefinition.segments).toBeUndefined()
    const ys = flattenPathD(LETTER_REGISTRY.p.pathDefinition.d).points.map((p) => p.y)
    expect(Math.max(...ys)).toBeCloseTo(540, 0)
  })

  it('a word with t or i is its joined stroke, then each cross and dot in word order', () => {
    const word = buildWord(['t', 'i'])
    const { segments, mainEndArc } = word.pathDefinition
    expect(segments).toHaveLength(3)
    expect(mainEndArc).toBeGreaterThan(0)
    // The cross of the t, then the dot of the i.
    const topOf = (d: string): number => Math.min(...flattenPathD(d).points.map((p) => p.y))
    expect(topOf(segments![2])).toBeLessThan(topOf(segments![1]))
    for (const stroke of segments!) expect(stroke.match(/M/g)).toHaveLength(1)
    // `d` stays the single-M polyline it always was.
    expect(word.pathDefinition.d.match(/M/g)).toHaveLength(1)
    // No pen lift, no segments.
    expect(buildWord(['m', 'a']).pathDefinition.segments).toBeUndefined()
    expect(buildWord(['p', 'a', 'n']).pathDefinition.segments).toBeUndefined()
    expect(buildWord(['p', 'a', 't', 'o']).pathDefinition.segments).toHaveLength(2)
  })
})

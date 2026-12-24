// The accented vowels and the ñ (`letters/accents.ts`), and a word whose `x` lifts the pen.
import { describe, expect, it } from 'vitest'
import { ACCENT_BASE, baseCharOf } from './anchors'
import { buildWord } from './combinations'
import { LETTER_REGISTRY } from './registry'
import { flattenPathD } from './svgLetter'
import type { LetterConfig, Point } from './types'

const strokes = (letter: LetterConfig): readonly string[] => letter.pathDefinition.segments ?? [letter.pathDefinition.d]

/** How far `p` is from the nearest piece of the line. */
function distanceTo(line: readonly Point[], p: Point): number {
  return Math.min(
    ...line.slice(1).map((b, i) => {
      const a = line[i]
      const [dx, dy] = [b.x - a.x, b.y - a.y]
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
    }),
  )
}

/** The same line, however finely each one was sampled. */
function expectSameLine(a: string, b: string, label: string): void {
  const [pa, pb] = [flattenPathD(a).points, flattenPathD(b).points]
  for (const p of pa) expect(distanceTo(pb, p), label).toBeLessThan(1)
  for (const at of [0, -1]) {
    const [p, q] = [pa.at(at)!, pb.at(at)!]
    expect(Math.hypot(p.x - q.x, p.y - q.y), label).toBeLessThan(1)
  }
}

describe('accented letters', () => {
  it('are the plain letter body plus one mark above it', () => {
    for (const [char, base] of Object.entries(ACCENT_BASE)) {
      const segments = LETTER_REGISTRY[char].pathDefinition.segments!
      expect(segments, char).toHaveLength(2)
      const plain = LETTER_REGISTRY[base].pathDefinition
      expectSameLine(segments[0], plain.segments?.[0] ?? plain.d, char)
      const markBottom = Math.max(...flattenPathD(segments[1]).points.map((p) => p.y))
      expect(markBottom, char).toBeLessThan(300)
      expect(baseCharOf(char)).toBe(base)
    }
  })

  it('join in a word like the plain letter, with the mark left for the end', () => {
    const accented = strokes(buildWord(['p', 'a', 'p', 'á']))
    const plain = strokes(buildWord(['p', 'a', 'p', 'a']))
    expect(plain).toHaveLength(1)
    expect(accented).toHaveLength(2)
    expectSameLine(accented[0], plain[0], 'papá')
  })
})

describe('a word with an x', () => {
  it('lifts the pen inside the x and never draws the jump', () => {
    const word = buildWord([...'taxi'])
    const parts = strokes(word)
    // The body up to the x, the second line of the x with the rest, the cross of the t, the dot.
    expect(parts).toHaveLength(4)
    for (const part of parts) {
      const points = flattenPathD(part).points
      for (let i = 1; i < points.length; i++) {
        expect(Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)).toBeLessThan(60)
      }
    }
  })
})

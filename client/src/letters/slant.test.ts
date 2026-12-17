import { describe, expect, it } from 'vitest'
import { LETTER_REGISTRY } from './registry'
import { flattenPathD } from './svgLetter'
import { MAX_SLANT_DEG, deskewPoints, deskewShearFor, measureSlantDeg } from './slant'

describe('deskew maths', () => {
  it('shears a leaning stroke upright and leaves upright strokes alone', () => {
    const lean = [
      { x: 100, y: 400 },
      { x: 160, y: 300 }, // top is 60 right of bottom over 100: ~31 deg
    ]
    // stroke runs bottom-to-top; measure looks at downstrokes, so reverse it
    const down = [...lean].reverse()
    expect(measureSlantDeg(down)).toBeGreaterThan(25)
    const k = deskewShearFor(down)
    expect(k).toBeGreaterThan(0.3)
    expect(measureSlantDeg(deskewPoints(down, k))).toBeLessThan(11)
    const upright = [
      { x: 100, y: 300 },
      { x: 100, y: 400 },
    ]
    expect(deskewShearFor(upright)).toBe(0)
  })
})

describe('glyph slant', () => {
  it('keeps every downstroke within the upright bound', () => {
    for (const [char, cfg] of Object.entries(LETTER_REGISTRY)) {
      if (char === 'x') continue // X has no downstroke lean: its diagonals cross
      const slant = measureSlantDeg(flattenPathD(cfg.pathDefinition.d).points)
      expect(slant, `slant of ${char}`).toBeLessThanOrEqual(MAX_SLANT_DEG)
    }
  })

  it('leans the taught letters a gentle school-cursive amount, never backwards', () => {
    for (const char of 'mnuoalebhkfd') {
      const slant = measureSlantDeg(flattenPathD(LETTER_REGISTRY[char].pathDefinition.d).points)
      expect(slant, `slant of ${char}`).toBeGreaterThanOrEqual(0)
      expect(slant, `slant of ${char}`).toBeLessThanOrEqual(MAX_SLANT_DEG)
    }
  })
})

describe('e loop', () => {
  it('is wide enough for a 46px corridor on both strands', () => {
    // Horizontal span of the e's closed loop, measured at the height of its widest
    // pair of strands: the two crossings of a horizontal scan line through the loop.
    const pts = flattenPathD(LETTER_REGISTRY.e.pathDefinition.d).points
    let widest = 0
    for (let y = 310; y <= 380; y += 2) {
      const xs: number[] = []
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        if ((a.y - y) * (b.y - y) < 0) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x))
      }
      if (xs.length >= 2) widest = Math.max(widest, Math.max(...xs) - Math.min(...xs))
    }
    expect(widest).toBeGreaterThanOrEqual(60) // 46 corridor + 14 ink clear of each other
  })
})


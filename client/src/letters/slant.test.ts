import { describe, expect, it } from 'vitest'
import { ACCENT_BASE } from './anchors'
import { LETTER_REGISTRY } from './registry'
import { flattenPathD } from './svgLetter'
import { MAX_SLANT_DEG, TARGET_SLANT_DEG, deskewPoints, deskewShearFor, measureSlantDeg } from './slant'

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
      // An accent mark leans on purpose: what has to stand upright is the letter under it.
      const written = char in ACCENT_BASE ? cfg.pathDefinition.segments![0] : cfg.pathDefinition.d
      const slant = measureSlantDeg(flattenPathD(written).points)
      expect(slant, `slant of ${char}`).toBeLessThanOrEqual(MAX_SLANT_DEG)
    }
  })

  it('leans the taught letters a gentle school-cursive amount, never backwards', () => {
    for (const char of 'mnuoalebhkfd') {
      const slant = measureSlantDeg(flattenPathD(LETTER_REGISTRY[char].pathDefinition.d).points)
      // The rounded shoulders and feet pull the mean down, so an n sits near zero;
      // the stems themselves are checked below.
      expect(slant, `slant of ${char}`).toBeGreaterThanOrEqual(-2)
      expect(slant, `slant of ${char}`).toBeLessThanOrEqual(MAX_SLANT_DEG)
    }
  })

  it('gives every straight stem the same lean, so letters stand parallel in a word', () => {
    for (const char of 'abdfghijklmnpqrtuwy') {
      const pts = flattenPathD(LETTER_REGISTRY[char].pathDefinition.d).points
      // The longest straight way down is the stem.
      let stem = { length: 0, lean: 0 }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 4; j < pts.length && pts[j].y > pts[j - 1].y; j++) {
          const length = Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y)
          const off = (p: { x: number; y: number }) =>
            Math.abs((pts[j].x - pts[i].x) * (p.y - pts[i].y) - (pts[j].y - pts[i].y) * (p.x - pts[i].x)) / length
          if (pts.slice(i, j).some((p) => off(p) > 0.3)) break
          if (length > stem.length) stem = { length, lean: (Math.atan2(pts[i].x - pts[j].x, pts[j].y - pts[i].y) * 180) / Math.PI }
        }
      }
      expect(stem.length, `stem of ${char}`).toBeGreaterThan(30)
      expect(Math.abs(stem.lean - TARGET_SLANT_DEG), `stem lean of ${char}`).toBeLessThan(1.5)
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


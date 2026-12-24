// useTraceInput normalization (trace-canvas "Correct normalization", T3.4):
// the browser owns `getScreenCTM().inverse()`; the affine application is
// pure and asserted against hand-computed values. Pointer-state behaviors
// (primary-only, cancel discards) run in the browser runtime harness.
import { describe, expect, it } from 'vitest'
import { PALM_AFTER_PEN_MS, canvasPoint, pointerClaim, sampleTime } from './useTraceInput'

describe('canvasPoint (inverse screen CTM affine map)', () => {
  it('maps through a uniform scale + translation (the common SVG CSS case)', () => {
    // viewBox 1000×600 shown at 500×300 CSS px, offset (10,20):
    //   CTM = scale(0.5) + translate(10,20)  →  inverse = a=2 b=0 c=0 d=2 e=-20 f=-40
    const p = canvasPoint(100, 80, 2, 0, 0, 2, -20, -40)
    expect(p.x).toBeCloseTo(180, 10) // (100 − 10) / 0.5
    expect(p.y).toBeCloseTo(120, 10) // (80 − 20) / 0.5
  })

  it('maps through a non-uniform, rotated inverse CTM', () => {
    // x' = 2x + 1y + 10 ; y' = 0.5x + 3y + 20
    const p = canvasPoint(30, 40, 2, 0.5, 1, 3, 10, 20)
    expect(p.x).toBeCloseTo(110, 10)
    expect(p.y).toBeCloseTo(155, 10)
  })

  it('spec: visible canvas points resolve inside 0..1000 × 0..600', () => {
    // 1000×600 viewBox at 300×180 CSS px (scale 0.3), offset (20,40):
    //   inverse = a=10/3 d=10/3 e=−20/0.3 f=−40/0.3
    const a = 10 / 3
    const e = -20 / 0.3
    const f = -40 / 0.3
    const corner = canvasPoint(20, 40, a, 0, 0, a, e, f) // top-left screen corner
    expect(corner.x).toBeCloseTo(0, 6)
    expect(corner.y).toBeCloseTo(0, 6)
    const center = canvasPoint(170, 130, a, 0, 0, a, e, f)
    expect(center.x).toBeCloseTo(500, 6) // (170−20)/0.3
    expect(center.y).toBeCloseTo(300, 6) // (130−40)/0.3
    expect(center.x).toBeGreaterThanOrEqual(0)
    expect(center.x).toBeLessThanOrEqual(1000)
    expect(center.y).toBeGreaterThanOrEqual(0)
    expect(center.y).toBeLessThanOrEqual(600)
  })
})

describe('pointerClaim (whose hand is writing)', () => {
  const restingTouch = { pointerType: 'touch', resting: true }
  const writingTouch = { pointerType: 'touch', resting: false }
  const pen = { pointerType: 'pen', resting: false }
  const noPen = Infinity

  it('starts with whatever lands first', () => {
    for (const type of ['touch', 'pen', 'mouse']) expect(pointerClaim(type, null, noPen)).toBe('start')
  })

  it('gives the sheet to the pen even when a palm landed before it', () => {
    expect(pointerClaim('pen', restingTouch, 0)).toBe('start')
    expect(pointerClaim('pen', writingTouch, 0)).toBe('start')
  })

  it('ignores touches while the pen is in use and for a moment after', () => {
    expect(pointerClaim('touch', pen, 5)).toBe('ignore')
    expect(pointerClaim('touch', null, PALM_AFTER_PEN_MS - 1)).toBe('ignore')
    expect(pointerClaim('touch', null, PALM_AFTER_PEN_MS)).toBe('start')
  })

  it('keeps an eye on a second finger only while the first one rests', () => {
    expect(pointerClaim('touch', restingTouch, noPen)).toBe('watch')
    expect(pointerClaim('touch', writingTouch, noPen)).toBe('ignore')
  })
})

describe('sampleTime', () => {
  it('uses the sample own time when it is on the page clock', () => {
    expect(sampleTime(990, 1000)).toBe(990)
  })

  it('falls back to now for an epoch, a missing or a stale stamp', () => {
    expect(sampleTime(1.7e12, 1000)).toBe(1000)
    expect(sampleTime(undefined, 1000)).toBe(1000)
    expect(sampleTime(0, 1000)).toBe(1000)
    expect(sampleTime(10, 5000)).toBe(5000)
  })
})

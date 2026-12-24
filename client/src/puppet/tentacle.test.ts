import { describe, expect, it } from 'vitest'
import { armMayShow, armRootOf, bodyArmRoot, bodyArmWidth, clientRectToUnits, cueSeconds, cueTipAt, demoTipAt, REACH_SECONDS, tentacleOutline, tentacleSpine, type TentacleCue } from './tentacle'
import type { Vec } from './geometry'

const ROOT: Vec = [100, 100]

describe('tentacleSpine', () => {
  it('runs from his body to exactly the tip', () => {
    const spine = tentacleSpine(ROOT, [400, 300])
    expect(spine[0]).toEqual(ROOT)
    expect(spine[spine.length - 1][0]).toBeCloseTo(400, 6)
    expect(spine[spine.length - 1][1]).toBeCloseTo(300, 6)
  })

  it('bows: it is an arm, not a ruler', () => {
    const spine = tentacleSpine(ROOT, [500, 100])
    expect(Math.max(...spine.map((p) => p[1]))).toBeGreaterThan(130)
  })
})

describe('tentacleOutline', () => {
  it('survives a tip on top of its root', () => {
    expect(tentacleOutline(ROOT, ROOT)).not.toContain('NaN')
  })
})

describe('armRootOf', () => {
  const box = { x: 100, y: 100, width: 100, height: 100 }

  it('comes out of the side facing what it reaches for', () => {
    expect(armRootOf(box, { x: 900, y: 0 })[0]).toBeGreaterThan(150)
    expect(armRootOf(box, { x: 0, y: 0 })[0]).toBeLessThan(150)
  })
})

describe('cueTipAt', () => {
  const slide: TentacleCue = { visual: 'hand', from: [200, 200], to: [300, 200] }

  it('reaches out, then slides once and stays', () => {
    expect(cueTipAt(slide, ROOT, 0)).toEqual(ROOT)
    expect(cueTipAt(slide, ROOT, REACH_SECONDS)[0]).toBeCloseTo(200, 5)
    expect(cueTipAt(slide, ROOT, 60)).toEqual([300, 200])
  })

  it('a wipe passes there and back and ends where it began', () => {
    const wipe: TentacleCue = { visual: 'wipe', from: [200, 200], to: [300, 200] }
    const xs = Array.from({ length: 60 }, (_, i) => cueTipAt(wipe, ROOT, REACH_SECONDS + (i / 59) * 2.4)[0])
    expect(Math.max(...xs)).toBeGreaterThan(295)
    expect(xs[xs.length - 1]).toBeCloseTo(200, 3)
  })

  it('a point goes straight to the spot and nods at it, never leaving it sideways', () => {
    const point: TentacleCue = { visual: 'point', from: [90, 460], to: [90, 460] }
    for (let t = REACH_SECONDS; t < 2; t += 0.1) {
      const tip = cueTipAt(point, ROOT, t)
      expect(tip[0]).toBe(90)
      expect(460 - tip[1]).toBeLessThanOrEqual(7)
    }
  })
})

describe('demoTipAt: the tip is the pen', () => {
  const demos = [
    { delay: 0, duration: 1 },
    { delay: 2, duration: 1 },
  ]
  // Stroke i runs horizontally at height 100 * i.
  const sample = (i: number, f: number): Vec => [f * 100, i * 100]

  it('follows each stroke at the stroke own pace', () => {
    expect(demoTipAt(demos, sample, 0.5)).toEqual([50, 0])
    expect(demoTipAt(demos, sample, 2.25)).toEqual([25, 100])
  })

  it('lifts across the gap between strokes', () => {
    const tip = demoTipAt(demos, sample, 1.5)
    expect(tip[0]).toBeCloseTo(50, 5)
    expect(tip[1]).toBeCloseTo(50, 5)
  })

  it('stays at the end once finished, the reduced-motion resting place too', () => {
    expect(demoTipAt(demos, sample, Infinity)).toEqual([100, 100])
  })
})

describe('the arm on the sheet', () => {
  it('is thin: it never covers the corridor it reaches across', () => {
    const points = tentacleOutline([100, 500], [800, 200]).match(/-?\d+\.\d+ -?\d+\.\d+/g)!.map((p) => p.split(' ').map(Number))
    const spine = tentacleSpine([100, 500], [800, 200])
    const widest = Math.max(...points.map((p) => Math.min(...spine.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))))
    expect(widest).toBeLessThanOrEqual(8)
  })

  it('is curved: it bows well off the straight line between its ends', () => {
    const spine = tentacleSpine([0, 0], [600, 0])
    const middle = spine[Math.floor(spine.length / 2)]
    expect(Math.abs(middle[1])).toBeGreaterThan(80)
  })
})

describe('the arm grows out of the body on the notebook page', () => {
  const box = { x: 100, y: 400, width: 200, height: 200 }
  it('starts on the side facing the target, level with the upper arm and below the face', () => {
    const right = bodyArmRoot(box, { x: 900, y: 300 })
    const left = bodyArmRoot(box, { x: -50, y: 300 })
    expect(right[0]).toBeGreaterThan(box.x + box.width / 2)
    expect(left[0]).toBeLessThan(box.x + box.width / 2)
    expect(right[1]).toBeGreaterThan(box.y + box.height * 0.4)
  })
  it('is as thick as his arms', () => {
    expect(bodyArmWidth(box)).toBeCloseTo(12)
  })
  it('converts a client rect to viewBox units', () => {
    const ctm = { a: 2, d: 2, e: 10, f: 20 } as DOMMatrix
    expect(clientRectToUnits({ left: 110, top: 220, width: 40, height: 60 } as DOMRect, ctm)).toEqual({ x: 50, y: 100, width: 20, height: 30 })
  })
})

describe('armMayShow (a bare arm never floats on a dark sheet)', () => {
  it('shows on a lit sheet, attached or not', () => {
    expect(armMayShow({ dark: false, attached: false })).toBe(true)
    expect(armMayShow({ dark: false, attached: true })).toBe(true)
  })

  it('never shows on a dark sheet, where its body is in the dark too', () => {
    expect(armMayShow({ dark: true, attached: false })).toBe(false)
    expect(armMayShow({ dark: true, attached: true })).toBe(false)
  })
})

describe('cueSeconds', () => {
  it('is the reach in plus the pass', () => {
    expect(cueSeconds('torch')).toBeCloseTo(REACH_SECONDS + 2.4, 6)
    expect(cueSeconds('point')).toBeLessThan(cueSeconds('torch'))
  })
})

describe('a long reach', () => {
  it('does not hang far below both of its ends', () => {
    const spine = tentacleSpine([900, 550], [100, 500])
    expect(Math.max(...spine.map((p) => p[1]))).toBeLessThan(550 + 80)
  })
})

// The scenery behind the deduction never grows out of Pulpito: every case's scene, at
// every viewport the screen is built for, has no prop left inside the zone that holds
// him and every line his bubble can say. Node environment, registry data only.
import { describe, expect, it } from 'vitest'
import { DETECTIVE_CASES } from '../detective/cases'
import { clearScene, screenRectToScene, SCENE_H, SCENE_W } from '../puppet/scene/engine'
import { sceneFor } from '../puppet/scene/Scene'
import { backdropFor } from '../zoo/backdrops'
import { deductionPulpitoZone } from './Deduction'

const VIEWPORTS = [
  { w: 1024, h: 768 },
  { w: 800, h: 1280 },
  { w: 844, h: 390 },
]

describe('the deduction scenery keeps clear of the speaker', () => {
  for (const kase of DETECTIVE_CASES) {
    const backdrop = backdropFor(kase.trailIds[0])
    for (const viewport of VIEWPORTS) {
      it(`${kase.id} at ${viewport.w}x${viewport.h}`, () => {
        if (!backdrop) return
        const scene = sceneFor(backdrop.art)
        if (!scene) return
        const zone = screenRectToScene(deductionPulpitoZone(kase, viewport), viewport)
        const cleared = clearScene(scene, zone)
        for (const layer of cleared.layers) {
          for (const piece of layer.pieces) {
            if (piece.right - piece.left > SCENE_W * 0.3) continue
            const inside = piece.right >= zone.x && piece.left <= zone.x + zone.w && piece.bottom >= zone.y && piece.top <= zone.y + zone.h
            expect(inside, `a prop is left in the speaker's zone (${piece.c})`).toBe(false)
          }
        }
        // Only props go: every sheet of the place is still there.
        const sheets = (s: typeof scene) => s.layers.flatMap((l) => l.pieces).filter((p) => p.right - p.left > SCENE_W * 0.3).length
        expect(sheets(cleared)).toBe(sheets(scene))
      })
    }
  }

  it('the lagoon loses the reeds that stood behind him, and the reed bed on the far side stays', () => {
    const lagoon = sceneFor(backdropFor('duck-trail1')!.art)!
    const viewport = { w: 1024, h: 768 }
    const zone = screenRectToScene(deductionPulpitoZone(DETECTIVE_CASES[0], viewport), viewport)
    const cleared = clearScene(lagoon, zone)
    expect(cleared.layers.length).toBeLessThan(lagoon.layers.length)
    expect(cleared.layers.some((l) => l.pieces.some((p) => p.left > SCENE_W * 0.75 && p.bottom > SCENE_H * 0.9))).toBe(true)
  })

  it('returns the very same scene when nothing stands in the zone', () => {
    const lagoon = sceneFor(backdropFor('duck-trail1')!.art)!
    expect(clearScene(lagoon, { x: 900, y: 300, w: 10, h: 10 })).toBe(lagoon)
  })

  it('maps a screen rectangle onto a scene shown to cover its viewport', () => {
    // 1024x768 shows the middle 1333 scene units of the 2000 across, at 0.768 a unit.
    const rect = screenRectToScene({ x: 0, y: 0, w: 1024, h: 768 }, { w: 1024, h: 768 })
    expect(rect.x).toBeCloseTo(333.333, 2)
    expect(rect.w).toBeCloseTo(1333.333, 2)
    expect(rect.h).toBeCloseTo(1000, 5)
  })
})

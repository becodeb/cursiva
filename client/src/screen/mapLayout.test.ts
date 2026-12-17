import { describe, expect, it } from 'vitest'
import { fitContentWithInsets } from '../canvas/TraceCanvas'
import { MAP_STAGE_BOX, PLAZA_CENTRE, SECTORS, type Rect } from '../zoo/sectors'
import { MAP_HUD_RESERVE_PX, MAP_PORTRAIT_MAX_ZOOM, MAP_PORTRAIT_MIN_ZOOM, mapLayout } from './mapLayout'

const PLAZA: Rect = { x: PLAZA_CENTRE.x - 75, y: PLAZA_CENTRE.y - 80, w: 150, h: 160 }
// The ring's box, held inside the stage: the map has nothing to show past its own edge sideways.
const pad = (r: Rect, p = 30): Rect => {
  const x0 = Math.max(0, r.x - p)
  const x1 = Math.min(1000, r.x + r.w + p)
  return { x: x0, y: r.y - p, w: x1 - x0, h: r.h + 2 * p }
}
const HITS = SECTORS.flatMap((s) => (s.hit ? [{ id: s.id, hit: s.hit }] : []))

function portrait(width: number, height: number, focus?: readonly Rect[]) {
  const layout = mapLayout(MAP_STAGE_BOX, width, height, { focus })
  if (layout.mode !== 'portrait') throw new Error(`expected portrait at ${width}x${height}`)
  return layout
}

describe('mapLayout (the map held upright)', () => {
  it('keeps every landscape and squarish screen on the plain overlay, geometry untouched', () => {
    for (const [w, h] of [[1024, 768], [1280, 800], [844, 390], [1920, 1080], [1280, 720], [800, 800], [1366, 1024]]) {
      expect(mapLayout(MAP_STAGE_BOX, w, h, { focus: [PLAZA] })).toEqual({ mode: 'overlay' })
    }
  })

  it('leaves the narrow portrait to the rotate notice', () => {
    expect(mapLayout(MAP_STAGE_BOX, 390, 844)).toEqual({ mode: 'overlay' })
    expect(mapLayout(MAP_STAGE_BOX, 559, 1280)).toEqual({ mode: 'overlay' })
  })

  it('does not lay out before the container is measured', () => {
    expect(mapLayout(MAP_STAGE_BOX, 0, 0)).toEqual({ mode: 'overlay' })
  })

  it('zooms in on a tablet held upright and keeps the window on the container aspect', () => {
    for (const [w, h] of [[800, 1280], [768, 1024], [1024, 1366]]) {
      const { bounds, pxPerUnit } = portrait(w, h, [PLAZA])
      const fit = fitContentWithInsets(MAP_STAGE_BOX, w, h, { top: 0, right: 0, bottom: 0, left: 0 })
      expect(bounds.width / bounds.height).toBeCloseTo(w / h, 5)
      expect(pxPerUnit).toBeCloseTo(w / bounds.width, 5)
      expect(pxPerUnit).toBeGreaterThan(w / MAP_STAGE_BOX.width) // closer than the plain fit
      expect(bounds.width).toBeLessThan(fit.width)
    }
    // With a roomy focus (plaza alone) the zoom is in the 1.5x - 1.9x band.
    const { pxPerUnit } = portrait(800, 1280, [PLAZA])
    const ratio = pxPerUnit / (800 / 1000)
    expect(ratio).toBeGreaterThanOrEqual(MAP_PORTRAIT_MIN_ZOOM)
    expect(ratio).toBeLessThanOrEqual(MAP_PORTRAIT_MAX_ZOOM + 1e-9)
  })

  it('shows the plaza and the highlighted sector fully, for every sector, at every upright size', () => {
    for (const [w, h] of [[800, 1280], [768, 1024], [1024, 1366], [600, 1000]]) {
      for (const { id, hit } of HITS) {
        const focus = [PLAZA, pad(hit)]
        const { bounds, pxPerUnit } = portrait(w, h, focus)
        for (const r of focus) {
          expect(r.x, `${id} ${w}x${h} left`).toBeGreaterThanOrEqual(bounds.x - 1e-6)
          expect(r.x + r.w, `${id} ${w}x${h} right`).toBeLessThanOrEqual(bounds.x + bounds.width + 1e-6)
          // Clear of the HUD at the top, inside the window at the bottom.
          expect((r.y - bounds.y) * pxPerUnit, `${id} ${w}x${h} top`).toBeGreaterThanOrEqual(MAP_HUD_RESERVE_PX - 1e-6)
          expect(r.y + r.h, `${id} ${w}x${h} bottom`).toBeLessThanOrEqual(bounds.y + bounds.height + 1e-6)
        }
      }
    }
  })

  it('never pans past the map edges sideways', () => {
    for (const { hit } of HITS) {
      const { bounds } = portrait(800, 1280, [PLAZA, pad(hit)])
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(1000 + 1e-6)
    }
  })

  it('centres on the plaza when nothing else is highlighted (the finale)', () => {
    const { bounds } = portrait(800, 1280, [PLAZA])
    expect(bounds.x + bounds.width / 2).toBeCloseTo(PLAZA.x + PLAZA.w / 2, 5)
  })

  it('moves the window towards the highlighted sector', () => {
    const left = HITS.find((h) => h.id === 'bosque')!.hit
    const right = HITS.find((h) => h.id === 'estanque')!.hit
    expect(portrait(800, 1280, [PLAZA, pad(left)]).bounds.x).toBeLessThan(portrait(800, 1280, [PLAZA, pad(right)]).bounds.x)
  })

  it('works before any focus is known', () => {
    expect(mapLayout(MAP_STAGE_BOX, 800, 1280).mode).toBe('portrait')
  })
})

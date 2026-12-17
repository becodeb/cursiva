import { describe, expect, it } from 'vitest'
import { placeArt } from '../canvas/placeArt'
import { fitContentWithInsets } from '../canvas/TraceCanvas'
import { ZOO_OCTOPUS_BACKPACK_ART } from '../detective/assets'
import { bubblePlacement } from '../zoo/adventures'
import { MAP_STAGE_BOX, overlapArea, PLAZA_CENTRE, SECTORS, type Rect } from '../zoo/sectors'
import { captionPxOf, growBubbleForPhone, MAP_BUBBLE_MIN_CAPTION_PX } from './mapBubbleGrow'
import { mapLayout } from './mapLayout'

const PAD = 30
const pulpitoBox = placeArt(ZOO_OCTOPUS_BACKPACK_ART, 150, PLAZA_CENTRE)
const pulpito: Rect = { x: pulpitoBox.x, y: pulpitoBox.y, w: pulpitoBox.width, h: pulpitoBox.height }

function growAt(width: number, height: number, hit: Rect) {
  const bounds = fitContentWithInsets(MAP_STAGE_BOX, width, height)
  const pxPerUnit = width / bounds.width
  const padded = { x: hit.x - PAD, y: hit.y - PAD, w: hit.w + 2 * PAD, h: hit.h + 2 * PAD }
  const box = bubblePlacement(hit)
  const grown = growBubbleForPhone({ box, pxPerUnit, bounds, pulpito, plazaCentre: PLAZA_CENTRE, avoid: [padded] })
  return { box, grown, bounds, pxPerUnit, padded }
}

const HITS = SECTORS.flatMap((sector) => (sector.hit ? [{ id: sector.id, hit: sector.hit }] : []))

describe('growBubbleForPhone (the map bubble on a phone held sideways)', () => {
  it('leaves the box byte for byte where the text already reads', () => {
    for (const [w, h] of [[1024, 768], [1280, 800], [1920, 1080], [1366, 1024]]) {
      for (const { hit } of HITS) {
        const { box, grown } = growAt(w, h, hit)
        expect(grown).toBe(box)
      }
    }
  })

  it('brings the text to at least 14 px at 844x390 for every highlighted sector', () => {
    for (const { id, hit } of HITS) {
      const { grown, pxPerUnit } = growAt(844, 390, hit)
      expect(captionPxOf(grown.w, pxPerUnit), id).toBeGreaterThanOrEqual(MAP_BUBBLE_MIN_CAPTION_PX - 0.01)
    }
  })

  it('keeps the grown bubble on the screen, off the highlighted sector, and off the HUD corners', () => {
    for (const { id, hit } of HITS) {
      const { grown, bounds, pxPerUnit, padded } = growAt(844, 390, hit)
      expect(grown.x, id).toBeGreaterThanOrEqual(bounds.x)
      expect(grown.y, id).toBeGreaterThanOrEqual(bounds.y)
      expect(grown.x + grown.w, id).toBeLessThanOrEqual(bounds.x + bounds.width)
      expect(grown.y + grown.h, id).toBeLessThanOrEqual(bounds.y + bounds.height)
      expect(overlapArea(grown, padded), id).toBe(0)
      const hudLeft = { x: bounds.x, y: bounds.y, w: 160 / pxPerUnit, h: 96 / pxPerUnit }
      expect(overlapArea(grown, hudLeft), id).toBe(0)
    }
  })

  it('never lets the body of the bubble cover more of Pulpito than the standard box did', () => {
    for (const { id, hit } of HITS) {
      const { box, grown } = growAt(844, 390, hit)
      // The tail may reach him; its band is the bottom (or top) 14 % of the box.
      const body = (b: Rect & { anchor: string }): Rect => {
        const flipped = b.anchor.startsWith('below')
        return { x: b.x, y: flipped ? b.y + b.h * 0.14 : b.y, w: b.w, h: b.h * 0.86 }
      }
      expect(overlapArea(body(grown), pulpito), id).toBeLessThanOrEqual(overlapArea(body(box), pulpito) + 1)
    }
  })

  it('also keeps clear of animals already on the map', () => {
    const animal: Rect = { x: 190, y: 40, w: 120, h: 120 }
    const bounds = fitContentWithInsets(MAP_STAGE_BOX, 844, 390)
    const hit = HITS[0].hit
    const grown = growBubbleForPhone({
      box: bubblePlacement(hit, [animal]),
      pxPerUnit: 844 / bounds.width,
      bounds,
      pulpito,
      plazaCentre: PLAZA_CENTRE,
      avoid: [hit, animal],
    })
    expect(overlapArea(grown, animal)).toBe(0)
  })

  it('does nothing before the map is measured', () => {
    const box = bubblePlacement(HITS[0].hit)
    const out = growBubbleForPhone({ box, pxPerUnit: 0, bounds: MAP_STAGE_BOX, pulpito, plazaCentre: PLAZA_CENTRE, avoid: [] })
    expect(out).toBe(box)
  })
})

describe('growBubbleForPhone confined to a cropped window (the map held upright)', () => {
  const PORTRAIT_FLOOR = 22
  for (const [w, h] of [[800, 1280], [768, 1024], [1024, 1366]]) {
    for (const { id, hit } of HITS) {
      it(`keeps a 22 px bubble inside the window, ${id} at ${w}x${h}`, () => {
        const ring = { x: hit.x - PAD, y: hit.y - PAD, w: hit.w + 2 * PAD, h: hit.h + 2 * PAD }
        const layout = mapLayout(MAP_STAGE_BOX, w, h, { focus: [pulpito, ring] })
        if (layout.mode !== 'portrait') throw new Error('expected portrait')
        const { bounds, pxPerUnit } = layout
        const box = bubblePlacement(hit)
        const grown = growBubbleForPhone({
          box,
          pxPerUnit,
          bounds,
          pulpito,
          plazaCentre: PLAZA_CENTRE,
          avoid: [ring],
          minCaptionPx: PORTRAIT_FLOOR,
          confine: true,
          softAvoid: [],
          coreAvoid: [[inset(ring, 0.14)], [inset(ring, 0.3)]],
        })
        expect(captionPxOf(grown.w, pxPerUnit)).toBeGreaterThanOrEqual(PORTRAIT_FLOOR - 0.01)
        expect(grown.x).toBeGreaterThanOrEqual(bounds.x)
        expect(grown.y).toBeGreaterThanOrEqual(bounds.y)
        expect(grown.x + grown.w).toBeLessThanOrEqual(bounds.x + bounds.width)
        expect(grown.y + grown.h).toBeLessThanOrEqual(bounds.y + bounds.height)
        // Never over the highlighted sector's solid middle.
        expect(overlapArea(grown, inset(ring, 0.3))).toBe(0)
      })
    }
  }
})

function inset(r: Rect, share: number): Rect {
  return { x: r.x + r.w * share, y: r.y + r.h * share, w: r.w * (1 - 2 * share), h: r.h * (1 - 2 * share) }
}

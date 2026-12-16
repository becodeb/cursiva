// The closing's hedgehog: every spine on, built from the level the child drew.
import { describe, expect, it } from 'vitest'
import { getLevel } from '../levels/catalog'
import { spineAnchors } from '../levels/spines'
import { spinedHedgehog, SPINED_HEDGEHOG_LEVEL } from './spinedHedgehog'

describe('spinedHedgehog', () => {
  const cfg = getLevel(SPINED_HEDGEHOG_LEVEL).spines!
  const picture = spinedHedgehog()

  it('has a spike for every anchor of the level the child drew', () => {
    expect(picture.spikes).toHaveLength(spineAnchors(cfg).length)
    expect(picture.spikes.length).toBeGreaterThan(8)
  })

  it('shows the whole body and every spike inside its view', () => {
    const { box, view } = picture
    expect(view.x).toBeLessThan(box.x)
    expect(view.x + view.width).toBeGreaterThan(box.x + box.width)
    expect(view.y).toBeLessThan(box.y)
    expect(view.y + view.height).toBeGreaterThan(box.y + box.height)
    for (const d of picture.spikes) {
      for (const [, x, y] of Array.from(d.matchAll(/[ML]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g))) {
        expect(Number(x)).toBeGreaterThanOrEqual(view.x)
        expect(Number(x)).toBeLessThanOrEqual(view.x + view.width)
        expect(Number(y)).toBeGreaterThanOrEqual(view.y)
        expect(Number(y)).toBeLessThanOrEqual(view.y + view.height)
      }
    }
  })
})

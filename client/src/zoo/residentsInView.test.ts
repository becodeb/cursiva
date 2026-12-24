import { describe, expect, it } from 'vitest'
import { SECTOR_BACKGROUND_ART } from '../detective/assets'
import { residentsInView, residentsOf } from './residents'

const fish = residentsOf(SECTOR_BACKGROUND_ART.aquarium, {}, { arriving: 'pez' })
const tablet = { width: 1024, height: 768 }

describe('residentsInView', () => {
  it('keeps everyone when nothing stands in front', () => {
    expect(residentsInView(fish, tablet, [])).toEqual(fish)
  })
  it('leaves out only who would be cut by the bubble', () => {
    const shown = residentsInView(fish, tablet, [{ x: 0, y: 0, w: 400, h: 768 }])
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.length).toBeLessThan(fish.length)
  })
  it('shows nobody through a full cover', () => {
    expect(residentsInView(fish, tablet, [{ x: 0, y: 0, w: 1024, h: 768 }])).toEqual([])
  })
})

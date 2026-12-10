import { describe, expect, it } from 'vitest'
import { fitContentWithInsets } from '../canvas/TraceCanvas'
import { MAP_STAGE_BOX } from '../zoo/sectors'
import { MAP_CAPTION_MIN_PX, MAP_HUD_RESERVE_PX, mapLayout } from './mapLayout'

describe('mapLayout (the map held upright)', () => {
  it('keeps every landscape screen on the overlay bubble, geometry untouched', () => {
    for (const [w, h] of [[1024, 768], [1280, 800], [844, 390], [1920, 1080], [1280, 720]]) {
      expect(mapLayout(MAP_STAGE_BOX, w, h)).toEqual({ mode: 'overlay' })
    }
  })

  it('leaves the narrow portrait to the rotate notice', () => {
    expect(mapLayout(MAP_STAGE_BOX, 390, 844)).toEqual({ mode: 'overlay' })
    expect(mapLayout(MAP_STAGE_BOX, 559, 1280)).toEqual({ mode: 'overlay' })
  })

  it('does not lay out before the container is measured', () => {
    expect(mapLayout(MAP_STAGE_BOX, 0, 0)).toEqual({ mode: 'overlay' })
  })

  it('takes the free band at 800x1280 with text of at least 22 px', () => {
    const layout = mapLayout(MAP_STAGE_BOX, 800, 1280)
    if (layout.mode !== 'band') throw new Error('expected a band')
    expect(layout.captionPx).toBeGreaterThanOrEqual(MAP_CAPTION_MIN_PX)
    // The whole map stays at full width: 1000 stage units across 800 px.
    const bounds = fitContentWithInsets(MAP_STAGE_BOX, 800, 1280, layout.insets)
    expect(800 / bounds.width).toBeCloseTo(0.8)
    // Bubble above the map, clear of the HUD, inside the screen.
    expect(layout.bubble.top).toBeGreaterThanOrEqual(MAP_HUD_RESERVE_PX)
    expect(layout.bubble.top + layout.bubble.height).toBeLessThanOrEqual(layout.insets.top)
    expect(layout.bubble.left + layout.bubble.width).toBeLessThanOrEqual(800)
    expect(layout.speaker.left).toBeGreaterThanOrEqual(0)
    // The pair (speech plus map) is centred as one composition: equal space above and below.
    const mapBottom = 1280 - layout.insets.bottom
    expect(layout.bubble.top).toBeCloseTo(1280 - mapBottom, 0)
  })

  it('works on a 768x1024 tablet and gives up when the band cannot hold a readable bubble', () => {
    const tablet = mapLayout(MAP_STAGE_BOX, 768, 1024)
    expect(tablet.mode).toBe('band')
    if (tablet.mode === 'band') expect(tablet.captionPx).toBeGreaterThanOrEqual(MAP_CAPTION_MIN_PX)
    expect(mapLayout(MAP_STAGE_BOX, 800, 640)).toEqual({ mode: 'overlay' })
  })
})

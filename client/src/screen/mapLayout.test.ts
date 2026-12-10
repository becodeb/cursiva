import { describe, expect, it } from 'vitest'
import { fitContentWithInsets } from '../canvas/TraceCanvas'
import { MAP_STAGE_BOX } from '../zoo/sectors'
import { ZOO_SPEECH_BUBBLE_TAIL } from './bubblePlacement'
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
    const layout = mapLayout(MAP_STAGE_BOX, 800, 1280, { focusX: 498, clearTop: 150 })
    if (layout.mode !== 'band') throw new Error('expected a band')
    expect(layout.captionPx).toBeGreaterThanOrEqual(MAP_CAPTION_MIN_PX)
    // The whole map stays at full width: 1000 stage units across 800 px.
    const bounds = fitContentWithInsets(MAP_STAGE_BOX, 800, 1280, layout.insets)
    expect(800 / bounds.width).toBeCloseTo(0.8)
    // Bubble inside the screen and clear of the HUD.
    expect(layout.bubble.top).toBeGreaterThanOrEqual(MAP_HUD_RESERVE_PX)
    expect(layout.bubble.left).toBeGreaterThanOrEqual(0)
    expect(layout.bubble.left + layout.bubble.width).toBeLessThanOrEqual(800)
    // The pair (bubble plus map) is centred as one composition: equal space above and below.
    const mapBottom = 1280 - layout.insets.bottom
    expect(layout.bubble.top).toBeCloseTo(1280 - mapBottom, 0)
  })

  it('points the tail tip at the speaker and stops short of what must stay clear', () => {
    const layout = mapLayout(MAP_STAGE_BOX, 800, 1280, { focusX: 498, clearTop: 150 })
    if (layout.mode !== 'band') throw new Error('expected a band')
    const tipX = layout.bubble.left + layout.bubble.width * ZOO_SPEECH_BUBBLE_TAIL.tailX
    expect(tipX).toBeCloseTo(498 * 0.8, 0)
    // The tip sinks into the map, but no lower than the clear line (150 units at 0.8, less a margin).
    const tipY = layout.bubble.top + layout.bubble.height
    expect(tipY).toBeGreaterThan(layout.insets.top)
    expect(tipY).toBeLessThanOrEqual(layout.insets.top + 150 * 0.8)
  })

  it('does not sink into the map when something sits at its very top', () => {
    const layout = mapLayout(MAP_STAGE_BOX, 800, 1280, { focusX: 498, clearTop: 0 })
    if (layout.mode !== 'band') throw new Error('expected a band')
    expect(layout.bubble.top + layout.bubble.height).toBeLessThan(layout.insets.top)
  })

  it('works on a 768x1024 tablet and gives up when the band cannot hold a readable bubble', () => {
    const tablet = mapLayout(MAP_STAGE_BOX, 768, 1024)
    expect(tablet.mode).toBe('band')
    if (tablet.mode === 'band') expect(tablet.captionPx).toBeGreaterThanOrEqual(MAP_CAPTION_MIN_PX)
    expect(mapLayout(MAP_STAGE_BOX, 800, 640)).toEqual({ mode: 'overlay' })
  })
})

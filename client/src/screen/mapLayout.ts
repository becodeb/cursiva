// Where the zoo map and Pulpito's speech bubble sit on a screen held upright.
//
// The map is a wide diorama (1000x600 stage units), fitted at full width and
// never cropped, so on a tall screen it is a band across the middle and the
// rest is free. A bubble drawn over the map in map units shrinks with the map
// (11 px text at 800x1280), so when a free band exists the bubble leaves the
// map and takes the band, at a size set by the screen instead of the stage.
// Landscape has no free band and keeps the bubble on the map, untouched.
//
// Pure and DOM-free: ZooMap measures its container and asks.

import type { ArtBox } from '../canvas/placeArt'
import { ZOO_SPEECH_BUBBLE_ART } from '../detective/assets'
import { ZOO_SPEECH_BUBBLE_TAIL } from './bubblePlacement'

export interface PxRect {
  left: number
  top: number
  width: number
  height: number
}

export type MapLayout =
  | { mode: 'overlay' }
  | {
      mode: 'band'
      /** Insets for `fitContentWithInsets`: they park the map under the bubble. */
      insets: { top: number; right: number; bottom: number; left: number }
      /** The speech bubble, in container pixels (tail at its bottom left, unmirrored). */
      bubble: PxRect
      /** The bubble's own font size in px (6.4cqw of its width, see ZOO_CSS). */
      captionPx: number
    }

export interface MapLayoutOptions {
  /** Stage x of the one speaker (the Pulpito in the plaza): the bubble's tail tip lands above it. */
  focusX?: number
  /** Stage y of the highest thing the bubble must not cover (the Pulpito, the highlighted
   *  sector with its arrow, the footprints, a rescued animal). The bubble sinks into the
   *  map's top (fog) no further than this. */
  clearTop?: number
}

/** Narrower than this the whole map is replaced by the "rotate" notice. */
export const MAP_BAND_MIN_WIDTH = 560
/** Room kept clear at the top for the HUD buttons (64 px target plus padding). */
export const MAP_HUD_RESERVE_PX = 96
/** The smallest the spoken text may get before the band layout gives up. */
export const MAP_CAPTION_MIN_PX = 22
/** Bubble width as a share of the container width, at most. */
const BUBBLE_SHARE = 0.62
/** The caption is 6.4cqw of the bubble: the rule in ZOO_CSS, restated. */
const CAPTION_SHARE = 0.064
const GAP_PX = 16
const SIDE_PX = 12
/** How far above whatever must stay clear the tail tip stops, px. */
const CLEAR_MARGIN_PX = 12

const NONE: MapLayout = { mode: 'overlay' }

export function mapLayout(box: ArtBox, width: number, height: number, options: MapLayoutOptions = {}): MapLayout {
  if (!(width >= MAP_BAND_MIN_WIDTH) || !(height > 0) || !(box.width > 0) || !(box.height > 0)) return NONE
  const k = width / box.width
  // Height-limited screens (every landscape one) have no free band.
  if (box.height * k > height) return NONE
  const mapHeight = box.height * k
  const ratio = ZOO_SPEECH_BUBBLE_ART.h / ZOO_SPEECH_BUBBLE_ART.w
  const tailX = ZOO_SPEECH_BUBBLE_TAIL.tailX
  const focusPx = width / 2 + ((options.focusX ?? box.x + box.width / 2) - (box.x + box.width / 2)) * k
  // Where the bubble's bottom (its tail tip) sits relative to the map's top: a gap above it by
  // default, sinking into the map as far as the options allow so the tail reaches the speaker.
  const sinkLimit = (options.clearTop ?? 0) * k - CLEAR_MARGIN_PX
  const bottomRel = Math.max(-GAP_PX, Math.min(sinkLimit, width * 0.2))
  // As wide as reads well: the tail tip stays over the speaker, so the body reaches right.
  const reach = (width - SIDE_PX - focusPx) / (1 - tailX)
  const room = (height - MAP_HUD_RESERVE_PX - mapHeight + bottomRel) / ratio
  const bubbleWidth = Math.floor(Math.min(width * BUBBLE_SHARE, reach, room))
  if (bubbleWidth * CAPTION_SHARE < MAP_CAPTION_MIN_PX) return NONE
  const bubbleHeight = bubbleWidth * ratio
  // One composition, centred as a whole: the bubble and the map read as a pair.
  const group = bubbleHeight - bottomRel + mapHeight
  const top = Math.max(MAP_HUD_RESERVE_PX, (height - group) / 2)
  const mapTop = top + bubbleHeight - bottomRel
  return {
    mode: 'band',
    insets: { top: mapTop, right: 0, bottom: height - mapTop - mapHeight, left: 0 },
    bubble: { left: Math.max(SIDE_PX, focusPx - tailX * bubbleWidth), top, width: bubbleWidth, height: bubbleHeight },
    captionPx: bubbleWidth * CAPTION_SHARE,
  }
}

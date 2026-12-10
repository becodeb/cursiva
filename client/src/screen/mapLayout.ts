// Where the zoo map and Pulpito's speech sit on a screen held upright.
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
      /** Insets for `fitContentWithInsets`: they park the map under the speech band. */
      insets: { top: number; right: number; bottom: number; left: number }
      /** The speech bubble, in container pixels. */
      bubble: PxRect
      /** Pulpito's head beside it, in container pixels. */
      speaker: PxRect
      /** The bubble's own font size in px (6.4cqw of its width, see ZOO_CSS). */
      captionPx: number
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

const NONE: MapLayout = { mode: 'overlay' }

export function mapLayout(box: ArtBox, width: number, height: number): MapLayout {
  if (!(width >= MAP_BAND_MIN_WIDTH) || !(height > 0) || !(box.width > 0) || !(box.height > 0)) return NONE
  const k = width / box.width
  // Height-limited screens (every landscape one) have no free band.
  if (box.height * k > height) return NONE
  const mapHeight = box.height * k
  const ratio = ZOO_SPEECH_BUBBLE_ART.h / ZOO_SPEECH_BUBBLE_ART.w
  const room = height - MAP_HUD_RESERVE_PX - GAP_PX - mapHeight
  // The tallest bubble that still fits above the map, and no wider than the share.
  const bubbleWidth = Math.floor(Math.min(width * BUBBLE_SHARE, room / ratio))
  if (bubbleWidth * CAPTION_SHARE < MAP_CAPTION_MIN_PX) return NONE
  const bubbleHeight = bubbleWidth * ratio
  const group = bubbleHeight + GAP_PX + mapHeight
  // One composition, centred as a whole: the speech and the map read as a pair.
  const top = Math.max(MAP_HUD_RESERVE_PX, (height - group) / 2)
  const mapTop = top + bubbleHeight + GAP_PX
  const speakerSize = Math.min(bubbleHeight * 0.62, width - bubbleWidth - SIDE_PX * 2)
  const rowWidth = speakerSize + bubbleWidth - speakerSize * 0.06
  const left = (width - rowWidth) / 2
  return {
    mode: 'band',
    insets: { top: mapTop, right: 0, bottom: height - mapTop - mapHeight, left: 0 },
    bubble: { left: left + speakerSize - speakerSize * 0.06, top, width: bubbleWidth, height: bubbleHeight },
    speaker: { left, top: top + bubbleHeight - speakerSize, width: speakerSize, height: speakerSize },
    captionPx: bubbleWidth * CAPTION_SHARE,
  }
}

// How the zoo map fills a screen held upright.
//
// The map is a wide diorama (1000x600 stage units). Fitted at full width on a tall
// screen it is a small island with a big empty band above and below, and a bubble
// drawn over it in stage units reads tiny. So held upright (a tablet on its side
// is landscape and untouched) the map is zoomed in instead: the window shows the
// part of the stage that matters, Pulpito's plaza and the one stop the child is
// heading to, and the left and right edges are cropped. The journey is linear, so
// nothing else needs to be reachable by panning.
//
// Pure and DOM-free: ZooMap measures its container and asks.

import type { ArtBox } from '../canvas/placeArt'
import type { Rect } from '../zoo/sectors'

export type MapLayout =
  | { mode: 'overlay' }
  | {
      mode: 'portrait'
      /** The visible window in stage units: the root svg's viewBox. */
      bounds: ArtBox
      /** CSS px per stage unit at that window. */
      pxPerUnit: number
    }

export interface MapLayoutOptions {
  /** What must be fully in view, in stage units: Pulpito, the highlighted sector with its ring. */
  focus?: readonly Rect[]
}

/** Narrower than this the whole map is replaced by the "rotate" notice. */
export const MAP_PORTRAIT_MIN_WIDTH = 560
/** Room kept clear at the top for the HUD buttons (64 px target plus padding). */
export const MAP_HUD_RESERVE_PX = 96
/** The smallest the spoken text may be when the map is held upright, CSS px. */
export const PORTRAIT_BUBBLE_MIN_CAPTION_PX = 22
/** The smallest zoom, as a multiple of the fit-to-width size, when the focus allows it. */
export const MAP_PORTRAIT_MIN_ZOOM = 1.5
/** The largest zoom, as a multiple of the fit-to-width size. */
export const MAP_PORTRAIT_MAX_ZOOM = 1.9
/** Stage units of air kept around the focus, each side. */
const FOCUS_MARGIN = 36

const NONE: MapLayout = { mode: 'overlay' }

function union(rects: readonly Rect[]): Rect {
  const x0 = Math.min(...rects.map((r) => r.x))
  const y0 = Math.min(...rects.map((r) => r.y))
  const x1 = Math.max(...rects.map((r) => r.x + r.w))
  const y1 = Math.max(...rects.map((r) => r.y + r.h))
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

export function mapLayout(box: ArtBox, width: number, height: number, options: MapLayoutOptions = {}): MapLayout {
  if (!(width >= MAP_PORTRAIT_MIN_WIDTH) || !(height > width) || !(box.width > 0) || !(box.height > 0)) return NONE
  const fit = width / box.width
  const focus = options.focus && options.focus.length > 0 ? union(options.focus) : { x: box.x + box.width / 2, y: box.y + box.height / 2, w: 0, h: 0 }
  // As close as the focus lets it be, never below the plain fit and never past the
  // zoom at which the stage's height alone fills the screen.
  const byFocus = width / (focus.w + 2 * FOCUS_MARGIN)
  const k = Math.max(fit, Math.min(fit * MAP_PORTRAIT_MAX_ZOOM, height / box.height, byFocus))
  const w = width / k
  const h = height / k
  const x = Math.min(Math.max(focus.x + focus.w / 2 - w / 2, box.x), box.x + box.width - w)
  // Centred on the focus, held inside the stage while it is tall enough to hold the window
  // (otherwise centred on the stage), and never so high that the focus meets the HUD.
  const midY = focus.y + focus.h / 2
  const wanted = h <= box.height ? Math.min(Math.max(midY - h / 2, box.y), box.y + box.height - h) : box.y + box.height / 2 - h / 2
  const y = Math.min(wanted, focus.y - MAP_HUD_RESERVE_PX / k)
  return { mode: 'portrait', bounds: { x, y, width: w, height: h }, pxPerUnit: k }
}

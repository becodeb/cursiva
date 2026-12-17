// The map's speech bubble on a small landscape screen.
//
// The bubble is sized in stage units, so on a phone held sideways (844x390 shows
// the 1000-unit stage at 0.65 px a unit) its text comes out at about 9 px. A child
// who cannot read yet still looks at the print, so the text has a floor: the bubble
// grows until the caption reaches it. The four corners around Pulpito (`zoo/
// adventures.ts`' `bubblePlacement`) do not all have room for a bigger bubble, so
// this tries them in turn and then the two sides of him, and keeps the biggest
// that stays clear of the highlighted sector, the animals, the HUD and the edges.
//
// Where the standard box already reads well (every tablet, every desktop) nothing
// changes, byte for byte. Pure and DOM-free: ZooMap measures and asks.

import { ZOO_SPEECH_BUBBLE_ART } from '../detective/assets'
import { BUBBLE_GAP, type BubbleAnchor, type BubbleBox } from '../zoo/adventures'
import { overlapArea, type Rect } from '../zoo/sectors'
import { ZOO_SPEECH_BUBBLE_TAIL } from './bubblePlacement'

/** The smallest the bubble's text may be on any landscape screen, CSS px. */
export const MAP_BUBBLE_MIN_CAPTION_PX = 14
/** The caption is 6.4cqw of the bubble: the rule in `ZOO_CSS`, restated. */
const CAPTION_SHARE = 0.064
/** Where the tail begins, as a share of the bubble's height (see `bubblePlacement.ts`). */
const TAIL_BAND = 0.14
/** Room kept between a grown bubble and the screen's edge, CSS px. */
const EDGE_PX = 6
/** The HUD's corners (back and backpack, sound and child), CSS px. */
const HUD_LEFT_PX = { width: 160, height: 96 }
const HUD_RIGHT_PX = { width: 210, height: 96 }
/** The steps of the search between the needed size and the standard one. */
const SCALE_STEPS = 24
/** How far the tail tip sits inside Pulpito's box when the bubble is beside him, stage units. */
const SIDE_TIP_INSET = 6

export interface GrowBubbleInput {
  /** What `bubblePlacement` (or the finale's) chose, in stage units. */
  readonly box: BubbleBox
  /** CSS px per stage unit, as the map is drawn now. */
  readonly pxPerUnit: number
  /** The visible window in stage units (`displayBounds`). */
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  /** Where Pulpito stands and where his speech starts from. */
  readonly pulpito: Rect
  readonly plazaCentre: { readonly x: number; readonly y: number }
  /** The highlighted sector with its ring, and every animal standing on the map. */
  readonly avoid: readonly Rect[]
  readonly minCaptionPx?: number
  /** The window crops the stage (the map held upright): even a box that already reads well must
   *  sit inside it, so it is searched for like a grown one. */
  readonly confine?: boolean
  /** Only when `confine`: what the bubble stays clear of while it can, and covers (rescued animals
   *  that are already home) rather than leave the window when nothing else fits. */
  readonly softAvoid?: readonly Rect[]
  /** Only when `confine`, the last resort when even that leaves nothing: the `avoid` boxes shrunk to
   *  their solid core (the corners of a ring's box are empty), so the bubble may graze the highlight
   *  but never leaves the window. Each entry is one more step in, tried in turn. */
  readonly coreAvoid?: readonly (readonly Rect[])[]
}

/** The caption's size for a bubble `width` stage units wide. */
export function captionPxOf(width: number, pxPerUnit: number): number {
  return width * pxPerUnit * CAPTION_SHARE
}

type Corner = BubbleAnchor

interface Candidate {
  readonly anchor: Corner
  /** The box at a given width, tail tip held on the same spot. */
  readonly at: (width: number) => Rect
}

const ratio = ZOO_SPEECH_BUBBLE_ART.h / ZOO_SPEECH_BUBBLE_ART.w
const tailX = ZOO_SPEECH_BUBBLE_TAIL.tailX

/** The part of the bubble that is not its tail: the tail may reach Pulpito, the body may not. */
function bodyOf(box: Rect, anchor: Corner): Rect {
  const flipped = anchor === 'below-left' || anchor === 'below-right'
  const h = box.h * (1 - TAIL_BAND)
  return { x: box.x, y: flipped ? box.y + box.h * TAIL_BAND : box.y, w: box.w, h }
}

/** A box whose near corner is held fixed while it grows away from `from`'s own anchor. */
function cornerCandidate(box: BubbleBox): Candidate {
  const left = box.anchor === 'above-left' || box.anchor === 'below-left'
  const above = box.anchor === 'above-left' || box.anchor === 'above-right'
  const right = box.x + box.w
  const bottom = box.y + box.h
  return {
    anchor: box.anchor,
    at: (w) => ({ x: left ? right - w : box.x, y: above ? bottom - w * ratio : box.y, w, h: w * ratio }),
  }
}

/** Beside Pulpito, its tail tip on his side a little above his middle. */
function sideCandidate(side: 'left' | 'right', pulpito: Rect, plaza: { x: number; y: number }): Candidate {
  const tipY = plaza.y - 10
  if (side === 'left') {
    const tipX = pulpito.x + SIDE_TIP_INSET
    // Mirrored: the tail hangs at the bottom RIGHT of the box.
    return { anchor: 'above-left', at: (w) => ({ x: tipX - (1 - tailX) * w, y: tipY - ZOO_SPEECH_BUBBLE_TAIL.tailY * w * ratio, w, h: w * ratio }) }
  }
  const tipX = pulpito.x + pulpito.w - SIDE_TIP_INSET
  return { anchor: 'above-right', at: (w) => ({ x: tipX - tailX * w, y: tipY - ZOO_SPEECH_BUBBLE_TAIL.tailY * w * ratio, w, h: w * ratio }) }
}

const OTHER_CORNERS: Readonly<Record<Corner, readonly Corner[]>> = {
  'above-left': ['above-right', 'below-left', 'below-right'],
  'above-right': ['above-left', 'below-right', 'below-left'],
  'below-left': ['below-right', 'above-left', 'above-right'],
  'below-right': ['below-left', 'above-right', 'above-left'],
}

/** The standard box of any corner, as `bubblePlacement` lays them out. */
function standardBox(anchor: Corner, w: number, plaza: { x: number; y: number }, gap: number): BubbleBox {
  const h = w * ratio
  const left = anchor === 'above-left' || anchor === 'below-left'
  const above = anchor === 'above-left' || anchor === 'above-right'
  return { anchor, x: left ? plaza.x - gap - w : plaza.x + gap, y: above ? plaza.y - gap - h : plaza.y + gap, w, h }
}

export function growBubbleForPhone(input: GrowBubbleInput): BubbleBox {
  const { box, pxPerUnit, bounds, pulpito, plazaCentre, avoid } = input
  const floorPx = input.minCaptionPx ?? MAP_BUBBLE_MIN_CAPTION_PX
  if (!(pxPerUnit > 0)) return box
  if (!input.confine && captionPxOf(box.w, pxPerUnit) >= floorPx) return box
  const wanted = floorPx / (pxPerUnit * CAPTION_SHARE)
  // The widths tried run between the standard box and the one the floor needs, whichever is wider first.
  const widest = Math.max(wanted, box.w)
  const narrowest = Math.min(wanted, box.w)
  const edge = EDGE_PX / pxPerUnit
  const visible: Rect = { x: bounds.x + edge, y: bounds.y + edge, w: bounds.width - 2 * edge, h: bounds.height - 2 * edge }
  const hud: Rect[] = [
    { x: bounds.x, y: bounds.y, w: HUD_LEFT_PX.width / pxPerUnit, h: HUD_LEFT_PX.height / pxPerUnit },
    {
      x: bounds.x + bounds.width - HUD_RIGHT_PX.width / pxPerUnit,
      y: bounds.y,
      w: HUD_RIGHT_PX.width / pxPerUnit,
      h: HUD_RIGHT_PX.height / pxPerUnit,
    },
  ]
  // It never covers more of him than the standard box did.
  const allowedOnPulpito = overlapArea(bodyOf(box, box.anchor), pulpito)
  const fitsWith = (obstacles: readonly Rect[]) => (rect: Rect, anchor: Corner): boolean => {
    if (rect.x < visible.x || rect.y < visible.y || rect.x + rect.w > visible.x + visible.w || rect.y + rect.h > visible.y + visible.h) return false
    const body = bodyOf(rect, anchor)
    if (overlapArea(body, pulpito) > allowedOnPulpito + 1) return false
    return obstacles.every((o) => overlapArea(rect, o) === 0)
  }
  const candidates: Candidate[] = [
    cornerCandidate(box),
    ...OTHER_CORNERS[box.anchor].map((anchor) => cornerCandidate(standardBox(anchor, box.w, plazaCentre, BUBBLE_GAP))),
    sideCandidate('left', pulpito, plazaCentre),
    sideCandidate('right', pulpito, plazaCentre),
  ]
  const search = (fits: (rect: Rect, anchor: Corner) => boolean): { rect: Rect; anchor: Corner } | null => {
    for (let step = 0; step <= SCALE_STEPS; step++) {
      const w = widest - ((widest - narrowest) * step) / SCALE_STEPS
      for (const candidate of candidates) {
        const rect = candidate.at(w)
        if (fits(rect, candidate.anchor)) return { rect, anchor: candidate.anchor }
      }
    }
    return null
  }
  const best =
    search(fitsWith([...avoid, ...(input.softAvoid ?? []), ...hud])) ??
    (input.confine && input.softAvoid ? search(fitsWith([...avoid, ...hud])) : null) ??
    (input.confine ? (input.coreAvoid ?? []).reduce<ReturnType<typeof search>>((found, core) => found ?? search(fitsWith([...core, ...hud])), null) : null)
  return best ? { ...best.rect, anchor: best.anchor } : box
}

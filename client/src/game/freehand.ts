// Writing without a corridor (`docs/25` 4.4, the copy and memory steps). Nothing on
// the page says where the letter goes, so a good `o` written a little to the side,
// or a little big, must not be read as off the route. The stroke is brought onto
// the model's box, kept in proportion, and only then judged, so what is measured
// is the shape and the way it was made. Pure.
import type { Point } from '../letters/types'

/** A scale past these is a different size of thing, not the same letter: a dot
 *  blown up to letter size must not pass as a letter. */
const MIN_SCALE = 0.55
const MAX_SCALE = 1.6
/** How much more one axis may be stretched than the other. A child's `m` written
 *  narrow or squat is still an `m`, but a horizontal line must not be pulled into
 *  a letter by stretching one axis only. */
const MAX_ASPECT = 1.7
/** Flatter than the model by more than this, the writing is another letter ({@link squatness}). */
export const MAX_SQUATNESS = 1.65
/** A separate stroke shorter than this share of the longest one is a tap or a
 *  flick of the pen, not part of the letter. */
const STRAY_SHARE = 0.2
/** Share of the ink left out at each end of an axis when measuring the box, so a
 *  short tail does not stretch it. */
const TRIM = 0.03
/** Samples taken along the ink to measure the box. */
const SAMPLES = 160

interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

function arcLength(stroke: ReadonlyArray<Point>): number {
  let total = 0
  for (let i = 1; i < stroke.length; i++) total += Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y)
  return total
}

/** Points laid evenly along the arc of every stroke, so a dense burst of events
 *  does not weigh more than a long stretch drawn quickly. */
function evenInk(strokes: ReadonlyArray<ReadonlyArray<Point>>): Point[] {
  const total = strokes.reduce((sum, s) => sum + arcLength(s), 0)
  const out: Point[] = []
  if (total === 0) return strokes.flat().map((p) => ({ x: p.x, y: p.y }))
  const step = total / SAMPLES
  for (const stroke of strokes) {
    if (stroke.length === 0) continue
    out.push({ x: stroke[0].x, y: stroke[0].y })
    let carried = 0
    for (let i = 1; i < stroke.length; i++) {
      const a = stroke[i - 1]
      const b = stroke[i]
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      let at = step - carried
      while (at <= len && len > 0) {
        out.push({ x: a.x + ((b.x - a.x) * at) / len, y: a.y + ((b.y - a.y) * at) / len })
        at += step
      }
      carried = len - (at - step)
    }
    const last = stroke[stroke.length - 1]
    out.push({ x: last.x, y: last.y })
  }
  return out
}

function trimmed(values: number[]): [number, number] {
  const sorted = [...values].sort((a, b) => a - b)
  const cut = Math.floor(sorted.length * TRIM)
  return [sorted[cut], sorted[sorted.length - 1 - cut]]
}

/** The box of the ink with a sliver cut off each end of both axes. Measured the
 *  same way on the model and on the stroke, so the cut cancels out. */
function boxOf(strokes: ReadonlyArray<ReadonlyArray<Point>>): Box | null {
  const ink = evenInk(strokes)
  if (ink.length === 0) return null
  const [minX, maxX] = trimmed(ink.map((p) => p.x))
  const [minY, maxY] = trimmed(ink.map((p) => p.y))
  return { minX, minY, maxX, maxY }
}

/**
 * Leaves out the taps and flicks a child makes with the pen apart from the
 * letter: a stroke much shorter than the longest one. With a single stroke there
 * is nothing to compare, so it always stays (a lone dot is judged as a dot).
 */
export function dropStrayInk<P extends Point>(strokes: ReadonlyArray<ReadonlyArray<P>>): ReadonlyArray<ReadonlyArray<P>> {
  if (strokes.length < 2) return strokes
  const longest = Math.max(...strokes.map(arcLength))
  if (longest === 0) return strokes
  const kept = strokes.filter((s) => arcLength(s) >= longest * STRAY_SHARE)
  return kept.length > 0 ? kept : strokes
}

function isStrokeList(model: ReadonlyArray<Point> | ReadonlyArray<ReadonlyArray<Point>>): model is ReadonlyArray<ReadonlyArray<Point>> {
  return model.length > 0 && Array.isArray(model[0])
}

/**
 * How much flatter the writing is than the model: 1 at the model's own proportions, 2 when
 * it is half as tall for its width. An `e` and an `l` are the same loop, one low and one
 * tall, so once the writing is stretched onto the model only this tells them apart.
 */
export function squatness(
  strokes: ReadonlyArray<ReadonlyArray<Point>>,
  model: ReadonlyArray<Point> | ReadonlyArray<ReadonlyArray<Point>>,
): number {
  const drawn = boxOf(strokes)
  const target = boxOf(isStrokeList(model) ? model : [model])
  if (!drawn || !target) return 1
  const flat = (box: Box): number => (box.maxX - box.minX) / Math.max(1, box.maxY - box.minY)
  return flat(drawn) / Math.max(1e-6, flat(target))
}

const clampScale = (v: number): number => Math.max(MIN_SCALE, Math.min(MAX_SCALE, v))

/** The model is one line, or the strokes of a letter with a dot or a cross. */
export function alignFreehand<P extends Point>(
  strokes: ReadonlyArray<ReadonlyArray<P>>,
  model: ReadonlyArray<Point> | ReadonlyArray<ReadonlyArray<Point>>,
): P[][] {
  const drawn = boxOf(strokes)
  const target = boxOf(isStrokeList(model) ? model : [model])
  if (!drawn || !target) return strokes.map((stroke) => [...stroke])
  const drawnW = drawn.maxX - drawn.minX
  const drawnH = drawn.maxY - drawn.minY
  const targetW = target.maxX - target.minX
  const targetH = target.maxY - target.minY
  // Each axis is fitted on its own, so a narrow or squat letter is brought to the
  // model's proportions; the two may differ by `MAX_ASPECT` at most.
  let scaleX = clampScale(drawnW > 0 ? targetW / drawnW : MAX_SCALE)
  let scaleY = clampScale(drawnH > 0 ? targetH / drawnH : MAX_SCALE)
  if (scaleX > scaleY * MAX_ASPECT) scaleX = scaleY * MAX_ASPECT
  if (scaleY > scaleX * MAX_ASPECT) scaleY = scaleX * MAX_ASPECT
  const fromX = (drawn.minX + drawn.maxX) / 2
  const fromY = (drawn.minY + drawn.maxY) / 2
  const toX = (target.minX + target.maxX) / 2
  const toY = (target.minY + target.maxY) / 2
  return strokes.map((stroke) =>
    stroke.map((p) => ({ ...p, x: toX + (p.x - fromX) * scaleX, y: toY + (p.y - fromY) * scaleY })),
  )
}

/** A stroke of a model this short, in sheet units, is a dot. */
const DOT_LENGTH = 40

export function isDot(route: ReadonlyArray<Point> | undefined): boolean {
  return !!route && arcLength(route) <= DOT_LENGTH
}

/**
 * Dots brought up to the model's size, where the child put them. A dot is a tap for some
 * hands and a small circle for others, and with too little ink the box the writing is fitted
 * to loses the top of the `i`: the whole letter was then stretched and failed.
 */
export function fullDots<P extends Point>(
  strokes: ReadonlyArray<ReadonlyArray<P>>,
  model: ReadonlyArray<ReadonlyArray<Point>>,
): ReadonlyArray<ReadonlyArray<P>> {
  return strokes.map((stroke, i) => {
    const dot = model[i]
    if (stroke.length === 0 || !isDot(dot) || arcLength(stroke) >= arcLength(dot)) return stroke
    const at = middle(stroke)
    const from = middle(dot)
    return dot.map((p) => ({ ...stroke[0], x: p.x + at.x - from.x, y: p.y + at.y - from.y }))
  })
}

function middle(points: ReadonlyArray<Point>): Point {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

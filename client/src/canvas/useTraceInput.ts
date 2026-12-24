// Pointer capture hook (trace-canvas "Pointer Capture and Normalization",
// T3.4). Screen points map into viewBox space via the INVERSE screen CTM
// (`getScreenCTM().inverse()`); naive clientX/clientY scaling is FORBIDDEN
// (spec). Exactly one active stroke; `pointercancel` discards stroke and ink.
//
// WHICH pointer is the one writing (a five-year-old rests a hand on the glass):
//  - a pen always wins over a touch, and touches are ignored for a moment after
//    the pen was last seen: they are the palm;
//  - between two touches, the one that MOVES is the one writing: a hand that
//    rests still on the sheet never blocks the finger that comes to draw.
//
// 60fps strategy (design.md): points accumulate in a ref — NO setState per
// move; the canvas rAF loop re-inks once per frame. A pointerup without
// movement is a tap — buffer emptied, nothing evaluated; a moved stroke
// persists so its ink survives release (modes own clearing later).
//
// Level engine (docs/08 §3 "Fluidez — levantamientos + regularidad de
// velocidad"): every captured point carries a `t` capture timestamp so the
// fluency pillar can measure pacing, and `multiStroke` lets a level accept
// several strokes (a pen lift is DATA, not a failure — the fluency penalty is
// applied by the evaluator, never by refusing the input).
import { useCallback, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { Point } from '../letters/types'

type TracePointsRef = RefObject<TracePoint[]>
type TraceStrokesRef = RefObject<TracePoint[][]>

/**
 * Captured centerline point; `pressure` is carried through when the browser
 * provides it, and `t` is the `performance.now()` capture timestamp (optional
 * so pure geometry callers and fixtures stay unaffected).
 */
export type TracePoint = Point & { pressure?: number; t?: number }

/**
 * Image of a screen point under an inverted screen CTM (SVG affine
 * row-vector convention: x' = a·x + c·y + e, y' = b·x + d·y + f).
 * Pure so the normalization math is unit-testable without a DOM.
 */
export function canvasPoint(
  x: number,
  y: number,
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
): Point {
  return { x: a * x + c * y + e, y: b * x + d * y + f }
}

function screenToViewBox(svg: SVGSVGElement, x: number, y: number): Point | null {
  const ctm = svg.getScreenCTM()
  if (!ctm) return null // not in a rendered document
  const inv = ctm.inverse()
  return canvasPoint(x, y, inv.a, inv.b, inv.c, inv.d, inv.e, inv.f)
}

/** After the pen was last seen, a touch is the resting palm for this long. */
export const PALM_AFTER_PEN_MS = 2000
/** Screen pixels a touch may shake and still count as a hand at rest. */
export const REST_SLOP_PX = 10

/** May a new pointer start (or take over) the stroke? Pure, so the rule is testable without
 *  a DOM. `active` is the pointer writing now; `sincePenMs` is `Infinity` with no pen yet.
 *  `'watch'` keeps the newcomer as a candidate: it takes the stroke if it is the one that moves. */
export function pointerClaim(
  incoming: string,
  active: { pointerType: string; resting: boolean } | null,
  sincePenMs: number,
): 'start' | 'watch' | 'ignore' {
  if (incoming === 'touch' && sincePenMs < PALM_AFTER_PEN_MS) return 'ignore'
  if (!active) return 'start'
  if (incoming === 'pen' && active.pointerType === 'touch') return 'start'
  if (incoming === 'touch' && active.pointerType === 'touch' && active.resting) return 'watch'
  return 'ignore'
}

/** Capture time of one event on the `performance.now()` clock. Coalesced samples share one
 *  dispatch, so only their own `timeStamp` tells them apart; an old engine that reports an
 *  epoch or nothing falls back to `now`. */
export function sampleTime(timeStamp: number | undefined, now: number): number {
  return typeof timeStamp === 'number' && timeStamp > 0 && timeStamp <= now && now - timeStamp < 1000 ? timeStamp : now
}

export interface TraceInputBinding {
  onPointerDown: (e: ReactPointerEvent<SVGSVGElement>) => void
  onPointerMove: (e: ReactPointerEvent<SVGSVGElement>) => void
  onPointerUp: (e: ReactPointerEvent<SVGSVGElement>) => void
  onPointerCancel: (e: ReactPointerEvent<SVGSVGElement>) => void
  onLostPointerCapture: (e: ReactPointerEvent<SVGSVGElement>) => void
}

export interface TraceInput {
  /** Handlers to spread on the `<svg>` surface. */
  bind: TraceInputBinding
  /** Live capture buffer (renderers read it in their rAF loop); `[]` when no stroke is active. */
  pointsRef: TracePointsRef
  /** Completed strokes (multi-stroke levels); always `[]` when `multiStroke` is off. */
  strokesRef: TraceStrokesRef
  /** Empties BOTH the completed-stroke buffer and the live buffer ("Borrar"). */
  clearStrokes: () => void
  /**
   * Abandon the stroke in progress the way `pointercancel` does, from code:
   * capture is released, both buffers are emptied and `onEnd` does NOT fire.
   *
   * This is what `resetOnContact` needs (docs/01 principle 2). Clearing the
   * buffers alone would leave the pointer ACTIVE, so the very next `pointermove`
   * would start re-inking from wherever the finger already is — on top of the
   * wall it just touched, which would trip the rule again immediately. Dropping
   * the pointer instead means the run genuinely restarts: the child lifts and
   * presses again on the green dot.
   */
  abortStroke: () => void
  /** True between `pointerdown` and `pointerup`/`pointercancel`. */
  isDrawing: boolean
}

export interface UseTraceInputOptions {
  /** False ignores ALL pointer input (demo phase of guided mode). */
  enabled?: boolean
  /** Called when a NEW stroke begins, after the buffer is reset (modes clear feedback). */
  onStart?: () => void
  /**
   * Called exactly once per moved-stroke release. `strokes` is the full
   * completed-stroke list INCLUDING the stroke just released — additive, so
   * existing single-stroke callers keep their two-argument signature.
   */
  onEnd?: (points: TracePoint[], pointerType: string, strokes: TracePoint[][]) => void
  /**
   * True lets the child lift the finger and keep going: each released stroke is
   * pushed onto `strokesRef` and the live buffer is emptied for the next one.
   * Default false keeps the single-stroke behavior bit-identical.
   */
  multiStroke?: boolean
  /**
   * The next stroke may be a dot (an `i` whose body is written): a tap then files a tiny
   * stroke where it landed instead of being thrown away.
   */
  tapMakesDot?: boolean
}

/** How long the stroke a tapped dot stands for is, in viewBox units. */
const TAP_DOT_LENGTH = 6

/** One finger or pen on the glass. */
interface Tracked {
  id: number
  pointerType: string
  downX: number
  downY: number
  /** Still within `REST_SLOP_PX` of where it landed. */
  resting: boolean
}

interface Candidate extends Tracked {
  points: TracePoint[]
}

function capture(svg: SVGSVGElement, id: number): void {
  try {
    svg.setPointerCapture(id)
  } catch {
    // The pointer already left the glass: its own up/cancel closes the stroke.
  }
}

export function useTraceInput(svgRef: RefObject<SVGSVGElement | null>, options: UseTraceInputOptions = {}): TraceInput {
  const pointsRef = useRef<TracePoint[]>([])
  const strokesRef = useRef<TracePoint[][]>([])
  const active = useRef<Tracked | null>(null)
  // A second touch that landed while the first one rests: it takes over if it moves.
  const candidate = useRef<Candidate | null>(null)
  const penSeenAt = useRef(Number.NEGATIVE_INFINITY)
  const moved = useRef(false)
  const [isDrawing, setIsDrawing] = useState(false)

  // Stable across renders (it only touches refs) so callers can depend on it.
  const clearStrokes = useCallback((): void => {
    strokesRef.current = []
    pointsRef.current = []
  }, [])

  const release = (id: number): void => {
    const svg = svgRef.current
    if (svg?.hasPointerCapture(id)) svg.releasePointerCapture(id)
  }

  // Same teardown as `pointercancel`, but reachable from code. Dropping the active
  // pointer is the load-bearing part: `moveStroke` and `endStroke` both gate on it,
  // so the finger still on the glass is ignored until it lifts and presses again,
  // and `onEnd` never fires, so an abandoned run is never evaluated as an attempt.
  const abortStroke = useCallback((): void => {
    const svg = svgRef.current
    const id = active.current?.id
    // Before releasing: the release fires `lostpointercapture`, which must find nothing.
    active.current = null
    candidate.current = null
    if (id !== undefined && svg?.hasPointerCapture(id)) svg.releasePointerCapture(id)
    moved.current = false
    pointsRef.current = []
    strokesRef.current = []
    setIsDrawing(false)
  }, [svgRef])

  const startStroke = (e: ReactPointerEvent<SVGSVGElement>): void => {
    const now = performance.now()
    if (e.pointerType === 'pen') penSeenAt.current = now
    if (options.enabled === false) return
    if (e.pointerType === 'mouse' && e.button !== 0) return // left button only
    const claim = pointerClaim(e.pointerType, active.current, now - penSeenAt.current)
    if (claim === 'ignore') return
    const svg = svgRef.current
    if (!svg) return
    const p = screenToViewBox(svg, e.clientX, e.clientY)
    if (!p) return
    const tracked: Tracked = {
      id: e.pointerId,
      pointerType: e.pointerType,
      downX: e.clientX,
      downY: e.clientY,
      resting: true,
    }
    const first: TracePoint = { ...p, t: now } // docs/08 §3: pacing feeds the fluency pillar
    if (claim === 'watch') {
      candidate.current = { ...tracked, points: [first] }
      return
    }
    const replaced = active.current
    active.current = tracked
    candidate.current = null
    if (replaced) release(replaced.id)
    capture(svg, e.pointerId)
    moved.current = false
    pointsRef.current = [first]
    options.onStart?.() // buffer is fresh — modes clear the previous feedback here
    setIsDrawing(true)
  }

  /** Every sample behind one event: a tablet reports several positions per frame and the
   *  browser hands them over bundled. Reading them all is what keeps a fast curve round. */
  const samplesOf = (e: ReactPointerEvent<SVGSVGElement>): TracePoint[] => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!ctm) return []
    const inv = ctm.inverse()
    const now = performance.now()
    const bundled = e.nativeEvent?.getCoalescedEvents?.() ?? []
    const events = bundled.length > 0 ? bundled : [e.nativeEvent ?? e]
    return events.map((s) => ({
      ...canvasPoint(s.clientX, s.clientY, inv.a, inv.b, inv.c, inv.d, inv.e, inv.f),
      t: sampleTime(s.timeStamp, now),
    }))
  }

  const leftRest = (p: Tracked, e: ReactPointerEvent<SVGSVGElement>): boolean =>
    Math.hypot(e.clientX - p.downX, e.clientY - p.downY) > REST_SLOP_PX

  /** The stroke passes from the hand at rest to the finger that landed after it. The points
   *  that finger already drew come along, so nothing of its start is lost. */
  const handOver = (restingId: number): void => {
    const next = candidate.current
    if (!next) return
    candidate.current = null
    active.current = next
    release(restingId)
    if (svgRef.current) capture(svgRef.current, next.id)
    pointsRef.current = next.points
    moved.current = next.points.length > 1
  }

  const moveStroke = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (e.pointerType === 'pen') penSeenAt.current = performance.now() // hovering counts too
    const waiting = candidate.current
    if (waiting && e.pointerId === waiting.id) {
      waiting.points.push(...samplesOf(e))
      const current = active.current
      if (!current?.resting || !leftRest(waiting, e)) return
      // The first touch never moved and this one did: this is the finger that writes.
      waiting.resting = false
      handOver(current.id)
      return
    }
    const current = active.current
    if (!current || e.pointerId !== current.id) return // not the pointer that writes
    const samples = samplesOf(e)
    if (samples.length === 0) return
    // No spread: `push` keeps the array's identity, which the ink loop reads as "same stroke".
    for (const sample of samples) pointsRef.current.push(sample)
    moved.current = true
    if (current.resting && leftRest(current, e)) {
      current.resting = false
      candidate.current = null
    }
  }

  const endStroke = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (candidate.current?.id === e.pointerId) candidate.current = null
    const current = active.current
    if (!current || e.pointerId !== current.id) return
    // The hand at rest was lifted while a finger is on the sheet: the finger goes on.
    if (candidate.current) return handOver(current.id)
    active.current = null
    release(e.pointerId)
    if (!moved.current && options.tapMakesDot === true && pointsRef.current.length > 0) {
      const at = pointsRef.current[0]
      pointsRef.current = [at, { ...at, y: at.y + TAP_DOT_LENGTH, t: performance.now() }]
      moved.current = true
    }
    // Tap (no movement): nothing to evaluate — clear so no ink remains.
    // Moved stroke: single-stroke mode KEEPS it captured so its ink survives
    // release; multi-stroke mode files it into `strokesRef` and empties the
    // live buffer so the next lift-and-continue stroke starts clean. Either
    // way the evaluation callback fires exactly once per released stroke.
    if (!moved.current) {
      pointsRef.current = []
    } else if (options.multiStroke === true) {
      const released = pointsRef.current
      strokesRef.current = [...strokesRef.current, released]
      pointsRef.current = []
      options.onEnd?.(released, e.pointerType, strokesRef.current)
    } else {
      options.onEnd?.(pointsRef.current, e.pointerType, [pointsRef.current])
    }
    setIsDrawing(false)
  }

  const cancelStroke = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (candidate.current?.id === e.pointerId) candidate.current = null
    if (e.pointerId !== active.current?.id) return
    if (candidate.current) return handOver(e.pointerId)
    active.current = null
    release(e.pointerId)
    pointsRef.current = [] // discard the stroke AND its ink (spec scenario)
    setIsDrawing(false)
  }

  return {
    bind: {
      onPointerDown: startStroke,
      onPointerMove: moveStroke,
      onPointerUp: endStroke,
      onPointerCancel: cancelStroke,
      // Capture taken away with no up or cancel (the tablet was turned and the sheet
      // hidden mid-stroke). Without this the lost pointer stays "active" and every later
      // touch is ignored. After a normal up it finds nothing to do.
      onLostPointerCapture: (e) => {
        // Capture moving from a child of the sheet to the sheet itself also lands here.
        if (e.target === e.currentTarget && !e.currentTarget.hasPointerCapture(e.pointerId)) cancelStroke(e)
      },
    },
    pointsRef,
    strokesRef,
    clearStrokes,
    abortStroke,
    isDrawing,
  }
}
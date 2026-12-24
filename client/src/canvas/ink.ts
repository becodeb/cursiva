// Ink rendering (trace-canvas "Ink Rendering", T3.3): an OPEN centreline, never
// mutated and never scored (spec "Rendering is display-only…").
//
// Why a centreline stroke instead of the previous perfect-freehand polygon:
// a thick filled polygon self-intersects where the stroke doubles back on
// itself, and the fill rule leaves visible "unfill" holes at those crossings.
// A stroke (fill="none") has no interior to fill, so a doubled-back trace
// stays solid with no holes. See ink.test.ts for the centreline contract.
import type { Point } from '../letters/types'

export type InkRenderPolicy = 'settled' | 'live-only' | 'none'

export interface InkPolicySurface {
  revealMode?: 'erase' | 'light'
  artCorridor?: boolean
  waypoints?: boolean
  spines?: boolean
  inWorld?: boolean
}

export function resolveInkPolicy(surface: InkPolicySurface): InkRenderPolicy {
  // Every reveal-grid level — 'erase' (glass1/sand1/glass3/sand3, the
  // cleaning levels) as much as 'light' (night/flashlight) — draws no child
  // ink at all: the finger only cleans/lights, it never leaves a mark (user,
  // 2026-09-25: "que solo limpie pasar el dedo, no que deje un trazo ni
  // dibuje"). 'erase' used to resolve to 'live-only' (a stroke while
  // dragging that vanished on release) — that was still a drawn line, just a
  // temporary one, and the child saw it as scribbling on the glass/sand/mud.
  if (surface.revealMode === 'light' || surface.revealMode === 'erase') return 'none'
  return 'settled'
}

export function inkPolicyAllowsLive(policy: InkRenderPolicy, drawing = true): boolean {
  if (policy === 'none') return false
  if (policy === 'live-only') return drawing
  return true
}

export function inkPolicyAllowsSettled(policy: InkRenderPolicy): boolean {
  return policy === 'settled'
}

const round2 = (n: number): number => Math.round(n * 100) / 100

const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const at = (p: Point): string => `${round2(p.x)} ${round2(p.y)}`

/**
 * The child's line as a pen leaves it: captured points joined by curves instead of straight
 * chords, so a fast loop on a slow tablet is round and not a polygon. Each captured point is
 * the control point of a quadratic between the midpoints of its two chords; the line starts
 * and ends exactly on the first and last point, so it never trails behind the finger.
 *
 * Returns a builder that remembers what it already wrote: a frame costs the points that
 * arrived since the last one, not the whole stroke. Pass the same array while it grows; a
 * different array starts a new line. RENDER ONLY, like everything in this file.
 */
export function createInkCurve(): (points: readonly Point[]) => string {
  let source: readonly Point[] | null = null
  let written = 0 // points already folded into `head`
  let head = ''
  return (points) => {
    if (points !== source || points.length < written) {
      source = points
      written = 0
      head = ''
    }
    if (points.length === 0) return ''
    if (written === 0) {
      head = `M${at(points[0])}`
      written = 1
    }
    // A point is settled once the one after it is known.
    for (; written < points.length - 1; written++) {
      const p = points[written]
      const mid = at(midpoint(p, points[written + 1]))
      head += written === 1 ? ` L${at(midpoint(points[0], p))} Q${at(p)} ${mid}` : ` Q${at(p)} ${mid}`
    }
    return points.length === 1 ? head : `${head} L${at(points[points.length - 1])}`
  }
}

/** The whole line at once, for a stroke that is already finished. */
export function inkCurve(points: readonly Point[]): string {
  return createInkCurve()(points)
}

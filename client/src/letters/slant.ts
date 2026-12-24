// Slant control for the hand-drawn glyphs. The ductus SVGs were drawn leaning
// far too much (the downstrokes sit ~30-35 deg off vertical, which reads as
// italic to a 6-year-old). Rather than redraw every SVG, the pipeline applies
// ONE horizontal shear to the flattened glyph before it is resampled and fitted
// to the ruled zone, so checkpoints, ideal cloud, corridor and joins all follow.
import type { Point } from './types'

/** Target lean of every glyph's downstrokes, degrees from vertical. School
 * cursive sits around 8-12 deg; the raw drawings are 14-27 deg. */
export const TARGET_SLANT_DEG = 9

/** Every glyph's measured slant must stay at or under this (degrees). */
export const MAX_SLANT_DEG = 12

/** Largest shear ever applied (x moves 0.6 px left per px of height). */
export const MAX_SHEAR = 0.6

/** Shear points (reference height is irrelevant: the fit recentres x). */
export function deskewPoints(points: Point[], shear: number): Point[] {
  return points.map((p) => ({ x: p.x + shear * p.y, y: p.y }))
}

/**
 * Mean lean of a glyph's DOWNSTROKES in degrees from vertical (positive = top
 * leans right), weighted by vertical travel. Only segments within 60 deg of
 * vertical count, so horizontal joins and entry sweeps do not pollute it.
 */
export function measureSlantDeg(points: Point[]): number {
  let sum = 0
  let weight = 0
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x
    const dy = points[i].y - points[i - 1].y
    if (dy <= 0) continue // downstrokes only (y grows downward)
    const angle = Math.atan2(-dx, dy) // top leans right when moving down-left
    if (Math.abs(angle) > Math.PI / 3) continue
    sum += angle * dy
    weight += dy
  }
  return weight === 0 ? 0 : ((sum / weight) * 180) / Math.PI
}

/**
 * Shear factor `k` that brings a glyph (points in WRITING order) to
 * {@link TARGET_SLANT_DEG} with x' = x + k*y: `tan(lean) - tan(target)`,
 * refined for a few passes because the measure is a weighted mean. Letters
 * already at or below the target (c, r, s, u, v, x) get 0 — never leaned back.
 * A horizontal shear leaves heights and writing order untouched, and shears
 * compose by adding their factors.
 */
export function deskewShearFor(points: Point[]): number {
  // Within the bound the glyph keeps the lean it was drawn with: straightening each letter
  // by its own measure would give stems that sit side by side different leans.
  if (measureSlantDeg(points) <= MAX_SLANT_DEG) return 0
  const target = Math.tan((TARGET_SLANT_DEG * Math.PI) / 180)
  let total = 0
  let out = points
  for (let pass = 0; pass < 3; pass++) {
    const lean = Math.tan((measureSlantDeg(out) * Math.PI) / 180)
    const k = Math.min(MAX_SHEAR - total, lean - target)
    if (k < 0.005) break
    total += k
    out = deskewPoints(out, k)
  }
  return total
}

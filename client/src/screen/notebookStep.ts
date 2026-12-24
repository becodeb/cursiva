// The small decisions of a letter step in the notebook, pure, so they can be tested
// without simulating a pointer: what he says after a stroke, when a stuck child gets
// help, and where the sign for a high exit goes.
import type { LevelAttempt } from '../game/types'
import type { Point } from '../letters/types'
import type { NotebookStep } from '../levels/types'
import type { ActName } from '../puppet/actor'

/** Spoken and never written; names the gesture, never the fault (`docs/03` §7). */
export function letterCoachLine(attempt: LevelAttempt, step: NotebookStep, text = ''): string {
  const written = step === 'copy' || step === 'memory'
  if (attempt.wrongDirection) {
    return written ? 'Probá girando para el otro lado.' : 'Probá para el otro lado: arrancá en la patita naranja.'
  }
  if (attempt.backAndForth) return 'Despacito y para adelante, sin ir y volver.'
  if (attempt.extraLifts > 0) return 'Casi. Esta vez sin levantar el dedo.'
  if (attempt.failedPillar === 'accuracy') {
    return written ? `Casi. Mirá la ${text.length > 1 ? 'palabra' : 'letra'} marrón y hacé una igual.` : 'Por adentro del caminito, despacito.'
  }
  if (attempt.failedPillar === 'direction') return 'Seguí hasta el final, sin levantar el dedo.'
  if (attempt.failedPillar === 'fluency') return 'Vas bien. Más parejito, sin frenar.'
  return 'Probá una vez más, con calma.'
}

export type NotebookHelp = 'none' | 'show-again' | 'offer-continue'

/** After two tries he shows it again with the guide back; after four the way
 *  forward is on the screen. Adaptive widening runs beside this (`game/
 *  adaptiveTolerance.ts`), but widening alone cannot rescue a child who, say, keeps
 *  turning the wrong way, and the app never blocks (`docs/01` §5). */
export function notebookHelpFor(fails: number): NotebookHelp {
  if (fails >= 4) return 'offer-continue'
  if (fails >= 2) return 'show-again'
  return 'none'
}

/** The ink of the model the child copies: a warm brown from the paper palette (`docs/09` §0,
 *  the wood of the desk, darker). The child's own line is slate (`INK_COLOR`), so the two
 *  cannot be taken for one another, and the brown still reads strongly on the cream page and
 *  on the pale blue band (about 6:1). Not red, and not the pale colour of a guide. */
export const MODEL_INK = '#7a4b2a'

/** A stroke that did not count. With the sound off, in a classroom, nothing a child hears can
 *  tell them so, so the page does it: the ink lets go (it fades to pale, then clears), Pulpito
 *  does a gesture of his own, and his arm points at where to begin again. No red, no failure
 *  sound, and nothing blocks (`docs/01` §5): a new touch cancels all of it at once. */
export interface RejectedStroke {
  /** How long the ink stays as dark as it was drawn, so the child sees what they made. */
  readonly letGoAtMs: number
  /** How long it takes to fade to `REJECTED_INK_OPACITY`; 0 under reduced motion, where it just changes. */
  readonly fadeMs: number
  /** When the pale ink is cleared and the way is free to start again. */
  readonly clearAtMs: number
  /** After two tries he shows it again with the guide back, once the page is clear. */
  readonly showAgainAtMs: number | null
}

/** How faint the rejected ink gets before it clears (the paper stays readable under it). */
export const REJECTED_INK_OPACITY = 0.14
/** Not a greeting (`wave`) and not a cheer: a short startled "uy", with his eyes on the start. */
export const REJECTED_ACT: ActName = 'scare'
export const REJECTED_ACT_SECONDS = 0.8

/** The ink's fade, ms: none under reduced motion, where it simply changes. */
export function rejectedFadeMs(reducedMotion: boolean): number {
  return reducedMotion ? 0 : 1000
}

export function rejectedStroke(fails: number, reducedMotion: boolean): RejectedStroke {
  const letGoAtMs = 700
  const fadeMs = rejectedFadeMs(reducedMotion)
  const clearAtMs = letGoAtMs + (reducedMotion ? 900 : fadeMs + 150)
  return { letGoAtMs, fadeMs, clearAtMs, showAgainAtMs: notebookHelpFor(fails) === 'show-again' ? clearAtMs : null }
}

/** A phone held sideways (844x390): the page is height-limited, so a tall letter reaches up to the
 *  progress bar and there is no free corner for Pulpito. */
export const SHORT_NOTEBOOK_PX = 480
/** The sheet's vertical window with a little paper added above it on a short screen, so a tall
 *  letter's loop clears the progress bar. Unchanged on any larger screen. */
export function notebookBandFor(band: { y: number; height: number }, viewportHeight: number): { y: number; height: number } {
  if (viewportHeight >= SHORT_NOTEBOOK_PX) return band
  const extra = band.height * 0.07
  return { y: band.y - extra, height: band.height + extra }
}

/** Where the writing ends: the last point of its last long stroke. A dot, a cross or an accent
 *  goes on afterwards and is not the end; the second line of an `x` is. */
export function writingEnd(strokes: readonly (readonly Point[])[]): Point | undefined {
  const lengthOf = (s: readonly Point[]): number =>
    s.reduce((sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y)), 0)
  const longest = Math.max(...strokes.map(lengthOf))
  const last = [...strokes].reverse().find((s) => lengthOf(s) >= longest * 0.35)
  return last?.[last.length - 1]
}

const EXIT_TAIL = 46

/** Where the sign for a high exit goes: on the letter's last point, with a dotted
 *  stub running on along its last heading, toward where the next letter would be. */
export function exitCueOf(polyline: readonly Point[]): { x: number; y: number; tail: string } | undefined {
  if (polyline.length < 2) return undefined
  const end = polyline[polyline.length - 1]
  let i = polyline.length - 2
  while (i > 0 && Math.hypot(end.x - polyline[i].x, end.y - polyline[i].y) < 24) i--
  const dx = end.x - polyline[i].x
  const dy = end.y - polyline[i].y
  const len = Math.hypot(dx, dy) || 1
  const tx = end.x + (dx / len) * EXIT_TAIL
  const ty = end.y + (dy / len) * EXIT_TAIL
  return { x: end.x, y: end.y, tail: `M${end.x} ${end.y}L${tx.toFixed(1)} ${ty.toFixed(1)}` }
}

/** A small direction mark on a guide: where it sits and where the stroke is heading there, in degrees. */
export interface DirectionMark {
  readonly x: number
  readonly y: number
  readonly angle: number
}

/** Chevrons along a polyline at regular arc distances, each pointing the way the stroke goes
 *  (`docs/25`: numbered arrow cues). The first and last stretch stay clear, because the start dot
 *  and the end ring are already there. */
export function directionMarks(polyline: readonly Point[], spacing = 78, clearEnds = 46): DirectionMark[] {
  const marks: DirectionMark[] = []
  if (polyline.length < 2) return marks
  let total = 0
  for (let i = 1; i < polyline.length; i++) total += Math.hypot(polyline[i].x - polyline[i - 1].x, polyline[i].y - polyline[i - 1].y)
  if (total <= clearEnds * 2) return marks
  // Spread whatever room there is evenly, so the marks are not bunched at one end.
  const room = total - clearEnds * 2
  const count = Math.max(1, Math.round(room / spacing))
  const step = room / count
  let next = clearEnds + step / 2
  let walked = 0
  for (let i = 1; i < polyline.length && marks.length < count; i++) {
    const a = polyline[i - 1]
    const b = polyline[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    while (len > 0 && walked + len >= next && marks.length < count) {
      const t = (next - walked) / len
      marks.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      })
      next += step
    }
    walked += len
  }
  return marks
}

/** Where the number of a stroke goes: beside its start dot, on the side the stroke comes from. */
export function startNumberAt(polyline: readonly Point[], offset = 40): { x: number; y: number } | undefined {
  if (polyline.length < 2) return undefined
  const start = polyline[0]
  let i = 1
  while (i < polyline.length - 1 && Math.hypot(polyline[i].x - start.x, polyline[i].y - start.y) < 24) i++
  const dx = polyline[i].x - start.x
  const dy = polyline[i].y - start.y
  const len = Math.hypot(dx, dy) || 1
  // Behind the start, so it never sits on the line the child is about to follow.
  return { x: start.x - (dx / len) * offset, y: start.y - (dy / len) * offset }
}

/** How far the model must move to sit over the child's ink: centre to centre, so the two shapes
 *  can be compared whatever the child's place on the line. */
export function compareShift(
  model: readonly Point[],
  ink: ReadonlyArray<ReadonlyArray<Point>>,
): { dx: number; dy: number } {
  const own = ink.flat()
  if (model.length === 0 || own.length === 0) return { dx: 0, dy: 0 }
  const centre = (pts: readonly Point[]): { x: number; y: number } => {
    const xs = pts.map((p) => p.x)
    const ys = pts.map((p) => p.y)
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  }
  const a = centre(model)
  const b = centre(own)
  return { dx: Math.round(b.x - a.x), dy: Math.round(b.y - a.y) }
}

/** Ink as a path, for the strokes of a slot that stay on the line. */
export function inkPathD(strokes: ReadonlyArray<ReadonlyArray<Point>>): string {
  return strokes
    .filter((s) => s.length > 0)
    .map((s) => 'M' + s.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L'))
    .join('')
}

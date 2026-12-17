// The small decisions of a letter step in the notebook, pure, so they can be tested
// without simulating a pointer: what he says after a stroke, when a stuck child gets
// help, and where the sign for a high exit goes.
import type { LevelAttempt } from '../game/types'
import type { Point } from '../letters/types'
import type { NotebookStep } from '../levels/types'
import type { ActName } from '../puppet/actor'

/** Spoken and never written; names the gesture, never the fault (`docs/03` §7). */
export function letterCoachLine(attempt: LevelAttempt, step: NotebookStep): string {
  const written = step === 'copy' || step === 'memory'
  if (attempt.wrongDirection) {
    return written ? 'Probá girando para el otro lado.' : 'Probá para el otro lado: arrancá en el puntito verde.'
  }
  if (attempt.backAndForth) return 'Despacito y para adelante, sin ir y volver.'
  if (attempt.extraLifts > 0) return 'Casi. Esta vez sin levantar el dedo.'
  if (attempt.failedPillar === 'accuracy') {
    return written ? 'Casi. Mirá la letra marrón y hacé una igual.' : 'Por adentro del caminito, despacito.'
  }
  if (attempt.failedPillar === 'direction') return 'Seguí hasta el final, sin levantar el dedo.'
  if (attempt.failedPillar === 'fluency') return 'Vas bien. Más parejito, sin frenar.'
  return 'Probá una vez más, tranquilo.'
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

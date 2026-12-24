// Attempt evaluation (docs/08 section 3, docs/02 section 5) — the one engine
// every phase shares. A maze path, a pre-cursive garland, a letter and a whole
// word are the same thing here: a target path, a corridor width and a set of
// rules.
//
//   aprobado = precisión ≥ minAccuracy
//            ∧ (¬enforceOrder ∨ (orden correcto ∧ ¬giro invertido))
//            ∧ (¬mustBeContinuous ∨ un solo trazo)
//            ∧ fluidez ≥ minFluency
//
// The three pillars are returned as THREE INDEPENDENT NUMBERS, never an
// average: a child with high accuracy and low fluency is drawing the letter,
// and that is exactly the problem this app exists to detect (docs/02 5.3).
import { resample } from '../canvas/resample'
import { checkBackAndForth } from '../canvas/validation/backAndForth'
import { checkCheckpointOrder } from '../canvas/validation/checkpoints'
import { K, TolPen, TolTouch } from '../canvas/validation/constants'
import { abruptTurnCount, fluencyScore } from '../canvas/validation/fluency'
import { score } from '../canvas/validation/score'
import type { TracePoint } from '../canvas/useTraceInput'
import type { Point } from '../letters/types'
import { revealScore } from '../levels/revealGrid'
import { spineScore } from '../levels/spines'
import { waypointScore } from '../levels/waypoints'
import type { LevelTarget } from '../levels/types'
import { MAX_SQUATNESS, alignFreehand, dropStrayInk, fullDots, squatness } from './freehand'
import type { LevelAttempt } from './types'

/** Total arc length of a point list — the sum of consecutive chord distances. */
function strokeLength(points: ReadonlyArray<Point>): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }
  return total
}

/**
 * Accuracy-scoring points for possibly MULTIPLE strokes, arc-length-
 * proportioned PER STROKE — `resample` never sees the gap between two
 * strokes as if it were drawn ink.
 *
 * `resample(all, k)` on the naive concatenation of every stroke's points
 * treats a deliberate pen lift (`rules.mustBeContinuous: false` — e.g. one
 * route per art-corridor piece, `snake1..4`) as arc length: with `k` fixed
 * samples laid out over the WHOLE concatenated length, a wide gap between
 * two strokes (the snake pieces sit ~350-475 viewBox units apart on the
 * sheet, each piece's own route only 320-640 units long) starves the real
 * strokes of samples and wastes the rest scoring empty sand between the
 * pieces — nowhere near `target.ideal`. This is the actual cause of
 * "snakes: impossible to pass": even a mathematically perfect trace of the
 * engine's own `target.routes` (every snake piece's own centreline, exactly)
 * scored accuracy 52, below `snake1`'s `minAccuracy: 55` — about a third of
 * `K`'s 64 samples landed in the two inter-snake gaps, tens of viewBox units
 * from any ideal-band point. The art itself was never misaligned; the score
 * was measuring the child's ability to draw a fourth, imaginary snake made
 * of empty sand between the real three.
 *
 * A single stroke takes the exact previous path — `resample(stroke, k)` —
 * so every existing single-stroke level scores bit-for-bit the same as
 * before this fix.
 */
export function resampleForScoring(strokes: ReadonlyArray<ReadonlyArray<Point>>, k: number): Point[] {
  if (strokes.length <= 1) return resample(strokes[0] ? [...strokes[0]] : [], k)
  const lengths = strokes.map(strokeLength)
  const total = lengths.reduce((a, b) => a + b, 0)
  if (total === 0) return []
  const out: Point[] = []
  for (let i = 0; i < strokes.length; i++) {
    const stroke = strokes[i]
    if (stroke.length < 2 || lengths[i] === 0) continue
    const share = Math.max(2, Math.round((k * lengths[i]) / total))
    out.push(...resample([...stroke], share))
  }
  return out
}

/**
 * Corridor width the DESIGN-FIXED tolerances were calibrated against (the
 * letter pipeline's ±8px band inside a ~80px letter corridor). A level's
 * tolerance scales linearly from here.
 */
const REFERENCE_CORRIDOR = 80

/**
 * Bounds on `corridorWidth / REFERENCE_CORRIDOR` (docs/02 section 5.1).
 *
 * FLOOR — a narrow corridor makes the SHAPE legible (a 40px channel is what
 * lets an `a` still read as an `a`); it must not also make the level
 * impossible. Unclamped, a 40px corridor would score a touch attempt at
 * `26 · 0.5 = 13` viewBox units, i.e. STRICTER than the stylus tolerance, for a
 * six-year-old's fingertip. `docs/01` principle 3 forbids exactly that
 * frustration, and `docs/02` 5.1 already says it outright: the finger of a
 * six-year-old is not a stylus. 0.7 keeps touch at ~18 units, comfortably above
 * `TolPen`.
 *
 * CEILING — the adaptive widening (docs/02 section 6) can reach a 260px
 * corridor; past 2.5 the cloud is so forgiving that any scribble in the
 * neighbourhood scores 100 and the accuracy pillar stops meaning anything.
 */
const MIN_TOLERANCE_SCALE = 0.7
const MAX_TOLERANCE_SCALE = 2.5

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/**
 * Accuracy tolerance for a level: the design-fixed pointer tolerance scaled by
 * the corridor, clamped to `[0.7, 2.5]`.
 */
export function toleranceFor(corridorWidth: number, pointerType: string): number {
  const scale = clamp(
    corridorWidth / REFERENCE_CORRIDOR,
    MIN_TOLERANCE_SCALE,
    MAX_TOLERANCE_SCALE,
  )
  return (pointerType === 'touch' ? TolTouch : TolPen) * scale
}

/** Nothing usable was captured: fail every pillar, blame accuracy. */
function emptyAttempt(extraLifts: number): LevelAttempt {
  return {
    accuracy: 0,
    directionOk: false,
    wrongDirection: false,
    fluency: 0,
    extraLifts,
    approved: false,
    failedPillar: 'accuracy',
  }
}

/**
 * Evaluate one attempt against a level target.
 *
 * `strokes` are the captured strokes in temporal order — one entry for a
 * continuous trace, more when the child lifted the finger. `pointerType` comes
 * straight from the pointer event: a six-year-old's finger is not a stylus
 * (docs/02 5.1), so `touch` gets the wider tolerance.
 *
 * Accuracy is scored against the level's corridor, NOT the letter-grade
 * tolerance: a phase-1 maze is 110px wide and a letter is 75px, so scoring both
 * at `TolPen` would make the wide, forgiving levels the HARDEST ones. The
 * tolerance scales with `corridorWidth / 80`, CLAMPED to `[0.7, 2.5]`
 * ({@link toleranceFor}).
 */
export function evaluateLevel(
  strokes: ReadonlyArray<ReadonlyArray<TracePoint>>,
  target: LevelTarget,
  pointerType: string,
): LevelAttempt {
  const { rules } = target.config

  // The pillars read ONE continuous point list; the stroke COUNT is what the
  // fluency pillar reads separately.
  const all: TracePoint[] = []
  for (const stroke of strokes) for (const p of stroke) all.push(p)

  const allowedStrokes = rules.mustBeContinuous ? 1 : (rules.strokeCount ?? (strokes.length || 1))

  // ── Nivel libre: el pilar de precisión es COBERTURA (o el veló revelado) ───
  // A `free` level has no target path (docs/08 section 5), so "did it stay on
  // the route" has no referent. What the warm-up trains is reach, so accuracy
  // reports how much of the sheet the stroke visited (`levels/coverage.ts`) —
  // or, for a reveal-grid level (`levels/revealGrid.ts`, design.md §4.3), the
  // cleared fraction or the hidden-object latch. `revealScore` delegates to
  // `coverageScore` unchanged when the level carries no `reveal` field, which
  // is what keeps `f1-libre` bit-identical. The direction pillar is satisfied
  // by construction: with no checkpoints there is no wrong way round, and
  // failing a child for it would be inventing an error the level does not
  // have (docs/01 principle 2).
  if (target.config.kind === 'free') {
    // A hedgehog level's own per-stroke scorer (`radial-spines`
    // capability), ahead of the bee family's errand-shaped scorer
    // (`free-trail-waypoints`); `revealScore` stays the bit-identical
    // fallback for every level that predates either field — `f1-libre` and
    // the twelve reveal-grid levels alike.
    const accuracy = target.config.spines
      ? spineScore(strokes, target.config.spines)
      : target.config.waypoints
        ? waypointScore(strokes, target.config.waypoints)
        : revealScore(strokes, target.config, target.viewBoxWidth)
    const { fluency, extraLifts } = fluencyScore(strokes, allowedStrokes)
    const accuracyOk = accuracy >= rules.minAccuracy
    const fluencyOk = fluency >= rules.minFluency
    return {
      accuracy,
      directionOk: true,
      wrongDirection: false,
      fluency,
      extraLifts,
      approved: accuracyOk && fluencyOk,
      failedPillar: accuracyOk ? (fluencyOk ? null : 'fluency') : 'accuracy',
    }
  }

  if (all.length < 2) {
    return emptyAttempt(Math.max(0, strokes.length - allowedStrokes))
  }

  // A step written from a model or from memory has no corridor to stay in, so
  // the shape is judged wherever on the page it landed (`game/freehand.ts`).
  // A tap or flick apart from the letter is neither judged nor counted as a lift.
  const freehand = target.config.notebook?.freehand === true
  // A letter with a dot or a cross is several strokes, the last ones short on purpose: the
  // dot must not be taken for a tap, and the box the writing is fitted to is the whole letter.
  const penLifts = target.routes.length - 1
  const written = freehand && penLifts === 0 ? dropStrayInk(strokes) : strokes
  const model = penLifts > 0 ? target.routes.map((route) => route.polyline) : target.polyline
  const shaped = freehand && penLifts > 0 ? fullDots(written, target.routes.map((r) => r.polyline)) : written
  const judged = freehand ? alignFreehand(shaped, model) : strokes
  const tooFlat = freehand && squatness(shaped, model) > MAX_SQUATNESS
  const judgedAll: Point[] = judged.flat()

  // ── Pilar 1: precisión — ¿se mantuvo dentro del camino? ────────────────────
  const tolerance = toleranceFor(target.corridorWidth, pointerType)
  const accuracy = Math.round(score(resampleForScoring(judged, K), target.ideal, tolerance))

  // ── Pilar 2: sentido — ¿el recorrido fue en el orden correcto? ─────────────
  const order = checkCheckpointOrder(judgedAll, target.checkpoints)
  // When the level does not enforce order the pillar cannot block approval, but
  // the real flag is KEPT: an inverted turn still earns its coaching message.
  // On a letter, reaching every zone in turn is not enough: a zigzag crosses the
  // route at each of them (`docs/25` P1-1). Only letters ask: everywhere else
  // the corridor is the exercise, and how the child got through is their own.
  const isLetter = target.config.letters.length > 0
  // The body is what is read for going to and fro: a dot or a cross is not on its route.
  const body = penLifts > 0 ? judged.slice(0, Math.max(1, judged.length - penLifts)) : judged
  const toAndFro = isLetter && checkBackAndForth(body, target.polyline).backAndForth
  const directionOk = rules.enforceOrder ? order.orderPassed && !toAndFro : true
  const wrongDirection = order.wrongDirection

  // ── Pilar 3: fluidez — ¿fue un movimiento o fueron muchos? ─────────────────
  const { fluency, extraLifts } = fluencyScore(written, allowedStrokes, {
    expectedTurns: abruptTurnCount(target.polyline),
  })

  const accuracyOk = accuracy >= rules.minAccuracy && !tooFlat
  const orderOk = directionOk && !(rules.enforceOrder && wrongDirection)
  const fluencyOk = fluency >= rules.minFluency
  const approved = accuracyOk && orderOk && fluencyOk

  // First failing pillar, in the order the child should fix them: staying on
  // the path comes before going the right way, which comes before rhythm.
  const failedPillar: LevelAttempt['failedPillar'] = approved
    ? null
    : !accuracyOk
      ? 'accuracy'
      : !orderOk
        ? 'direction'
        : 'fluency'

  return {
    accuracy,
    directionOk,
    wrongDirection,
    fluency,
    extraLifts,
    approved,
    failedPillar,
    ...(toAndFro ? { backAndForth: true } : {}),
  }
}

// Free word building (letter-combinations spec): buildWord(names) composes an
// ORDERED word of registered, word-eligible letters into ONE continuous
// `enlazada` LetterConfig — n=1 passes the registry config through unchanged.
// Each subsequent letter's placement is chosen by the PREVIOUS member's exit
// kind (design.md Decision 2 — hybrid seam):
//  - `baseline-right` (default): placed entry = round2(prevExit − 20px·u),
//    u = normalize(prevExit − entryNatural) — the chord formula, unchanged.
//  - `mid-right` / `top-right` (b e o v w): placed entry stays at the next
//    letter's OWN natural entry height (dy === 0, horizontal-only translate,
//    SEAM_GAP reused as the horizontal magnitude) — the connector Bézier
//    absorbs the full vertical travel.
// Its main segment is split from the tail via the shared `splitMainTail`
// (svgLetter.ts): cut at the stored `mainEndArc` (arc-walk over the
// flattened translated `d`) or at `d` end when absent. A cubic-Bézier
// connector — P0 = previous effective exit, P3 = placed entry, tangents from
// the joining strokes' last/first ~3 polyline points, control arms
// |P3−P0|/3 — bridges every seam sampled into exactly 24 uniform `L` steps
// (skipped when |P3−P0| < 1px).
//
// Effective exit per letter: `x` → its second diagonal end (d end); `t/i/j/f`
// → their MAIN end (`anchors.exit` — the deferred dot/cross/crossbar is
// appended AFTER every letter and connector, in word order; `f` is
// single-subpath today, so its effective exit resolves identically to the
// single-subpath case — design.md Decision 4); any single-subpath letter →
// d end. The stored `d` remains a SINGLE-M polyline, never split by M, so
// guided/free trace and evaluate consume the word unchanged. Error strings
// in Spanish, house style.
import { DEFERRED_SECONDARY_CHARS, baseCharOf, exitKindFor, type ExitKind } from './anchors'
import { LETTER_REGISTRY } from './registry'
import {
  flattenPathD,
  isWordEligible,
  pathFromPoints,
  polylineLength,
  splitMainTail,
  transformPathD,
} from './svgLetter'
import type { AnimationStep, LetterCheckpoint, LetterConfig, Point } from './types'

/** Shortest horizontal run (px) between a BASELINE exit and the next letter's trimmed
 * start: the next letter's flat baseline lead-in is dropped (its upstroke starts
 * here), so the seam is one short continuous swing, never a retraced overlap. */
export const JOIN_RUN = 40
/** Horizontal run (px) of a bridge join from a top/mid exit to the next
 * letter's first stroke. */
export const BRIDGE_RUN = 30
/** The same run into a tall loop (l b h k f): its stem comes down well to the left of the
 * rise the bridge meets, and with less room it lands on top of the letter before. */
const TALL_LOOP_RUN = 78
/** And it meets that rise higher, so the bridge climbs: a level one reads as the bar of a `t`. */
const TALL_LOOP_RISE = 66
const TALL_LOOP_CHARS: ReadonlySet<string> = new Set([...'bfhkl'])
/** A bridge enters the next letter's rising stroke this far ABOVE the exit
 * height when that stroke gets there (tall letters), so the seam rises
 * monotonically and never dips under the exit. */
const BRIDGE_RISE = 30
/** Lead-in trimmed from the next letter: points within this many px of its
 * entry height count as the flat baseline lead-in. With JOIN_RUN it leaves the seam room
 * to turn from the baseline into the rise without a corner. */
const LEAD_IN_BAND = 28
/** The hump of the next letter (m n a c ...) is entered this far above the exit, so the
 * bridge keeps rising into it instead of flattening out right before the top. */
const HUMP_RISE = 8
/** Letters a top/mid exit does not enter along the top, and the height over the baseline
 * (px) at which it meets their rising stroke instead. The bridge sags on its way there:
 *  - `e` is a loop inside the x-height: entered along the top it loses the loop (a `c`);
 *  - the rest open on a pointed top, which a flat bridge would run into sideways. */
const SAG_ENTRY_RISE: Readonly<Record<string, number>> = {
  e: 76,
  ...Object.fromEntries([...'ijprsuwy'].map((char) => [char, 92])),
}
/** Where a sagging bridge meets that stroke, px to the right of where the untrimmed exit
 * would have ended, so the letter clears the body it comes from. */
const SAG_RUN = 22
/** An `e` is met on the far side of its loop, so its near side needs that much more room. */
const LOW_LOOP_RUN = 82
/** Downward slope (unit tangent y) at which a sagging bridge leaves the exit's dip. */
const SAG_LEAVE_SLOPE = 0.35
/** A cubic-Bézier connector is sampled into exactly this many uniform `L` steps. */
const CONNECTOR_STEPS = 24
/** Perpendicular half-width of the connector ideal band (px), like the pipeline. */
const CONNECTOR_BAND = 8
/** Connectors closer than 1px are exact placements — no bridge segment. */
const CONNECTOR_MIN_ARM = 1
/** Bézier control arm as a fraction of the seam chord (longer = rounder seam). */
const CONNECTOR_ARM = 0.45
/** Share of the way to the corner of the two strokes' lines, when they have one ahead. */
const CORNER_SHARE = 0.62

/** Round to 2 decimals — the `d`/anchors precision of pathFromPoints. */
function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Round to 1 decimal — the checkpoint/ideal precision of generateCheckpoints. */
function round1(n: number): number {
  return Math.round(n * 10) / 10
}

/** Unit vector of `v`; degenerate vectors fall back to +X (design seam fallback). */
function normalize(v: Point): Point {
  const len = Math.hypot(v.x, v.y)
  if (len < 1e-9) return { x: 1, y: 0 }
  return { x: v.x / len, y: v.y / len }
}

/** Index of the polyline vertex nearest `target` (single-subpath cut at the
 * translated exit anchor — the anchor sits on `d` end, so the cut lands there). */
function nearestVertex(points: Point[], target: Point): number {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < points.length; i++) {
    const d = Math.hypot(points[i].x - target.x, points[i].y - target.y)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

/** Cumulative arc length from the polyline start to the vertex nearest `p`
 * (checkpoint projection — the dense centerline makes the vertex ≈ foot). */
function projectArc(points: Point[], p: Point): number {
  const idx = nearestVertex(points, p)
  let acc = 0
  for (let i = 1; i <= idx; i++) {
    acc += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }
  return acc
}


/** Tangent direction at vertex `i` looking `look` vertices ahead. */
function forwardTangent(points: Point[], i: number, look = 3): Point {
  const j = Math.min(points.length - 1, i + look)
  const k = Math.max(0, j - look)
  return normalize({ x: points[j].x - points[k].x, y: points[j].y - points[k].y })
}

/** First vertex of `points` that has left the flat baseline lead-in: the point
 * from which the letter's own upstroke begins (never past the first quarter). */
export function leadInEnd(points: Point[], entryY: number): number {
  const limit = Math.floor(points.length / 4)
  for (let i = 0; i < limit; i++) {
    if (points[i].y <= entryY - LEAD_IN_BAND) return i
  }
  return 0
}

/**
 * Where a letter is entered from a TOP/MID exit at height `exitY`: a bridge
 * join runs along the exit height into the letter's first stroke, so the
 * baseline lead-in (and the rise to the exit height) is dropped. Candidates, in
 * order, all searched on the initial rising stroke only:
 *  A. the first vertex BRIDGE_RISE above `exitY` (tall letters: l b h k f t d);
 *  B. the first vertex HUMP_RISE above `exitY` (or just at it) whose tangent runs flat to the right (the
 *     hump / top bar of m n a ...);
 *  C. the first rightward vertex slightly under `exitY` (sharp tips: u e i);
 *  D. the highest vertex of that stroke.
 */
export function bridgeEntryIndex(points: Point[], exitY: number, rise = BRIDGE_RISE): number {
  let minY = Infinity
  let end = points.length - 1
  for (let i = 0; i < points.length; i++) {
    if (points[i].y < minY) minY = points[i].y
    if (points[i].y > minY + 25) {
      end = i
      break
    }
  }
  const rightward = (i: number): Point | null => {
    const t = forwardTangent(points, i)
    return t.x > 0.05 ? t : null
  }
  for (let i = 0; i <= end; i++) {
    if (points[i].y <= exitY - rise && rightward(i)) return i
  }
  for (const limit of [exitY - HUMP_RISE, exitY + 3]) {
    for (let i = 0; i <= end; i++) {
      const t = rightward(i)
      if (points[i].y <= limit && t && Math.abs(t.y) <= 0.5) return i
    }
  }
  for (let i = 0; i <= end; i++) {
    if (points[i].y <= exitY + 20 && rightward(i)) return i
  }
  let best = 0
  for (let i = 0; i <= end; i++) if (points[i].y < points[best].y) best = i
  return best
}

/** Where a top/mid exit is left for a sagging bridge: every such exit ends in a small dip
 * and a rise, and the bridge takes over while the dip is still going down. */
export function sagExitIndex(points: Point[]): number {
  let i = points.length - 1
  while (i > 1 && points[i - 1].y >= points[i].y) i--
  while (i > 1 && forwardTangent(points, i - 1, 1).y < SAG_LEAVE_SLOPE) i--
  return i
}

/** A test for "some vertex of `points` is within `reach` of p". The points asked about follow
 *  the same line, so each search starts at the vertex that answered the one before: every word
 *  of the notebook is joined while the app loads, and a full scan per point took seconds. */
function reachTest(points: Point[], reach: number): (p: Point) => boolean {
  let last = 0
  return (p) => {
    for (let k = 0; k < points.length; k++) {
      const i = (last + k) % points.length
      const dx = points[i].x - p.x
      const dy = points[i].y - p.y
      if (dx * dx + dy * dy <= reach * reach) {
        last = i
        return true
      }
    }
    return false
  }
}

/**
 * How far the connector's two control points sit from its ends. Where the two strokes' own
 * lines meet ahead of the exit and behind the entry, the curve turns one way only if both
 * points stay short of that corner, so each goes part of the way to it. Otherwise the seam
 * has to bend twice, and both take the same share of its length.
 */
function connectorArms(p0: Point, t0: Point, p3: Point, t3: Point): [number, number] {
  const gap = Math.hypot(p3.x - p0.x, p3.y - p0.y)
  const cross = t0.x * t3.y - t0.y * t3.x
  if (Math.abs(cross) > 0.1) {
    const dx = p3.x - p0.x
    const dy = p3.y - p0.y
    const ahead = (dx * t3.y - dy * t3.x) / cross
    const behind = (t0.x * dy - t0.y * dx) / cross
    if (ahead > gap * 0.15 && behind > gap * 0.15 && ahead < gap * 1.5 && behind < gap * 1.5) {
      return [ahead * CORNER_SHARE, behind * CORNER_SHARE]
    }
  }
  return [gap * CONNECTOR_ARM, gap * CONNECTOR_ARM]
}

/** Sample the cubic P0→P3 (controls C1, C2) into `steps` uniform points. */
function sampleCubic(p0: Point, c1: Point, c2: Point, p3: Point, steps: number): Point[] {
  const out: Point[] = []
  for (let k = 1; k <= steps; k++) {
    const t = k / steps
    const mt = 1 - t
    out.push({
      x: mt ** 3 * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t ** 3 * p3.x,
      y: mt ** 3 * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t ** 3 * p3.y,
    })
  }
  return out
}

/** What one seam looks like, for tests and the render script. */
export interface SeamDiagnostic {
  from: string
  to: string
  exitKind: ExitKind
  /** Previous letter's effective exit (connector start). */
  exit: Point
  /** Next letter's trimmed start (connector end). */
  entry: Point
  /** Unit tangent of the previous stroke arriving at `exit`. */
  exitTangent: Point
  /** Unit tangent of the next stroke leaving `entry`. */
  entryTangent: Point
  /** The 24 connector samples, ending at `entry`. */
  samples: Point[]
}

/** One concatenation unit of the combined `d`: points plus its demo timing. */
interface Segment {
  points: Point[]
  /** Demo duration in ms: 2600 letter main, 600 secondary, 500 connector. */
  ms: number
}

/** Per-member split results feeding the checkpoint renumbering. */
interface MemberParts {
  cpsMain: LetterCheckpoint[]
  cpsTail: LetterCheckpoint[]
  /** Tail checkpoints that must be numbered LAST (t/i/j), in word order. */
  deferred: boolean
}

/**
 * Build the combined `LetterConfig` for an ordered word:
 *  - `d` = single-`M` polyline: per letter main (cut at mainEndArc / d end),
 *    `x`-style tails immediately after their main, 24-step Bézier connectors
 *    between letters, THEN the deferred `t/i/j` tails in word order.
 *  - checkpoints: member checkpoints split by arc position (≤ mainEndArc →
 *    main), renumbered strictly 1..N in writing order; deferred secondaries
 *    numbered LAST. Names kept.
 *  - ideal: translated member clouds + a ±8px perpendicular band around each
 *    connector sample.
 *  - anchors {first.entry, last effective exit}; family 'enlazada';
 *    theme/strokeWidth/baselineZone from the first member; id 'palabra_'+chars.
 *  - timeline: slide_in (member 0) → one draw_path per segment
 *    (1000/2600/500/600ms cumulative, each `properties: { d }`) → fade_out at
 *    max(delay + duration) + 200.
 *
 * Throws on unknown names and word-ineligible members. n=1 returns the
 * registry config object UNCHANGED (single-letter demo has no properties.d).
 */
export function buildWord(names: string[], seams?: SeamDiagnostic[]): LetterConfig {
  if (names.length === 0) {
    throw new Error('La palabra debe tener al menos 1 letra')
  }
  const members = names.map((name) => {
    const cfg = LETTER_REGISTRY[name]
    if (!cfg) throw new Error(`Letra no configurada: ${name}`)
    if (!isWordEligible(cfg)) {
      throw new Error(`La letra '${name}' no es elegible para formar palabras`)
    }
    return cfg
  })

  const first = members[0]
  if (names.length === 1) return first // n=1 passthrough: registry config unchanged

  const chars = names.join('')
  const segmentOrder: Segment[] = []
  const parts: MemberParts[] = []
  const ideal: Array<readonly [number, number]> = []
  const liftsBefore: number[] = [] // segments that start after a pen lift inside the word
  const deferredTails: Point[][] = [] // t/i/j tails, appended LAST in word order
  let prevExit: Point | null = null // previous member's effective exit
  let prevReach: number | null = null // x its untrimmed exit reached
  let prevChunk: Point[] | null = null // previous member's IMMEDIATE chunk (main [+ tail])

  for (let i = 0; i < members.length; i++) {
    const cfg = members[i]
    const base = baseCharOf(cfg.character)
    const isDeferred = DEFERRED_SECONDARY_CHARS.has(cfg.character)

    // Placement depends on the PREVIOUS member's exit kind. Both kinds DROP the
    // next letter's lead-in (the stretch from its baseline entry to where the
    // join meets its own stroke) so the seam is one continuous stroke:
    //  - baseline exit: the next letter starts at its trimmed upstroke,
    //    at least JOIN_RUN px to the right of the exit (no retrace, no flat plateau);
    //  - top/mid exit (b e o v w): a bridge run at the exit height into the
    //    next letter's first stroke (see bridgeEntryIndex), BRIDGE_RUN px on;
    //  - top/mid exit into an `e` or a pointed top: the bridge sags into
    //    the letter's rise (see SAG_ENTRY_RISE).
    // Never a vertical shift: every letter keeps its ruled-line placement.
    let dx = 0
    let trim = 0
    if (prevExit) {
      const natural = flattenPathD(cfg.pathDefinition.d).points
      const prevKind = exitKindFor(members[i - 1].character)
      if (prevKind === 'baseline') {
        trim = leadInEnd(natural, cfg.anchors.entry.y)
        // A slow rise (e, l) needs the whole run it was drawn with; a quick one, JOIN_RUN.
        const run = Math.max(JOIN_RUN, natural[trim].x - natural[0].x)
        dx = prevExit.x + run - natural[trim].x
      } else if (base in SAG_ENTRY_RISE) {
        const rise = SAG_ENTRY_RISE[base]
        trim = Math.max(0, natural.findIndex((p) => p.y <= cfg.anchors.entry.y - rise))
        dx = (prevReach ?? prevExit.x) + (base === 'e' ? LOW_LOOP_RUN : SAG_RUN) - natural[trim].x
      } else {
        const tallLoop = TALL_LOOP_CHARS.has(base)
        trim = bridgeEntryIndex(natural, prevExit.y, tallLoop ? TALL_LOOP_RISE : BRIDGE_RISE)
        const run = tallLoop ? TALL_LOOP_RUN : BRIDGE_RUN
        dx = prevExit.x + run - natural[trim].x
      }
    }
    const dy = 0

    // Flatten the TRANSLATED stored `d`, then split main/tail through the
    // ONE shared cut (svgLetter.ts's splitMainTail — same helper P4 uses for
    // the solo `segments` render).
    const flat = flattenPathD(transformPathD(cfg.pathDefinition.d, 1, 1, dx, dy))
    const translatedExit = {
      x: round2(cfg.anchors.exit.x + dx),
      y: round2(cfg.anchors.exit.y + dy),
    }
    const mainArc = cfg.pathDefinition.mainEndArc
    const split = splitMainTail(flat.points, mainArc, translatedExit)
    const { tail } = split
    // Drop the lead-in the join replaces (nothing for the first letter).
    const next = members[i + 1]
    const sags =
      next !== undefined &&
      exitKindFor(cfg.character) !== 'baseline' &&
      baseCharOf(next.character) in SAG_ENTRY_RISE
    // ... and the rise of a high exit that a sagging bridge replaces.
    const mainEnd = sags ? sagExitIndex(split.main) + 1 : split.main.length
    const main = split.main.slice(trim, mainEnd)
    const placed: Point | null = prevExit ? main[0] : null
    let trimArc = 0
    for (let k = 1; k <= trim; k++) {
      trimArc += Math.hypot(
        flat.points[k].x - flat.points[k - 1].x,
        flat.points[k].y - flat.points[k - 1].y,
      )
    }

    // Effective exit for the NEXT seam: x → d end; deferred → main end
    // (translated exit anchor); single-subpath → d end (identical values).
    const effectiveExit = sags
      ? main[main.length - 1]
      : isDeferred
        ? translatedExit
        : flat.points[flat.points.length - 1]
    const keptArc = sags ? polylineLength(flat.points.slice(0, mainEnd)) : Infinity

    // Checkpoints split by arc position on the translated flat.
    const cpsMain: LetterCheckpoint[] = []
    const cpsTail: LetterCheckpoint[] = []
    for (const cp of cfg.pathDefinition.checkpoints) {
      const tcp: LetterCheckpoint = {
        ...cp,
        x: round1(cp.x + dx),
        y: round1(cp.y + dy),
      }
      const arc = projectArc(flat.points, { x: tcp.x, y: tcp.y })
      if (arc < trimArc || arc > keptArc) continue // inside a dropped lead-in or exit
      if (mainArc === undefined || arc <= mainArc) cpsMain.push(tcp)
      else cpsTail.push(tcp)
    }
    parts.push({ cpsMain, cpsTail, deferred: isDeferred })

    // Translate the member's ideal cloud (the full stroke incl. secondaries —
    // the scoring target is the whole letter).
    const kept = [...main, ...tail]
    const reachable = reachTest(kept, CONNECTOR_BAND + 1)
    const memberIdeal: Array<readonly [number, number]> = cfg.pathDefinition.ideal
      .map(([x, y]) => [round1(x + dx), round1(y + dy)] as const)
      // Ideal points of the dropped lead-in would be unreachable ink.
      .filter(
        ([x, y]) => (trim === 0 && !sags) || reachable({ x, y }),
      )
    ideal.push(...memberIdeal)

    // Connector from the PREVIOUS member's effective exit to THIS member's
    // placed entry (emitted BEFORE this member's main, so `d` bridges in
    // writing order). Skipped when the placed entry sits on the exit (<1px —
    // exact placement, no bridge). `placed`/`prevChunk` exist from i ≥ 1.
    if (placed && prevChunk && prevExit) {
      const p0 = prevExit
      const gap = Math.hypot(placed.x - p0.x, placed.y - p0.y)
      if (gap >= CONNECTOR_MIN_ARM) {
        const t0 = normalize({
          x: prevChunk[prevChunk.length - 1].x - prevChunk[prevChunk.length - 3].x,
          y: prevChunk[prevChunk.length - 1].y - prevChunk[prevChunk.length - 3].y,
        })
        const t3 = normalize({
          x: main[2].x - main[0].x,
          y: main[2].y - main[0].y,
        })
        const [arm0, arm3] =
          exitKindFor(members[i - 1].character) === 'baseline' ? connectorArms(p0, t0, placed, t3) : [gap * CONNECTOR_ARM, gap * CONNECTOR_ARM]
        const c1 = { x: p0.x + arm0 * t0.x, y: p0.y + arm0 * t0.y }
        const c2 = { x: placed.x - arm3 * t3.x, y: placed.y - arm3 * t3.y }
        const steps = sampleCubic(p0, c1, c2, placed, CONNECTOR_STEPS)
        segmentOrder.push({ points: steps, ms: 500 })
        seams?.push({
          from: members[i - 1].character,
          to: cfg.character,
          exitKind: exitKindFor(members[i - 1].character),
          exit: p0,
          entry: placed,
          exitTangent: t0,
          entryTangent: t3,
          samples: steps,
        })

        // Ideal: ±8px perpendicular band around each of the 24 samples.
        for (let s = 0; s < steps.length; s++) {
          const prevPt = s > 0 ? steps[s - 1] : p0
          const nextPt = s < steps.length - 1 ? steps[s + 1] : placed
          const ex = nextPt.x - prevPt.x
          const ey = nextPt.y - prevPt.y
          const len = Math.hypot(ex, ey) || 1
          const nx = -ey / len
          const ny = ex / len
          const c = steps[s]
          ideal.push([round1(c.x + nx * CONNECTOR_BAND), round1(c.y + ny * CONNECTOR_BAND)])
          ideal.push([round1(c.x - nx * CONNECTOR_BAND), round1(c.y - ny * CONNECTOR_BAND)])
        }
      }
    }

    // Immediate segment: main (+ tail unless deferred).
    segmentOrder.push({ points: main, ms: 2600 })
    if (tail.length > 0 && !isDeferred) {
      // The pen lifts inside the word (the second diagonal of an x), and the word goes on from there.
      liftsBefore.push(segmentOrder.length)
      segmentOrder.push({ points: tail, ms: 600 })
    } else if (tail.length > 0) {
      deferredTails.push(tail)
    }

    prevExit = effectiveExit
    prevReach = flat.points[flat.points.length - 1].x
    // The previous member's IMMEDIATE chunk = main + immediate tail (x), i.e.
    // everything pushed this iteration before the connector.
    prevChunk = tail.length > 0 && !isDeferred ? [...main, ...tail] : main
  }

  // Everything up to here is the word's joined stroke (two, when an x lifts the pen on the
  // way); what follows are the dots and crosses left for last.
  const bodies: Point[][] = [[]]
  segmentOrder.forEach((seg, index) => {
    if (liftsBefore.includes(index)) bodies.push([])
    bodies[bodies.length - 1].push(...seg.points)
  })

  // Deferred secondaries (t/i/j), in word order, AFTER every letter+connector.
  for (const tail of deferredTails) {
    segmentOrder.push({ points: tail, ms: 600 })
  }

  // Single-M concatenation.
  const all: Point[] = []
  for (const seg of segmentOrder) for (const p of seg.points) all.push(p)
  const d = pathFromPoints(all)

  // Checkpoint renumbering: main/immediate 1..N in writing order, deferred LAST.
  const checkpoints: LetterCheckpoint[] = []
  let order = 1
  const emit = (cps: LetterCheckpoint[]): void => {
    for (const cp of cps) checkpoints.push({ ...cp, order: order++ })
  }
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    emit(p.cpsMain)
    if (!p.deferred) emit(p.cpsTail)
  }
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].deferred) emit(parts[i].cpsTail)
  }

  // Timeline: slide_in (member 0) → one draw_path per segment, cumulative
  // delays from 1000 → fade_out at max(delay + duration) + 200.
  const timeline: AnimationStep[] = []
  const slideIn = first.animationTimeline.find((s) => s.type === 'slide_in')
  if (slideIn) {
    timeline.push({ ...slideIn, id: `slide_in_${chars}` })
  }
  let t = 1000
  for (let s = 0; s < segmentOrder.length; s++) {
    const seg = segmentOrder[s]
    timeline.push({
      id: `draw_path_${chars}_${s + 1}`,
      type: 'draw_path',
      target: 'ink_demonstration',
      delay: t,
      duration: seg.ms,
      properties: { d: pathFromPoints(seg.points) },
    })
    t += seg.ms
  }
  timeline.push({
    id: `fade_out_${chars}`,
    type: 'fade_out',
    target: 'thematic_asset',
    delay: t + 200,
    duration: 600,
    properties: { opacity: 0.08 },
  })

  return {
    id: `palabra_${chars}`,
    character: chars,
    family: 'enlazada',
    baselineZone: first.baselineZone,
    anchors: {
      entry: first.anchors.entry,
      exit: prevExit ?? first.anchors.exit,
    },
    theme: first.theme,
    pathDefinition: {
      d,
      ideal,
      strokeWidth: first.pathDefinition.strokeWidth,
      checkpoints,
      // A word with a dot or a cross is the joined stroke plus one stroke per pen lift,
      // in writing order (the same shape a single `t` or `i` carries). Absent otherwise.
      ...(deferredTails.length > 0 || bodies.length > 1
        ? {
            mainEndArc: round2(polylineLength(bodies[0])),
            segments: [...bodies.map((body) => pathFromPoints(body)), ...deferredTails.map((tail) => pathFromPoints(tail))],
          }
        : {}),
    },
    animationTimeline: timeline,
  }
}
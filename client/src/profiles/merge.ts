// Combining two copies of one child's progress (this device's and the server's)
// without ever losing anything the child earned.
//
// `mergeSnapshots` is a join: commutative, associative and idempotent, so the order
// devices meet in never matters and merging twice changes nothing. Rules, per store:
//
//   levels         union of level ids. Per record every "best" field is the max:
//                  bestAccuracy, bestFluency, attempts, approvals. They are totals/bests, so the
//                  max never double-counts a play that both copies already hold (a sum would),
//                  and an approval is never lost. The remaining fields describe the
//                  CURRENT state of the level (streaks, the adaptive corridor widthFactor, recent
//                  durations): they come, as one block, from the copy with more attempts
//                  (ties: the smaller JSON), i.e. the copy that played last.
//   progress       the old letter workbench: per id, the max.
//   traced         the keepsake line of each adventure. Per adventure the NEWER copy wins
//                  (`at`, stamped when saved; a copy without one counts as oldest); ties: the
//                  copy with more points, then the smaller JSON. A keepsake is replaced as a
//                  whole, never mixed point by point.
//   writings       same rule, per written letter or word.
//   look           `given` (gifts earned) is the union: a gift is never taken back. Colour and what
//                  he wears come from the newer copy (same `at` rule).
//   notebookOpened true if either copy opened it.
//   lastDay        the later day (`YYYY-MM-DD` sorts as text): a page settled on one device is settled on all.
//   face           the animal and colour; whichever copy has one (both: the smaller JSON).
//   origin         the smaller id, so the result does not depend on argument order. A caller
//                  should detect two different origins BEFORE merging: it means two children
//                  drew the same picture key (`sync.ts`).
import type { LevelRecord } from '../game/types'
import type { PulpitoLook } from '../zoo/pulpitoLook'
import type { TracedLine } from '../zoo/tracedLine'
import type { Writing } from '../zoo/notebookWriting'

export const SNAPSHOT_VERSION = 1

export interface Snapshot {
  readonly v: typeof SNAPSHOT_VERSION
  readonly origin: string
  readonly updatedAt: number
  readonly levels: Readonly<Record<string, LevelRecord>>
  readonly progress: Readonly<Record<string, number>>
  readonly traced: Readonly<Record<string, TracedLine>>
  readonly writings: Readonly<Record<string, Writing>>
  readonly look: PulpitoLook | null
  readonly notebookOpened: boolean
  /** The animal and colour the child picked, so every device shows the same face. Fixed at creation. */
  readonly face: { readonly animal: string; readonly colour: string } | null
  /** The local day the notebook page was last settled (`zoo/dailyPage.ts`). Absent when never stamped. */
  readonly lastDay?: string
}

const json = (value: unknown): string => JSON.stringify(value)
const atOf = (entry: { at?: number } | null | undefined): number => entry?.at ?? 0

/** The block of a record that describes the current state, in one comparable string. */
const stateOf = (r: LevelRecord): string => json([r.streakFail, r.streakPass, r.widthFactor, r.durationsMs])

export function mergeLevelRecords(a: LevelRecord, b: LevelRecord): LevelRecord {
  const a0 = a.attempts
  const b0 = b.attempts
  // Total order on (attempts, state): the state of the maximal one is taken whole.
  const aWins = a0 !== b0 ? a0 > b0 : stateOf(a) <= stateOf(b)
  const state = aWins ? a : b
  return {
    bestAccuracy: Math.max(a.bestAccuracy, b.bestAccuracy),
    bestFluency: Math.max(a.bestFluency, b.bestFluency),
    attempts: Math.max(a0, b0),
    approvals: Math.max(a.approvals, b.approvals),
    streakFail: state.streakFail,
    streakPass: state.streakPass,
    widthFactor: state.widthFactor,
    durationsMs: [...state.durationsMs],
  }
}

const pointCount = (strokes: readonly (readonly unknown[])[]): number => strokes.reduce((n, s) => n + s.length, 0)

/** The keepsake to keep when both copies have one: newer, then richer, then the smaller JSON. */
function newerKeepsake<T extends { at?: number; strokes: readonly (readonly unknown[])[] }>(a: T, b: T): T {
  if (atOf(a) !== atOf(b)) return atOf(a) > atOf(b) ? a : b
  const pa = pointCount(a.strokes)
  const pb = pointCount(b.strokes)
  if (pa !== pb) return pa > pb ? a : b
  return json(a) <= json(b) ? a : b
}

function mergeKeyed<T>(a: Readonly<Record<string, T>>, b: Readonly<Record<string, T>>, pick: (x: T, y: T) => T): Record<string, T> {
  const out: Record<string, T> = {}
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id]
    const y = b[id]
    out[id] = x === undefined ? y : y === undefined ? x : pick(x, y)
  }
  return out
}

function canonicalLook(look: PulpitoLook): PulpitoLook {
  return { ...look, given: [...new Set(look.given)].sort() }
}

function mergeLooks(a: PulpitoLook | null, b: PulpitoLook | null): PulpitoLook | null {
  if (!a || !b) {
    const only = a ?? b
    return only ? canonicalLook(only) : null
  }
  const newer = atOf(a) !== atOf(b) ? (atOf(a) > atOf(b) ? a : b) : json(canonicalLook(a)) <= json(canonicalLook(b)) ? a : b
  const at = Math.max(atOf(a), atOf(b))
  return canonicalLook({
    colour: newer.colour,
    worn: newer.worn,
    given: [...a.given, ...b.given],
    ...(at > 0 ? { at } : {}),
  })
}

/** The later of two day stamps as an optional field, so a snapshot without one stays as it was. */
function laterDay(a: string | undefined, b: string | undefined): { lastDay?: string } {
  const day = a && b ? (a >= b ? a : b) : (a ?? b)
  return day ? { lastDay: day } : {}
}

export function mergeSnapshots(a: Snapshot, b: Snapshot): Snapshot {
  return {
    v: SNAPSHOT_VERSION,
    origin: a.origin <= b.origin ? a.origin : b.origin,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    levels: mergeKeyed(a.levels, b.levels, mergeLevelRecords),
    progress: mergeKeyed(a.progress, b.progress, Math.max),
    traced: mergeKeyed(a.traced, b.traced, newerKeepsake),
    writings: mergeKeyed(a.writings, b.writings, newerKeepsake),
    look: mergeLooks(a.look, b.look),
    notebookOpened: a.notebookOpened || b.notebookOpened,
    face: a.face && b.face ? (json(a.face) <= json(b.face) ? a.face : b.face) : (a.face ?? b.face),
    ...laterDay(a.lastDay, b.lastDay),
  }
}

/** `a` already contains everything in `b`: merging would change nothing. */
export function isCovered(a: Snapshot, b: Snapshot): boolean {
  const content = (s: Snapshot): string => json({ ...canonicalize(s), updatedAt: 0 })
  return content(mergeSnapshots(a, b)) === content(a)
}

/** Key order and `given` order made deterministic, for comparison and storage. */
export function canonicalize(snapshot: Snapshot): Snapshot {
  const sortKeys = <T,>(record: Readonly<Record<string, T>>): Record<string, T> =>
    Object.fromEntries(Object.entries(record).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
  return {
    ...snapshot,
    levels: sortKeys(snapshot.levels),
    progress: sortKeys(snapshot.progress),
    traced: sortKeys(snapshot.traced),
    writings: sortKeys(snapshot.writings),
    look: snapshot.look ? canonicalLook(snapshot.look) : null,
  }
}

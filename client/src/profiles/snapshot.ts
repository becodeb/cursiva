// A child's whole progress as one JSON value: what is stored on the server under the
// picture key, and what is read from / written back to the profile's local storage.
// Everything arriving from outside (the server, a corrupt local key) is validated by the
// same parsers the game itself uses, so a bad entry is dropped alone and never poisons a copy.
import { coerceLevelRecord } from '../game/LevelProgressStore'
import type { LevelRecord } from '../game/types'
import { parseLook, type PulpitoLook } from '../zoo/pulpitoLook'
import { parseWriting, type Writing } from '../zoo/notebookWriting'
import { parseTracedLine, type TracedLine } from '../zoo/tracedLine'
import { isProfileAnimal, isProfileColour } from './animals'
import { SNAPSHOT_VERSION, canonicalize, type Snapshot } from './merge'
import { PER_CHILD_KEYS, type StorageLike } from './storage'

const DAY = /^\d{4}-\d{2}-\d{2}$/
const dayFrom = (raw: unknown): { lastDay?: string } => (typeof raw === 'string' && DAY.test(raw) ? { lastDay: raw } : {})

export function emptySnapshot(origin: string, updatedAt = 0): Snapshot {
  return { v: SNAPSHOT_VERSION, origin, updatedAt, levels: {}, progress: {}, traced: {}, writings: {}, look: null, notebookOpened: false, face: null }
}

function readObject(text: string | null): Record<string, unknown> {
  if (!text) return {}
  try {
    const parsed: unknown = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function collect<T>(raw: Record<string, unknown>, parse: (value: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [id, value] of Object.entries(raw)) {
    const parsed = parse(value)
    if (parsed) out[id] = parsed
  }
  return out
}

function lookFrom(raw: unknown): PulpitoLook | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  return parseLook(raw)
}

function faceFrom(raw: unknown): Snapshot['face'] {
  if (typeof raw !== 'object' || raw === null) return null
  const { animal, colour } = raw as Record<string, unknown>
  return isProfileAnimal(animal) && isProfileColour(colour) ? { animal, colour } : null
}

/** Validates anything shaped like a snapshot; `null` when it is not one. */
export function parseSnapshot(value: unknown): Snapshot | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const r = value as Record<string, unknown>
  if (r.v !== SNAPSHOT_VERSION || typeof r.origin !== 'string' || r.origin.length === 0 || r.origin.length > 64) return null
  const obj = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
  const progress: Record<string, number> = {}
  for (const [id, n] of Object.entries(obj(r.progress))) {
    if (typeof n === 'number' && Number.isFinite(n)) progress[id] = Math.max(0, Math.min(100, Math.round(n)))
  }
  return canonicalize({
    v: SNAPSHOT_VERSION,
    origin: r.origin,
    updatedAt: typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0,
    levels: collect<LevelRecord>(obj(r.levels), coerceLevelRecord),
    progress,
    traced: collect<TracedLine>(obj(r.traced), parseTracedLine),
    writings: collect<Writing>(obj(r.writings), parseWriting),
    look: lookFrom(r.look),
    notebookOpened: r.notebookOpened === true,
    face: faceFrom(r.face),
    ...dayFrom(r.lastDay),
  })
}

/** Reads the child's local stores into a snapshot. Never throws. */
export function readSnapshot(storage: StorageLike, origin: string, updatedAt: number, face: Snapshot['face'] = null): Snapshot {
  const read = (key: string): string | null => {
    try {
      return storage.getItem(key)
    } catch {
      return null
    }
  }
  const progress: Record<string, number> = {}
  for (const [id, n] of Object.entries(readObject(read(PER_CHILD_KEYS.progress)))) {
    if (typeof n === 'number' && Number.isFinite(n)) progress[id] = Math.max(0, Math.min(100, Math.round(n)))
  }
  let look: PulpitoLook | null = null
  try {
    const text = read(PER_CHILD_KEYS.look)
    look = text ? lookFrom(JSON.parse(text)) : null
  } catch {
    look = null
  }
  return canonicalize({
    v: SNAPSHOT_VERSION,
    origin,
    updatedAt,
    levels: collect(readObject(read(PER_CHILD_KEYS.levels)), coerceLevelRecord),
    progress,
    traced: collect(readObject(read(PER_CHILD_KEYS.traced)), parseTracedLine),
    writings: collect(readObject(read(PER_CHILD_KEYS.writings)), parseWriting),
    look,
    notebookOpened: read(PER_CHILD_KEYS.notebookOpened) === '1',
    face,
    ...dayFrom(read(PER_CHILD_KEYS.lastDay)),
  })
}

/**
 * Writes a (merged) snapshot into the profile's local stores, stamps untouched.
 * Only stores the snapshot actually has something for are written, so a snapshot can
 * never blank a local key.
 */
export function writeSnapshot(storage: StorageLike, snapshot: Snapshot): void {
  const put = (key: string, value: unknown): void => {
    try {
      storage.setItem(key, JSON.stringify(value))
    } catch {
      // unavailable: the next sync tries again
    }
  }
  if (Object.keys(snapshot.levels).length > 0) put(PER_CHILD_KEYS.levels, snapshot.levels)
  if (Object.keys(snapshot.progress).length > 0) put(PER_CHILD_KEYS.progress, snapshot.progress)
  if (Object.keys(snapshot.traced).length > 0) put(PER_CHILD_KEYS.traced, snapshot.traced)
  if (Object.keys(snapshot.writings).length > 0) put(PER_CHILD_KEYS.writings, snapshot.writings)
  if (snapshot.look) put(PER_CHILD_KEYS.look, snapshot.look)
  if (snapshot.lastDay) {
    try {
      // Never moves a local stamp back: the later day wins on this device too.
      const local = storage.getItem(PER_CHILD_KEYS.lastDay) ?? ''
      if (!DAY.test(local) || local < snapshot.lastDay) storage.setItem(PER_CHILD_KEYS.lastDay, snapshot.lastDay)
    } catch {
      // see above
    }
  }
  if (snapshot.notebookOpened) {
    try {
      storage.setItem(PER_CHILD_KEYS.notebookOpened, '1')
    } catch {
      // see above
    }
  }
}

// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { LevelRecord } from '../game/types'
import { canonicalize, isCovered, mergeLevelRecords, mergeSnapshots, type Snapshot } from './merge'
import { emptySnapshot, parseSnapshot, readSnapshot, writeSnapshot } from './snapshot'
import { PER_CHILD_KEYS, type StorageLike } from './storage'

/** Small deterministic generator (mulberry32), so a failure reproduces. */
function rng(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rec = (over: Partial<LevelRecord> = {}): LevelRecord => ({
  bestAccuracy: 0, bestFluency: 0, attempts: 0, approvals: 0, streakFail: 0, streakPass: 0, widthFactor: 1, durationsMs: [], ...over,
})
const line = (levelId: string, at?: number, points = 2) => ({
  levelId, w: 1, h: 0.5, strokes: [Array.from({ length: points }, (_, i) => [i / 10, 0] as [number, number])], ...(at ? { at } : {}),
})
const writing = (key: string, at?: number, points = 2) => ({
  key, strokes: [Array.from({ length: points }, (_, i) => [i, 0] as [number, number])], ...(at ? { at } : {}),
})
const snap = (over: Partial<Snapshot> = {}): Snapshot => ({ ...emptySnapshot('origin-a', 1), ...over })

function randomSnapshot(next: () => number): Snapshot {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]
  const ids = ['duck-trail1', 'duck-trail2', 'night1', 'fish1', 'monkey3']
  const levels: Record<string, LevelRecord> = {}
  for (const id of ids) {
    if (next() < 0.6) {
      levels[id] = rec({
        bestAccuracy: Math.floor(next() * 100), bestFluency: Math.floor(next() * 100),
        attempts: Math.floor(next() * 6), approvals: Math.floor(next() * 4),
        streakFail: Math.floor(next() * 3), streakPass: Math.floor(next() * 3),
        widthFactor: pick([0.7, 1, 1.4]), durationsMs: next() < 0.5 ? [] : [Math.floor(next() * 9000)],
      })
    }
  }
  const traced: Record<string, ReturnType<typeof line>> = {}
  for (const id of ['duck', 'night']) if (next() < 0.5) traced[id] = line(id, pick([0, 100, 200]), 2 + Math.floor(next() * 3))
  const writings: Record<string, ReturnType<typeof writing>> = {}
  for (const k of ['m', 'a', 'luna']) if (next() < 0.5) writings[k] = writing(k, pick([0, 100, 200]), 2 + Math.floor(next() * 3))
  const gifts = ['bow', 'hat', 'cape', 'scarf'] as never[]
  return snap({
    origin: 'same-origin',
    updatedAt: Math.floor(next() * 1000),
    levels,
    progress: next() < 0.5 ? { a: Math.floor(next() * 100), b: Math.floor(next() * 100) } : {},
    traced,
    writings,
    look: next() < 0.3 ? null : { colour: pick(['naranja', 'rosa', 'azul'] as const), worn: [], given: gifts.filter(() => next() < 0.5), ...(next() < 0.5 ? { at: pick([100, 200]) } : {}) },
    notebookOpened: next() < 0.5,
  })
}

describe('mergeLevelRecords', () => {
  it('takes the best of every best, and never lowers approvals', () => {
    const m = mergeLevelRecords(rec({ bestAccuracy: 90, bestFluency: 40, attempts: 5, approvals: 3 }), rec({ bestAccuracy: 70, bestFluency: 80, attempts: 2, approvals: 1 }))
    expect(m).toMatchObject({ bestAccuracy: 90, bestFluency: 80, attempts: 5, approvals: 3 })
  })
  it('takes the current-state block whole from the copy with more attempts', () => {
    const a = rec({ attempts: 4, streakFail: 2, widthFactor: 1.4, durationsMs: [100] })
    const b = rec({ attempts: 9, streakPass: 1, widthFactor: 0.7, durationsMs: [900, 800] })
    const m = mergeLevelRecords(a, b)
    expect(m).toMatchObject({ streakFail: 0, streakPass: 1, widthFactor: 0.7, durationsMs: [900, 800] })
    expect(mergeLevelRecords(b, a)).toEqual(m)
  })
  it('breaks an attempts tie the same way in both orders', () => {
    const a = rec({ attempts: 3, widthFactor: 1.4 })
    const b = rec({ attempts: 3, widthFactor: 0.7 })
    expect(mergeLevelRecords(a, b)).toEqual(mergeLevelRecords(b, a))
  })
})

describe('mergeSnapshots', () => {
  it('unions levels the other copy never played', () => {
    const m = mergeSnapshots(snap({ levels: { x: rec({ approvals: 2 }) } }), snap({ levels: { y: rec({ approvals: 1 }) } }))
    expect(Object.keys(m.levels).sort()).toEqual(['x', 'y'])
  })
  it('keeps the newer keepsake, and an unstamped one loses to a stamped one', () => {
    const old = snap({ traced: { duck: line('old', undefined, 9) }, writings: { m: writing('m', 100) } })
    const fresh = snap({ traced: { duck: line('fresh', 50, 2) }, writings: { m: writing('m', 200, 2) } })
    const m = mergeSnapshots(old, fresh)
    expect(m.traced.duck.levelId).toBe('fresh')
    expect(m.writings.m.at).toBe(200)
  })
  it('with equal stamps keeps the richer keepsake, then the smaller JSON', () => {
    const rich = snap({ traced: { duck: line('r', 5, 4) } })
    const poor = snap({ traced: { duck: line('p', 5, 2) } })
    expect(mergeSnapshots(rich, poor).traced.duck.levelId).toBe('r')
    expect(mergeSnapshots(poor, rich).traced.duck.levelId).toBe('r')
  })
  it('never takes back a gift, and the look follows the newer copy', () => {
    const a = snap({ look: { colour: 'azul', worn: [], given: ['bow'] as never, at: 100 } })
    const b = snap({ look: { colour: 'rosa', worn: [], given: ['hat'] as never, at: 200 } })
    const m = mergeSnapshots(a, b)
    expect(m.look?.colour).toBe('rosa')
    expect([...(m.look?.given ?? [])].sort()).toEqual(['bow', 'hat'])
    expect(mergeSnapshots(b, a)).toEqual(m)
  })
  it('keeps a look that only one copy has, and the notebook flag if either has it', () => {
    const m = mergeSnapshots(snap({ look: null }), snap({ look: { colour: 'azul', worn: [], given: [] }, notebookOpened: true }))
    expect(m.look?.colour).toBe('azul')
    expect(m.notebookOpened).toBe(true)
  })
  it('takes the max of the old workbench progress', () => {
    expect(mergeSnapshots(snap({ progress: { a: 40, b: 90 } }), snap({ progress: { a: 70 } })).progress).toEqual({ a: 70, b: 90 })
  })
  it('merging with an empty snapshot changes nothing', () => {
    const s = canonicalize(randomSnapshot(rng(42)))
    expect(canonicalize(mergeSnapshots(s, emptySnapshot('same-origin')))).toEqual(s)
  })

  describe('properties over random snapshots', () => {
    const next = rng(2024)
    const samples = Array.from({ length: 200 }, () => [randomSnapshot(next), randomSnapshot(next), randomSnapshot(next)] as const)
    const c = (s: Snapshot) => canonicalize(s)

    it('is commutative', () => {
      for (const [a, b] of samples) expect(c(mergeSnapshots(a, b))).toEqual(c(mergeSnapshots(b, a)))
    })
    it('is idempotent', () => {
      for (const [a] of samples) expect(c(mergeSnapshots(a, a))).toEqual(c(a))
    })
    it('is associative', () => {
      for (const [a, b, d] of samples) {
        expect(c(mergeSnapshots(mergeSnapshots(a, b), d))).toEqual(c(mergeSnapshots(a, mergeSnapshots(b, d))))
      }
    })
    it('merging twice (a device syncing again) changes nothing', () => {
      for (const [a, b] of samples) {
        const once = mergeSnapshots(a, b)
        expect(c(mergeSnapshots(once, b))).toEqual(c(once))
        expect(c(mergeSnapshots(once, a))).toEqual(c(once))
        expect(isCovered(once, a)).toBe(true)
        expect(isCovered(once, b)).toBe(true)
      }
    })
    it('never loses a level, an approval, a best score, a gift or a written letter', () => {
      for (const [a, b] of samples) {
        const m = mergeSnapshots(a, b)
        for (const side of [a, b]) {
          for (const [id, r] of Object.entries(side.levels)) {
            expect(m.levels[id], id).toBeDefined()
            expect(m.levels[id].approvals).toBeGreaterThanOrEqual(r.approvals)
            expect(m.levels[id].attempts).toBeGreaterThanOrEqual(r.attempts)
            expect(m.levels[id].bestAccuracy).toBeGreaterThanOrEqual(r.bestAccuracy)
            expect(m.levels[id].bestFluency).toBeGreaterThanOrEqual(r.bestFluency)
          }
          for (const k of Object.keys(side.writings)) expect(m.writings[k]).toBeDefined()
          for (const k of Object.keys(side.traced)) expect(m.traced[k]).toBeDefined()
          for (const gift of side.look?.given ?? []) expect(m.look?.given).toContain(gift)
        }
      }
    })
  })
})

class Mem implements StorageLike {
  readonly map = new Map<string, string>()
  getItem(k: string) {
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.map.set(k, v)
  }
}

describe('snapshot <-> storage', () => {
  it('reads the local stores, drops corrupt entries alone, and round-trips through write', () => {
    const storage = new Mem()
    storage.setItem(PER_CHILD_KEYS.levels, JSON.stringify({ ok: rec({ approvals: 2 }), bad: 'nope' }))
    storage.setItem(PER_CHILD_KEYS.traced, JSON.stringify({ duck: line('duck', 5), broken: { strokes: 1 } }))
    storage.setItem(PER_CHILD_KEYS.writings, '{corrupt')
    storage.setItem(PER_CHILD_KEYS.notebookOpened, '1')
    const s = readSnapshot(storage, 'o1', 7)
    expect(Object.keys(s.levels)).toEqual(['ok'])
    expect(Object.keys(s.traced)).toEqual(['duck'])
    expect(s.writings).toEqual({})
    expect(s.notebookOpened).toBe(true)
    const copy = new Mem()
    writeSnapshot(copy, s)
    expect(readSnapshot(copy, 'o1', 7)).toEqual(s)
  })
  it('writing an empty snapshot never blanks a local key', () => {
    const storage = new Mem()
    storage.setItem(PER_CHILD_KEYS.levels, '{"a":1}')
    writeSnapshot(storage, emptySnapshot('o'))
    expect(storage.getItem(PER_CHILD_KEYS.levels)).toBe('{"a":1}')
  })
  it('rejects anything that is not a snapshot of this version', () => {
    for (const bad of [null, 5, [], {}, { v: 2, origin: 'x' }, { v: 1 }, { v: 1, origin: '' }, { v: 1, origin: 'x'.repeat(65) }]) expect(parseSnapshot(bad)).toBeNull()
    expect(parseSnapshot({ v: 1, origin: 'x', levels: 'garbage', progress: { a: 'x', b: 250 } })).toMatchObject({ levels: {}, progress: { b: 100 } })
  })
})

describe('the notebook page day stamp', () => {
  it('merges to the later day, stays absent when neither copy has one, and is a join', () => {
    const a = snap({ lastDay: '2026-12-16' })
    const b = snap({ lastDay: '2026-12-17' })
    expect(mergeSnapshots(a, b).lastDay).toBe('2026-12-17')
    expect(mergeSnapshots(b, a)).toEqual(mergeSnapshots(a, b))
    expect(mergeSnapshots(a, a)).toEqual(a)
    expect(mergeSnapshots(a, snap()).lastDay).toBe('2026-12-16')
    expect('lastDay' in mergeSnapshots(snap(), snap())).toBe(false)
  })
  it('travels through storage and the parser, and a later local day is never moved back', () => {
    const storage = new Mem()
    storage.setItem(PER_CHILD_KEYS.lastDay, '2026-12-17')
    const s = readSnapshot(storage, 'o1', 7)
    expect(s.lastDay).toBe('2026-12-17')
    expect(parseSnapshot(JSON.parse(JSON.stringify(s)))?.lastDay).toBe('2026-12-17')
    expect(parseSnapshot({ ...s, lastDay: 'yesterday' })).not.toHaveProperty('lastDay')
    const other = new Mem()
    other.setItem(PER_CHILD_KEYS.lastDay, '2026-12-20')
    writeSnapshot(other, s)
    expect(other.getItem(PER_CHILD_KEYS.lastDay)).toBe('2026-12-20')
    const fresh = new Mem()
    writeSnapshot(fresh, s)
    expect(fresh.getItem(PER_CHILD_KEYS.lastDay)).toBe('2026-12-17')
  })
})

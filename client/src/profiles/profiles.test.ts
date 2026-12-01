// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { activeStorage, activeStorageOrNull, setActiveProfile } from './active'
import { PROFILE_ANIMALS } from './animals'
import { keyAnimals, keyFromWire, keyToWire, randomKey } from './pictureKey'
import {
  addProfile,
  loadProfiles,
  migrateLegacyProgress,
  MIGRATED_KEY,
  PROFILES_KEY,
  removeProfile,
  suggestLook,
} from './registry'
import { PER_CHILD_KEYS, prefixedStorage, type StorageLike } from './storage'
import { LevelProgressStore } from '../game/LevelProgressStore'
import { loadLook, saveLook, DEFAULT_LOOK } from '../zoo/pulpitoLook'
import { hasOpenedNotebookOnce, markNotebookOpenedOnce } from '../screen/notebookDiscovery'

class Mem implements StorageLike {
  readonly map = new Map<string, string>()
  getItem(k: string) {
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.map.set(k, v)
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

/** A deterministic rng: a repeating sequence in [0, 1). */
function seq(...values: number[]): () => number {
  let i = 0
  return () => values[i++ % values.length]
}

const RECORD = { bestAccuracy: 80, bestFluency: 70, attempts: 3, approvals: 2, streakFail: 0, streakPass: 2, widthFactor: 1, durationsMs: [] }

describe('picture key', () => {
  it('round-trips through the wire format', () => {
    const key = [0, 15, 3, 9, 10]
    expect(keyToWire(key)).toBe('0f39a')
    expect(keyFromWire('0f39a')).toEqual(key)
  })
  it('rejects anything that is not five hex digits', () => {
    for (const bad of ['', '0f39', '0f39ab', '0F39A', '0f39g', null, 12345, '../../']) expect(keyFromWire(bad)).toBeNull()
  })
  it('maps every digit to a distinct animal', () => {
    expect(new Set(PROFILE_ANIMALS).size).toBe(16)
    expect(keyAnimals([0, 1, 2, 3, 4])).toEqual(['pulpo', 'pato', 'oveja', 'llama', 'pez'])
  })
  it('random keys always have five valid digits, even at the rng edge', () => {
    expect(randomKey(() => 0.999999999)).toEqual([15, 15, 15, 15, 15])
    expect(randomKey(() => 0)).toEqual([0, 0, 0, 0, 0])
  })
})

describe('prefixed storage', () => {
  it('keeps two children apart and leaves device keys shared', () => {
    const raw = new Mem()
    const a = prefixedStorage(raw, 'aaaaaa')
    const b = prefixedStorage(raw, 'bbbbbb')
    a.setItem(PER_CHILD_KEYS.levels, 'A')
    b.setItem(PER_CHILD_KEYS.levels, 'B')
    expect(a.getItem(PER_CHILD_KEYS.levels)).toBe('A')
    expect(b.getItem(PER_CHILD_KEYS.levels)).toBe('B')
    a.setItem('cursiva.voice.v1', 'muted')
    expect(b.getItem('cursiva.voice.v1')).toBe('muted')
    expect(raw.getItem(PER_CHILD_KEYS.levels)).toBeNull()
  })
  it('blanks a key when the underlying storage cannot remove', () => {
    const map = new Map<string, string>()
    const raw: StorageLike = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
    const view = prefixedStorage(raw, 'cccccc')
    view.setItem('k', 'v')
    view.removeItem?.('k')
    expect(view.getItem('k')).toBe('')
  })
})

describe('registry', () => {
  it('adds, persists and removes a profile together with its progress', () => {
    const raw = new Mem()
    const { profile } = addProfile(raw, { animal: 'gato', colour: 'azul' }, seq(0.1, 0.5, 0.9), 1)
    expect(loadProfiles(raw)).toEqual([profile])
    prefixedStorage(raw, profile.id).setItem(PER_CHILD_KEYS.levels, '{"x":1}')
    prefixedStorage(raw, profile.id).setItem(PER_CHILD_KEYS.look, '{}')
    expect(removeProfile(raw, profile.id)).toEqual([])
    expect(loadProfiles(raw)).toEqual([])
    expect([...raw.map.keys()].filter((k) => k.startsWith('cursiva.p.'))).toEqual([])
  })
  it('never hands two local profiles the same key', () => {
    const raw = new Mem()
    const first = addProfile(raw, { animal: 'gato', colour: 'azul' }, () => 0.3).profile
    // the rng keeps proposing the same key until it varies
    const rng = seq(0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.7, 0.2, 0.9, 0.1, 0.4)
    const second = addProfile(raw, { animal: 'pato', colour: 'rojo' }, rng).profile
    expect(second.key).not.toEqual(first.key)
    expect(second.id).not.toBe(first.id)
  })
  it('reads corrupt or foreign payloads as an empty list and drops bad entries alone', () => {
    const raw = new Mem()
    raw.setItem(PROFILES_KEY, '{nope')
    expect(loadProfiles(raw)).toEqual([])
    const ok = addProfile(new Mem(), { animal: 'vaca', colour: 'rosa' }, seq(0.2, 0.6)).profile
    raw.setItem(PROFILES_KEY, JSON.stringify({ profiles: [ok, { id: '../x', animal: 'vaca' }, 7, ok] }))
    expect(loadProfiles(raw)).toEqual([ok])
  })
  it('suggests an animal and colour that siblings have not taken', () => {
    const raw = new Mem()
    const { profiles } = addProfile(raw, { animal: 'pulpo', colour: 'rojo' })
    const look = suggestLook(profiles, () => 0)
    expect(look.animal).not.toBe('pulpo')
    expect(look.colour).not.toBe('rojo')
  })
})

describe('legacy migration', () => {
  it('adopts the anonymous progress into a first profile, keeping the legacy copy', () => {
    const raw = new Mem()
    raw.setItem(PER_CHILD_KEYS.levels, JSON.stringify({ 'duck-trail1': RECORD }))
    raw.setItem(PER_CHILD_KEYS.notebookOpened, '1')
    raw.setItem('cursiva.levels.testmode.v1', '1')
    const profile = migrateLegacyProgress(raw, seq(0.1, 0.4, 0.8))
    expect(profile).not.toBeNull()
    const view = prefixedStorage(raw, profile!.id)
    expect(JSON.parse(view.getItem(PER_CHILD_KEYS.levels)!)).toEqual({ 'duck-trail1': RECORD })
    expect(view.getItem(PER_CHILD_KEYS.notebookOpened)).toBe('1')
    expect(raw.getItem(PER_CHILD_KEYS.levels)).not.toBeNull() // copied, never moved
    expect(loadProfiles(raw)).toHaveLength(1)
  })
  it('is idempotent: a second run, or a run after the profile was deleted, adopts nothing', () => {
    const raw = new Mem()
    raw.setItem(PER_CHILD_KEYS.levels, JSON.stringify({ a: RECORD }))
    const first = migrateLegacyProgress(raw)!
    expect(migrateLegacyProgress(raw)).toBeNull()
    expect(loadProfiles(raw)).toHaveLength(1)
    removeProfile(raw, first.id)
    expect(migrateLegacyProgress(raw)).toBeNull()
    expect(loadProfiles(raw)).toEqual([])
  })
  it('does nothing, and remembers it, on a fresh device', () => {
    const raw = new Mem()
    expect(migrateLegacyProgress(raw)).toBeNull()
    expect(raw.getItem(MIGRATED_KEY)).toBe('1')
    expect(loadProfiles(raw)).toEqual([])
  })
  it('resumes an interrupted run without clobbering what the profile already has', () => {
    const raw = new Mem()
    raw.setItem(PER_CHILD_KEYS.levels, 'OLD')
    const { profile } = addProfile(raw, { animal: 'gato', colour: 'azul' })
    prefixedStorage(raw, profile.id).setItem(PER_CHILD_KEYS.levels, 'NEWER')
    migrateLegacyProgress(raw)
    expect(prefixedStorage(raw, profile.id).getItem(PER_CHILD_KEYS.levels)).toBe('NEWER')
    expect(loadProfiles(raw)).toHaveLength(1)
  })
})

describe('active profile routing', () => {
  it('routes the real stores through the active profile and nowhere else', () => {
    const raw = new Mem()
    const a = addProfile(raw, { animal: 'gato', colour: 'azul' }).profile
    const b = addProfile(raw, { animal: 'pato', colour: 'rojo' }).profile
    try {
      setActiveProfile(a, raw)
      new LevelProgressStore().save('l1', RECORD)
      saveLook({ ...DEFAULT_LOOK, colour: 'rojo' as never }, activeStorage())
      markNotebookOpenedOnce(activeStorageOrNull())
      setActiveProfile(b, raw)
      expect(new LevelProgressStore().get('l1').approvals).toBe(0)
      expect(hasOpenedNotebookOnce(activeStorageOrNull())).toBe(false)
      expect(loadLook()).toEqual(DEFAULT_LOOK)
      setActiveProfile(a, raw)
      expect(new LevelProgressStore().get('l1').approvals).toBe(2)
      expect(hasOpenedNotebookOnce(activeStorageOrNull())).toBe(true)
      expect(raw.getItem(PER_CHILD_KEYS.levels)).toBeNull()
    } finally {
      setActiveProfile(null)
    }
  })
})

describe('a level store that opened before a sync landed', () => {
  it('does not wipe records written to storage after it loaded', () => {
    const storage = new Mem()
    const stale = new LevelProgressStore(storage)
    // a sync from another device lands while this store is open
    storage.setItem(PER_CHILD_KEYS.levels, JSON.stringify({ remote: { ...RECORD, approvals: 5 } }))
    stale.save('local', RECORD)
    const reopened = new LevelProgressStore(storage)
    expect(reopened.get('remote').approvals).toBe(5)
    expect(reopened.get('local').approvals).toBe(2)
  })
  it('reset still wipes everything', () => {
    const storage = new Mem()
    const store = new LevelProgressStore(storage)
    store.save('a', RECORD)
    store.reset()
    expect(new LevelProgressStore(storage).all()).toEqual({})
  })
})

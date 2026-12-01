// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { keyToWire } from './pictureKey'
import { addProfile, loadProfiles, updateProfile } from './registry'
import { createSyncer, readRemote, syncProfile, type FetchLike } from './sync'
import { enterWithKey } from './syncRuntime'
import { prefixedStorage, PER_CHILD_KEYS, type StorageLike } from './storage'
import { LevelProgressStore } from '../game/LevelProgressStore'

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

const etag = (text: string) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return `"${(h >>> 0).toString(16)}-${text.length}"`
}

/** The server's contract (`server/app.mjs`), in memory. */
function fakeServer() {
  const store = new Map<string, string>()
  const log: string[] = []
  let beforePut: (() => void) | null = null
  const fetchImpl: FetchLike = async (url, init = {}) => {
    const key = url.split('/').pop()!
    const method = init.method ?? 'GET'
    const headers = (init.headers ?? {}) as Record<string, string>
    log.push(`${method} ${key}`)
    const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...extra } })
    if (method === 'GET') {
      const text = store.get(key)
      return text === undefined ? json(404, { error: 'not_found' }) : new Response(text, { status: 200, headers: { ETag: etag(text) } })
    }
    beforePut?.()
    beforePut = null
    const current = store.get(key)
    if (headers['If-None-Match'] === '*' && current !== undefined) return json(412, { error: 'precondition_failed' })
    if (headers['If-Match'] !== undefined && (current === undefined || etag(current) !== headers['If-Match'])) return json(412, { error: 'precondition_failed' })
    const text = JSON.stringify(JSON.parse(String(init.body)))
    store.set(key, text)
    return json(current === undefined ? 201 : 200, { ok: true }, { ETag: etag(text) })
  }
  return { store, log, fetch: fetchImpl, onNextPut: (fn: () => void) => (beforePut = fn) }
}

const REC = { bestAccuracy: 80, bestFluency: 60, attempts: 4, approvals: 2, streakFail: 0, streakPass: 2, widthFactor: 1, durationsMs: [] }

/** A device: its own storage and one profile on it. */
function device(profile?: Partial<{ animal: 'gato'; colour: 'azul' }>) {
  const raw = new Mem()
  const { profile: p } = addProfile(raw, { animal: profile?.animal ?? 'gato', colour: profile?.colour ?? 'azul' })
  const storage = prefixedStorage(raw, p.id)
  const run = (server: ReturnType<typeof fakeServer>, onLocalChanged?: () => void) => {
    const current = loadProfiles(raw).find((x) => x.id === p.id)!
    return syncProfile({
      fetch: server.fetch,
      storage,
      profile: current,
      allProfiles: () => loadProfiles(raw),
      saveProfile: (patch) => updateProfile(raw, p.id, patch).find((x) => x.id === p.id)!,
      onLocalChanged,
    })
  }
  return { raw, storage, profile: p, run, current: () => loadProfiles(raw).find((x) => x.id === p.id)! }
}

describe('syncProfile', () => {
  it('registers a new profile on the server and remembers it did', async () => {
    const server = fakeServer()
    const a = device()
    new LevelProgressStore(a.storage).save('duck-trail1', REC)
    expect(await a.run(server)).toBe('synced')
    const stored = JSON.parse(server.store.get(keyToWire(a.profile.key))!)
    expect(stored.levels['duck-trail1'].approvals).toBe(2)
    expect(stored.origin).toBe(a.current().origin)
    expect(a.current().syncedAt).not.toBeNull()
  })

  it('carries a child from one device to another with the key, and back, losing nothing', async () => {
    const server = fakeServer()
    const school = device()
    new LevelProgressStore(school.storage).save('duck-trail1', REC)
    await school.run(server)

    // home: the child taps the key
    const homeRaw = new Mem()
    const entered = await enterWithKey(school.profile.key, homeRaw, server.fetch)
    expect(entered.status).toBe('ok')
    if (entered.status !== 'ok') throw new Error('unreachable')
    expect(entered.profile).toMatchObject({ animal: 'gato', colour: 'azul' })
    const home = prefixedStorage(homeRaw, entered.profile.id)
    expect(new LevelProgressStore(home).get('duck-trail1').approvals).toBe(2)

    // home plays on; school plays something else meanwhile
    const homeStore = new LevelProgressStore(home)
    homeStore.save('duck-trail1', { ...REC, attempts: 6, approvals: 3, bestAccuracy: 95 })
    homeStore.save('duck-trail2', { ...REC, approvals: 1 })
    new LevelProgressStore(school.storage).save('night1', { ...REC, approvals: 2 })

    const homeSync = () =>
      syncProfile({
        fetch: server.fetch,
        storage: home,
        profile: loadProfiles(homeRaw)[0],
        allProfiles: () => loadProfiles(homeRaw),
        saveProfile: (patch) => updateProfile(homeRaw, entered.profile.id, patch)[0],
      })
    expect(await homeSync()).toBe('synced')
    const changed = vi.fn()
    expect(await school.run(server, changed)).toBe('synced')
    expect(changed).toHaveBeenCalled()
    await homeSync()

    for (const store of [new LevelProgressStore(school.storage), new LevelProgressStore(home)]) {
      expect(store.get('duck-trail1')).toMatchObject({ approvals: 3, bestAccuracy: 95 })
      expect(store.get('duck-trail2').approvals).toBe(1)
      expect(store.get('night1').approvals).toBe(2)
    }
  })

  it('is quiet and local when the network or the server is gone', async () => {
    const a = device()
    new LevelProgressStore(a.storage).save('duck-trail1', REC)
    const before = a.raw.getItem(`cursiva.p.${a.profile.id}.${PER_CHILD_KEYS.levels}`)
    const down: FetchLike = async () => {
      throw new TypeError('network down')
    }
    const html: FetchLike = async () => new Response('<!doctype html>', { status: 200 })
    const missingApi: FetchLike = async () => new Response('<h1>404</h1>', { status: 404 })
    const slow500: FetchLike = async () => new Response('boom', { status: 500 })
    for (const f of [down, html, missingApi, slow500]) {
      const result = await syncProfile({
        fetch: f, storage: a.storage, profile: a.current(), allProfiles: () => loadProfiles(a.raw),
        saveProfile: (patch) => updateProfile(a.raw, a.profile.id, patch)[0],
      })
      expect(result).toBe('offline')
    }
    expect(a.raw.getItem(`cursiva.p.${a.profile.id}.${PER_CHILD_KEYS.levels}`)).toBe(before)
    expect(await readRemote(missingApi, a.profile.key)).toEqual({ status: 'error' })
  })

  it('retries when another device writes between the read and the write', async () => {
    const server = fakeServer()
    const a = device()
    new LevelProgressStore(a.storage).save('duck-trail1', REC)
    await a.run(server)
    const b = await enterWithKey(a.profile.key, new Mem(), server.fetch)
    expect(b.status).toBe('ok')

    new LevelProgressStore(a.storage).save('duck-trail2', { ...REC, approvals: 1 })
    // while A is about to write, a second device lands an approval on the server
    server.onNextPut(() => {
      const text = JSON.parse(server.store.get(keyToWire(a.profile.key))!)
      text.levels['night1'] = { ...REC, approvals: 2 }
      server.store.set(keyToWire(a.profile.key), JSON.stringify(text))
    })
    expect(await a.run(server)).toBe('synced')
    const stored = JSON.parse(server.store.get(keyToWire(a.profile.key))!)
    expect(Object.keys(stored.levels).sort()).toEqual(['duck-trail1', 'duck-trail2', 'night1'])
    expect(new LevelProgressStore(a.storage).get('night1').approvals).toBe(2)
  })

  it('gives a profile a new key when another child already holds the one it drew', async () => {
    const server = fakeServer()
    const first = device()
    new LevelProgressStore(first.storage).save('duck-trail1', REC)
    await first.run(server)

    const second = device()
    // force the same picture key on a different child's profile
    updateProfile(second.raw, second.profile.id, { key: first.profile.key })
    new LevelProgressStore(second.storage).save('night1', REC)
    const keyBefore = keyToWire(first.profile.key)
    expect(await second.run(server)).toBe('rekeyed')

    expect(keyToWire(second.current().key)).not.toBe(keyBefore)
    // the first child's progress is untouched and never got the second child's levels
    const firstStored = JSON.parse(server.store.get(keyBefore)!)
    expect(Object.keys(firstStored.levels)).toEqual(['duck-trail1'])
    const secondStored = JSON.parse(server.store.get(keyToWire(second.current().key))!)
    expect(Object.keys(secondStored.levels)).toEqual(['night1'])
  })
})

describe('enterWithKey', () => {
  it('says "missing" for an unknown key and "offline" when the server cannot be reached', async () => {
    const server = fakeServer()
    expect((await enterWithKey([1, 2, 3, 4, 5], new Mem(), server.fetch)).status).toBe('missing')
    const down: FetchLike = async () => {
      throw new TypeError('down')
    }
    expect((await enterWithKey([1, 2, 3, 4, 5], new Mem(), down)).status).toBe('offline')
    expect((await enterWithKey([1, 2, 3, 4, 5], new Mem(), null)).status).toBe('offline')
  })
  it('reuses the profile already on this device instead of duplicating it', async () => {
    const raw = new Mem()
    const { profile } = addProfile(raw, { animal: 'pato', colour: 'rojo' })
    const down: FetchLike = async () => {
      throw new TypeError('down')
    }
    const result = await enterWithKey(profile.key, raw, down)
    expect(result).toEqual({ status: 'ok', profile })
    expect(loadProfiles(raw)).toHaveLength(1)
  })
})

describe('createSyncer', () => {
  it('turns a burst of requests into one run, and runs once more for a request made during a run', async () => {
    vi.useFakeTimers()
    try {
      let release: () => void = () => undefined
      let runs = 0
      const syncer = createSyncer(
        () => {
          runs += 1
          return new Promise<void>((resolve) => (release = resolve))
        },
        1000,
      )
      syncer.request()
      syncer.request()
      syncer.request()
      await vi.advanceTimersByTimeAsync(1000)
      expect(runs).toBe(1)
      syncer.request() // during the run
      await vi.advanceTimersByTimeAsync(1000)
      expect(runs).toBe(1) // single flight
      release()
      await vi.advanceTimersByTimeAsync(0)
      expect(runs).toBe(2)
      release()
      syncer.stop()
      syncer.request()
      await vi.advanceTimersByTimeAsync(5000)
      expect(runs).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })
  it('a failing run never stops later ones', async () => {
    vi.useFakeTimers()
    try {
      let runs = 0
      const syncer = createSyncer(async () => {
        runs += 1
        throw new Error('boom')
      }, 10)
      syncer.request()
      await vi.advanceTimersByTimeAsync(10)
      syncer.request()
      await vi.advanceTimersByTimeAsync(10)
      expect(runs).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

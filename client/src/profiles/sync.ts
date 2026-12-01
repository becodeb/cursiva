// Best-effort sync of one profile with the server, under its picture key.
//
// Offline first: nothing here is ever awaited by the game, nothing throws, and every
// failure ends as a quiet "offline" result. The child never sees an error from this file.
// The server only ever holds an anonymous snapshot (`profiles/snapshot.ts`) under five
// hex digits; it cannot tell whose it is.
//
// Rounds of: GET -> merge -> write locally -> PUT, guarded by ETags so two devices that
// sync at the same moment retry instead of overwriting each other.
import { freshKey, type Profile } from './registry'
import { isCovered, mergeSnapshots, type Snapshot } from './merge'
import { keyToWire, type PictureKey } from './pictureKey'
import { parseSnapshot, readSnapshot, writeSnapshot } from './snapshot'
import type { StorageLike } from './storage'

export const REQUEST_TIMEOUT_MS = 8000
const MAX_ROUNDS = 4
const MAX_REKEYS = 5

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export type RemoteRead =
  | { status: 'ok'; snapshot: Snapshot; etag: string | null }
  | { status: 'missing' }
  | { status: 'error' }

async function withTimeout<T>(fetchImpl: FetchLike, url: string, init: RequestInit, use: (res: Response) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await use(await fetchImpl(url, { ...init, signal: controller.signal }))
  } finally {
    clearTimeout(timer)
  }
}

/** Reads a snapshot. Only a JSON `not_found` from this API counts as "missing": a host with no API answers differently. */
export async function readRemote(fetchImpl: FetchLike, key: PictureKey): Promise<RemoteRead> {
  try {
    return await withTimeout(fetchImpl, `/api/progress/${keyToWire(key)}`, { headers: { Accept: 'application/json' }, cache: 'no-store' }, async (res) => {
      if (res.status === 404) {
        const body: unknown = await res.json().catch(() => null)
        return (body as { error?: unknown } | null)?.error === 'not_found' ? { status: 'missing' } : { status: 'error' }
      }
      if (!res.ok) return { status: 'error' }
      const snapshot = parseSnapshot(await res.json().catch(() => null))
      return snapshot ? { status: 'ok', snapshot, etag: res.headers.get('ETag') } : { status: 'error' }
    })
  } catch {
    return { status: 'error' }
  }
}

export type RemoteWrite = 'ok' | 'conflict' | 'error'

export async function writeRemote(
  fetchImpl: FetchLike,
  key: PictureKey,
  snapshot: Snapshot,
  precondition: { ifMatch?: string | null; ifNoneMatch?: boolean },
): Promise<RemoteWrite> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (precondition.ifNoneMatch) headers['If-None-Match'] = '*'
  else if (precondition.ifMatch) headers['If-Match'] = precondition.ifMatch
  try {
    return await withTimeout(fetchImpl, `/api/progress/${keyToWire(key)}`, { method: 'PUT', headers, body: JSON.stringify(snapshot), keepalive: false }, async (res) =>
      res.ok ? 'ok' : res.status === 412 ? 'conflict' : 'error',
    )
  } catch {
    return 'error'
  }
}

export interface SyncDeps {
  readonly fetch: FetchLike
  /** The profile's own storage (prefixed). */
  readonly storage: StorageLike
  readonly profile: Profile
  /** Every profile on the device, to keep a regenerated key unique here. */
  readonly allProfiles: () => readonly Profile[]
  /** Persists a change to the profile (new origin, new key, confirmed time). */
  readonly saveProfile: (patch: Partial<Pick<Profile, 'key' | 'origin' | 'syncedAt'>>) => Profile
  /** Called when another device's progress was written into local storage. */
  readonly onLocalChanged?: () => void
  readonly rng?: () => number
  readonly now?: () => number
}

export type SyncResult = 'synced' | 'rekeyed' | 'offline'

function newOrigin(rng: () => number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let out = ''
  for (let i = 0; i < 16; i++) out += chars[Math.min(chars.length - 1, Math.floor(rng() * chars.length))]
  return out
}

/** One full sync of one profile. Never throws. */
export async function syncProfile(deps: SyncDeps): Promise<SyncResult> {
  const rng = deps.rng ?? Math.random
  const now = deps.now ?? Date.now
  try {
    let profile = deps.profile
    if (!profile.origin) profile = deps.saveProfile({ origin: newOrigin(rng) })
    let rekeyed = false
    let rekeys = 0
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const remote = await readRemote(deps.fetch, profile.key)
      if (remote.status === 'error') return 'offline'
      const local = readSnapshot(deps.storage, profile.origin!, now(), { animal: profile.animal, colour: profile.colour })

      if (remote.status === 'missing') {
        const wrote = await writeRemote(deps.fetch, profile.key, local, { ifNoneMatch: true })
        if (wrote === 'ok') {
          deps.saveProfile({ syncedAt: now() })
          return rekeyed ? 'rekeyed' : 'synced'
        }
        if (wrote === 'error') return 'offline'
        continue // someone created it meanwhile: read it again
      }

      if (remote.snapshot.origin !== profile.origin) {
        // Another child's progress sits under the key this profile generated: two
        // children drew the same five pictures. Never merge them; take a new key.
        if (rekeys >= MAX_REKEYS) return 'offline'
        rekeys += 1
        rekeyed = true
        profile = deps.saveProfile({ key: freshKey(deps.allProfiles(), rng), syncedAt: null })
        continue
      }

      const merged = mergeSnapshots(local, remote.snapshot)
      if (!isCovered(local, merged)) {
        writeSnapshot(deps.storage, merged)
        deps.onLocalChanged?.()
      }
      if (isCovered(remote.snapshot, merged)) {
        deps.saveProfile({ syncedAt: now() })
        return rekeyed ? 'rekeyed' : 'synced'
      }
      const wrote = await writeRemote(deps.fetch, profile.key, merged, { ifMatch: remote.etag })
      if (wrote === 'ok') {
        deps.saveProfile({ syncedAt: now() })
        return rekeyed ? 'rekeyed' : 'synced'
      }
      if (wrote === 'error') return 'offline'
      // conflict: another device wrote first, so read and merge again
    }
    return 'offline'
  } catch {
    return 'offline'
  }
}

export interface Syncer {
  /** Ask for a sync soon; bursts of calls become one. */
  request(): void
  /** Sync now (leaving the page). */
  flush(): void
  stop(): void
}

/** Debounced, single-flight: at most one sync runs, and a request made during it runs once more after. */
export function createSyncer(
  run: () => Promise<unknown>,
  debounceMs = 4000,
  timers: { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void } = {
    set: (fn, ms) => setTimeout(fn, ms),
    clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  },
): Syncer {
  let handle: unknown = null
  let running = false
  let again = false
  let stopped = false
  const go = (): void => {
    handle = null
    if (stopped) return
    if (running) {
      again = true
      return
    }
    running = true
    run()
      .catch(() => undefined)
      .finally(() => {
        running = false
        if (again && !stopped) {
          again = false
          go()
        }
      })
  }
  return {
    request() {
      if (stopped) return
      if (handle !== null) timers.clear(handle)
      handle = timers.set(go, debounceMs)
    },
    flush() {
      if (handle !== null) timers.clear(handle)
      go()
    },
    stop() {
      stopped = true
      if (handle !== null) timers.clear(handle)
    },
  }
}

export type KeyOutcome = { status: 'ok'; profile: Profile } | { status: 'missing' } | { status: 'offline' }

// The browser wiring of `sync.ts`: starts the debounced sync for the child who just
// picked themselves, and turns an entered picture key into a profile on this device.
// Offline or without a server, every function here ends quietly.
import { addProfile, loadProfiles, suggestLook, updateProfile, type Profile } from './registry'
import { sameKey, type PictureKey } from './pictureKey'
import { notifyRemoteApplied, onProgressChanged } from './syncEvents'
import { createSyncer, readRemote, syncProfile, type FetchLike, type KeyOutcome } from './sync'
import { writeSnapshot } from './snapshot'
import { prefixedStorage, type StorageLike } from './storage'
import { isProfileAnimal, isProfileColour } from './animals'

function browserFetch(): FetchLike | null {
  return typeof fetch === 'function' ? (input, init) => fetch(input, init) : null
}

/** Syncs now, again after progress changes (debounced), when leaving the page and when the network returns. */
export function startProfileSync(profile: Profile, raw: StorageLike, fetchImpl: FetchLike | null = browserFetch()): () => void {
  if (!fetchImpl || typeof window === 'undefined') return () => undefined
  const storage = prefixedStorage(raw, profile.id)
  const syncer = createSyncer(async () => {
    const current = loadProfiles(raw).find((p) => p.id === profile.id)
    if (!current) return // deleted meanwhile
    await syncProfile({
      fetch: fetchImpl,
      storage,
      profile: current,
      allProfiles: () => loadProfiles(raw),
      saveProfile: (patch) => updateProfile(raw, profile.id, patch).find((p) => p.id === profile.id) ?? current,
      onLocalChanged: notifyRemoteApplied,
    })
  })
  const offChanged = onProgressChanged(() => syncer.request())
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') syncer.flush()
  }
  const onOnline = () => syncer.request()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('online', onOnline)
  syncer.flush()
  return () => {
    syncer.stop()
    offChanged()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('online', onOnline)
  }
}

/** Looks the key up and, if the server has it, creates this device's profile with that progress. */
export async function enterWithKey(
  key: PictureKey,
  raw: StorageLike,
  fetchImpl: FetchLike | null = browserFetch(),
  rng: () => number = Math.random,
  now: () => number = Date.now,
): Promise<KeyOutcome> {
  const existing = loadProfiles(raw).find((p) => sameKey(p.key, key))
  if (existing) return { status: 'ok', profile: existing }
  if (!fetchImpl) return { status: 'offline' }
  const remote = await readRemote(fetchImpl, key)
  if (remote.status === 'missing') return { status: 'missing' }
  if (remote.status === 'error') return { status: 'offline' }
  const suggested = suggestLook(loadProfiles(raw), rng)
  const face = remote.snapshot.face
  const { profile } = addProfile(
    raw,
    {
      animal: face && isProfileAnimal(face.animal) ? face.animal : suggested.animal,
      colour: face && isProfileColour(face.colour) ? face.colour : suggested.colour,
      key,
      origin: remote.snapshot.origin,
      syncedAt: now(),
    },
    rng,
    now(),
  )
  writeSnapshot(prefixedStorage(raw, profile.id), remote.snapshot)
  return { status: 'ok', profile }
}

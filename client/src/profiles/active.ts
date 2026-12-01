// Which child is playing, for the session. NOT persisted: the picker shows at
// every app open, because a shared tablet cannot assume the same child.
//
// Every module that stores something per child asks `activeStorage()` instead of
// reading `window.localStorage` itself. Before a profile is chosen (tests, the
// picker itself) it answers with the device storage, i.e. the legacy keys.
import { deviceStorage, prefixedStorage, type StorageLike } from './storage'
import type { Profile } from './registry'

let activeProfile: Profile | null = null
let activeView: StorageLike | null = null

export function setActiveProfile(profile: Profile | null, raw: StorageLike = deviceStorage()): void {
  activeProfile = profile
  activeView = profile ? prefixedStorage(raw, profile.id) : null
}

export function getActiveProfile(): Profile | null {
  return activeProfile
}

/** The storage for the child who is playing; the device storage when none is chosen. */
export function activeStorage(): StorageLike {
  return activeView ?? deviceStorage()
}

/** Same, but `null` where the old call sites expected "no storage" (SSR). */
export function activeStorageOrNull(): StorageLike | null {
  if (activeView) return activeView
  return typeof window === 'undefined' ? null : deviceStorage()
}

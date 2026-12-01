// The list of children on this device, and the one-time adoption of the anonymous
// progress every browser had before profiles existed. Pure over a `StorageLike`.
import {
  isProfileAnimal,
  isProfileColour,
  PROFILE_ANIMALS,
  PROFILE_COLOURS,
  type ProfileAnimal,
  type ProfileColourId,
} from './animals'
import { isPictureKey, randomKey, sameKey, type PictureKey } from './pictureKey'
import { PER_CHILD_KEY_LIST, wipeProfileStorage, prefixedStorage, type StorageLike } from './storage'

export const PROFILES_KEY = 'cursiva.profiles.v1'
/** Set once the legacy keys were looked at, whether or not there was anything. */
export const MIGRATED_KEY = 'cursiva.profiles.migrated.v1'
export const MAX_PROFILES = 12

export interface Profile {
  /** Local only: names the storage prefix. Never sent anywhere. */
  readonly id: string
  readonly animal: ProfileAnimal
  readonly colour: ProfileColourId
  readonly key: PictureKey
  /** Random id of the progress the key points at (`sync.ts`); `null` until known. */
  readonly origin: string | null
  /** When the server last confirmed it holds this child's progress (ms); `null` if it never did. */
  readonly syncedAt: number | null
  readonly createdAt: number
}

function parseProfile(raw: unknown): Profile | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !/^[a-z0-9]{6,16}$/.test(r.id)) return null
  if (!isProfileAnimal(r.animal) || !isProfileColour(r.colour) || !isPictureKey(r.key)) return null
  return {
    id: r.id,
    animal: r.animal,
    colour: r.colour,
    key: r.key,
    origin: typeof r.origin === 'string' && r.origin.length <= 64 ? r.origin : null,
    syncedAt: typeof r.syncedAt === 'number' && Number.isFinite(r.syncedAt) ? r.syncedAt : null,
    createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : 0,
  }
}

/** Corrupt or absent reads as no profiles; a corrupt entry is dropped alone. */
export function loadProfiles(raw: StorageLike): Profile[] {
  try {
    const text = raw.getItem(PROFILES_KEY)
    if (!text) return []
    const parsed: unknown = JSON.parse(text)
    const list = (parsed as { profiles?: unknown } | null)?.profiles
    if (!Array.isArray(list)) return []
    const out: Profile[] = []
    const seen = new Set<string>()
    for (const entry of list) {
      const profile = parseProfile(entry)
      if (profile && !seen.has(profile.id)) {
        seen.add(profile.id)
        out.push(profile)
      }
    }
    return out
  } catch {
    return []
  }
}

export function saveProfiles(raw: StorageLike, profiles: readonly Profile[]): void {
  try {
    raw.setItem(PROFILES_KEY, JSON.stringify({ profiles }))
  } catch {
    // unavailable: the session still works from memory in the caller
  }
}

function newId(rng: () => number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let id = ''
  for (let i = 0; i < 10; i++) id += chars[Math.min(chars.length - 1, Math.floor(rng() * chars.length))]
  return id
}

/** A key no local profile already uses. */
export function freshKey(existing: readonly Profile[], rng: () => number): PictureKey {
  for (let i = 0; i < 50; i++) {
    const key = randomKey(rng)
    if (!existing.some((p) => sameKey(p.key, key))) return key
  }
  return randomKey(rng)
}

export interface NewProfile {
  readonly animal: ProfileAnimal
  readonly colour: ProfileColourId
  /** An entered key (another device's profile) instead of a generated one. */
  readonly key?: PictureKey
  readonly origin?: string | null
  readonly syncedAt?: number | null
}

/** Adds a profile and persists the list. Returns the new list and the profile. */
export function addProfile(
  raw: StorageLike,
  input: NewProfile,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { profiles: Profile[]; profile: Profile } {
  const current = loadProfiles(raw)
  let id = newId(rng)
  while (current.some((p) => p.id === id)) id = newId(rng)
  const profile: Profile = {
    id,
    animal: input.animal,
    colour: input.colour,
    key: input.key ?? freshKey(current, rng),
    origin: input.origin ?? null,
    syncedAt: input.syncedAt ?? null,
    createdAt: now,
  }
  const profiles = [...current, profile]
  saveProfiles(raw, profiles)
  return { profiles, profile }
}

/** Replaces one profile's fields (a regenerated key, a learned origin). */
export function updateProfile(raw: StorageLike, id: string, patch: Partial<Pick<Profile, 'key' | 'origin' | 'syncedAt'>>): Profile[] {
  const profiles = loadProfiles(raw).map((p) => (p.id === id ? { ...p, ...patch } : p))
  saveProfiles(raw, profiles)
  return profiles
}

/** Removes the profile AND everything it stored. */
export function removeProfile(raw: StorageLike, id: string): Profile[] {
  const profiles = loadProfiles(raw).filter((p) => p.id !== id)
  wipeProfileStorage(raw, id)
  saveProfiles(raw, profiles)
  return profiles
}

/** An animal and colour not yet taken, so siblings differ at a glance; falls back to any. */
export function suggestLook(profiles: readonly Profile[], rng: () => number): { animal: ProfileAnimal; colour: ProfileColourId } {
  const freeAnimals = PROFILE_ANIMALS.filter((a) => !profiles.some((p) => p.animal === a))
  const freeColours = PROFILE_COLOURS.filter((c) => !profiles.some((p) => p.colour === c.id))
  const pick = <T,>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]
  return {
    animal: pick(freeAnimals.length ? freeAnimals : PROFILE_ANIMALS),
    colour: (freeColours.length ? pick(freeColours) : pick(PROFILE_COLOURS)).id,
  }
}

/**
 * Adopts the pre-profile anonymous progress as the first profile, so no child
 * loses anything. Idempotent: it runs once (`MIGRATED_KEY`) and never again,
 * even if that profile is deleted later. The legacy keys are COPIED, not moved:
 * leaving them is harmless and means a failed or interrupted copy loses nothing.
 * Returns the adopted profile, or `null` when there was nothing to adopt.
 */
export function migrateLegacyProgress(
  raw: StorageLike,
  rng: () => number = Math.random,
  now: number = Date.now(),
): Profile | null {
  try {
    if (raw.getItem(MIGRATED_KEY) === '1') return null
  } catch {
    return null
  }
  const legacy: Array<[string, string]> = []
  for (const key of PER_CHILD_KEY_LIST) {
    try {
      const value = raw.getItem(key)
      if (value) legacy.push([key, value])
    } catch {
      // unreadable key: nothing to adopt from it
    }
  }
  // Nothing played before: nothing to adopt, and nothing to ever look at again.
  if (legacy.length === 0) {
    try {
      raw.setItem(MIGRATED_KEY, '1')
    } catch {
      // looked at again next time, harmlessly
    }
    return null
  }
  // A list written by an interrupted earlier run already holds the profile: reuse it.
  const existing = loadProfiles(raw)
  let profile = existing[0]
  if (!profile) {
    const look = suggestLook([], rng)
    profile = addProfile(raw, look, rng, now).profile
  }
  const view = prefixedStorage(raw, profile.id)
  for (const [key, value] of legacy) {
    // Never overwrite what the profile already has: a re-run cannot clobber play.
    if (view.getItem(key) === null) view.setItem(key, value)
  }
  raw.setItem(MIGRATED_KEY, '1')
  return profile
}

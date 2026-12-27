// Where a child's progress lives. Every per-child `localStorage` key goes through
// a storage that prefixes it with the active profile's id, so two children on one
// tablet never share a record. Two keys stay per DEVICE on purpose: the voice mute
// (a tablet is muted in a classroom whoever is playing) and the test-drive flag.
//
// Nothing here may ever throw: a child facing a blank screen is worse than a child
// losing a keepsake. Without a usable `localStorage` (private mode) a process-wide
// in-memory map stands in, so profiles still work for the session.
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}

/** The legacy, unprefixed keys of one child, and where each is used. */
export const PER_CHILD_KEYS = {
  levels: 'cursiva.levels.v1', // game/LevelProgressStore.ts: the main progress
  progress: 'cursiva.progress.v1', // progress/LocalProgressStore.ts: the old letter workbench
  traced: 'cursiva.trazos.v1', // zoo/tracedLine.ts
  writings: 'cursiva.libreta.v1', // zoo/notebookWriting.ts
  look: 'cursiva.pulpito.v1', // zoo/pulpitoLook.ts
  notebookOpened: 'cv-notebook-opened-once', // screen/notebookDiscovery.ts
  lettersSeen: 'cursiva.letters-seen.v1', // zoo/letterStrip.ts: letters already looked at in the notebook
  prologueSeen: 'cursiva.prologue-seen.v1', // screen/prologueSeen.ts: the opening was finished or skipped
  lastDay: 'cursiva.lastday.v1', // no longer written (the pages have no calendar since docs/32); still read, so older devices keep merging
} as const

export const PER_CHILD_KEY_LIST: readonly string[] = Object.values(PER_CHILD_KEYS)

/** Keys that belong to the device, never to a child. */
export const DEVICE_KEYS: ReadonlySet<string> = new Set(['cursiva.levels.testmode.v1', 'cursiva.voice.v1'])

/** Forgotten when the page closes. */
export class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>()
  getItem(key: string): string | null {
    return this.map.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
}

const memoryFallback = new MemoryStorage()

/** `window.localStorage`, or the in-memory stand-in when it is absent or throws. */
export function deviceStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // Touch it once: some privacy modes only throw on access.
      window.localStorage.getItem('cursiva.probe')
      return window.localStorage
    }
  } catch {
    // fall through
  }
  return memoryFallback
}

export function profilePrefix(profileId: string): string {
  return `cursiva.p.${profileId}.`
}

/** A view of `raw` where every per-child key lives under the profile's prefix. */
export function prefixedStorage(raw: StorageLike, profileId: string): StorageLike {
  const prefix = profilePrefix(profileId)
  const name = (key: string) => (DEVICE_KEYS.has(key) ? key : prefix + key)
  return {
    getItem: (key) => raw.getItem(name(key)),
    setItem: (key, value) => raw.setItem(name(key), value),
    // A storage without `removeItem` is blanked instead: every reader treats an
    // empty payload as "nothing stored".
    removeItem: (key) => (raw.removeItem ? raw.removeItem(name(key)) : raw.setItem(name(key), '')),
  }
}

/** Forget everything one profile stored. Best effort, never throws. */
export function wipeProfileStorage(raw: StorageLike, profileId: string): void {
  const view = prefixedStorage(raw, profileId)
  for (const key of PER_CHILD_KEY_LIST) {
    try {
      view.removeItem?.(key)
    } catch {
      // keep going: the rest of the keys still go
    }
  }
}

// A two-way doorbell between the stores and the sync, with no imports so any store can
// ring it without a cycle: "something the child earned was just saved" (-> sync soon) and
// "a copy from another device was just written locally" (-> screens may re-read).
type Listener = () => void

const changed = new Set<Listener>()
const applied = new Set<Listener>()

/** Rung by a store after it saved progress. Cheap: listeners debounce. */
export function notifyProgressChanged(): void {
  for (const listener of [...changed]) {
    try {
      listener()
    } catch {
      // a listener must never break the save that rang it
    }
  }
}

export function onProgressChanged(listener: Listener): () => void {
  changed.add(listener)
  return () => void changed.delete(listener)
}

/** Rung by the sync after it wrote another device's progress into local storage. */
export function notifyRemoteApplied(): void {
  for (const listener of [...applied]) {
    try {
      listener()
    } catch {
      // see above
    }
  }
}

export function onRemoteApplied(listener: Listener): () => void {
  applied.add(listener)
  return () => void applied.delete(listener)
}

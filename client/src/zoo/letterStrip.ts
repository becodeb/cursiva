// The letters this child has already written, kept in sight (kids-ready T5). A letter is
// a single-character writing (`zoo/notebookWriting.ts`): words and bridge gestures are
// not letters. Pure over the writings plus a tiny "seen" memory, so a letter learned but
// not yet looked at in the notebook can make the map's notebook button pulse.
import { activeStorageOrNull } from '../profiles/active'
import { PER_CHILD_KEYS } from '../profiles/storage'
import type { StorageLike } from './tracedLine'
import type { Writing } from './notebookWriting'

export const LETTERS_SEEN_KEY = PER_CHILD_KEYS.lettersSeen

/** Single letters, in the order they were learned (older stamps first, then by letter). */
export function learnedLetters(all: Readonly<Record<string, Writing>>): readonly Writing[] {
  return Object.values(all)
    .filter((w) => w.key.length === 1 && w.strokes.length > 0)
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || a.key.localeCompare(b.key))
}

/** Letters shown to the child but not yet opened in the notebook. */
export function unseenLetters(letters: readonly Writing[], seen: readonly string[]): readonly string[] {
  const known = new Set(seen)
  return letters.map((w) => w.key).filter((key) => !known.has(key))
}

export function loadSeenLetters(storage: StorageLike | null = activeStorageOrNull()): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(LETTERS_SEEN_KEY) ?? 'null')
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : []
  } catch {
    return []
  }
}

/** Remembers that these letters were looked at; never throws (a full quota only means one more pulse). */
export function markLettersSeen(keys: readonly string[], storage: StorageLike | null = activeStorageOrNull()): void {
  try {
    const merged = [...new Set([...loadSeenLetters(storage), ...keys])]
    storage?.setItem(LETTERS_SEEN_KEY, JSON.stringify(merged))
  } catch {
    // Swallowed on purpose: the worst outcome is the pulse returns.
  }
}

/** A window tight around the ink (no rule lines), with `margin` as a fraction of its larger side. */
export function strokeBox(writing: Writing, margin = 0.18): { viewBox: string; strokeWidth: number } {
  const points = writing.strokes.flat()
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const w = Math.max(...xs) - left
  const h = Math.max(...ys) - top
  const side = Math.max(w, h, 1)
  const pad = side * margin
  return {
    viewBox: `${(left - pad).toFixed(1)} ${(top - pad).toFixed(1)} ${(w + pad * 2).toFixed(1)} ${(h + pad * 2).toFixed(1)}`,
    strokeWidth: Math.round(side * 0.1 * 10) / 10,
  }
}

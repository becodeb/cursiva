// The picture key: five animals, tapped in order, that stand for one child's
// progress on any device. Sixteen animals make one hex digit each, so the same
// key is `"3fa09"` on the wire (`server/`) and five pictures on screen.
// Nothing about the child is in it.
import { PROFILE_ANIMALS, type ProfileAnimal } from './animals'

export const KEY_LENGTH = 5
const ALPHABET = PROFILE_ANIMALS.length // 16

/** Five symbol indexes, each 0..15. */
export type PictureKey = readonly number[]

export function isPictureKey(value: unknown): value is PictureKey {
  return (
    Array.isArray(value) &&
    value.length === KEY_LENGTH &&
    value.every((n) => Number.isInteger(n) && n >= 0 && n < ALPHABET)
  )
}

export function keyToWire(key: PictureKey): string {
  return key.map((n) => n.toString(16)).join('')
}

/** `null` for anything that is not exactly five hex digits. */
export function keyFromWire(wire: unknown): PictureKey | null {
  if (typeof wire !== 'string' || !/^[0-9a-f]{5}$/.test(wire)) return null
  return [...wire].map((c) => parseInt(c, 16))
}

export function keyAnimals(key: PictureKey): ProfileAnimal[] {
  return key.map((n) => PROFILE_ANIMALS[n])
}

/** `rng` returns a float in [0, 1); injected so tests are deterministic. */
export function randomKey(rng: () => number): PictureKey {
  const out: number[] = []
  for (let i = 0; i < KEY_LENGTH; i++) out.push(Math.min(ALPHABET - 1, Math.floor(rng() * ALPHABET)))
  return out
}

export function sameKey(a: PictureKey, b: PictureKey): boolean {
  return keyToWire(a) === keyToWire(b)
}

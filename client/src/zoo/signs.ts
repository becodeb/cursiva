// The enclosure signs of part 2: the rain erased them, and the child writes each animal's
// name back (`docs/30_SEGUNDA_PARTE_CARTELES.md`). Pure data and decisions; the drawing is
// `screen/MapSigns.tsx`. One row per animal: adding a sign is a row here, a `SIGNS` row in
// `levels/notebookLevels.ts` and a part 2 stop in `zoo/adventures.ts` and `zoo/journey.ts`.
import type { ZooAnimalId } from '../detective/assets'
import type { Writing } from './notebookWriting'
import { partTwoStarted } from './journey'
import { isFiled, type Records } from './sectors'
import { SIGN_LEVEL_IDS } from '../levels/notebookLevels'

export interface SignSpot {
  /** The level the child writes it in; also the stop on the journey. */
  readonly levelId: string
  /** The word, and so the key its ink is kept under (`level.keepWriting`). */
  readonly word: string
  /** The board, in stage units, standing on the ground just in front of the animal. It stays
   *  inside the animal's own sector and clear of every animal's box (`signs.test.ts`). */
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
}

/** Keyed by animal. */
export const SIGN_SPOTS: Readonly<Partial<Record<ZooAnimalId, SignSpot>>> = {
  llama: { levelId: 'cartel-llama', word: 'llama', box: { x: 515, y: 94, w: 70, h: 38 } },
  mono: { levelId: 'cartel-mono', word: 'mono', box: { x: 554, y: 514, w: 66, h: 36 } },
  pato: { levelId: 'cartel-pato', word: 'pato', box: { x: 688, y: 206, w: 70, h: 38 } },
}

export type SignState = 'blank' | 'written'

export interface MapSign {
  readonly animal: ZooAnimalId
  readonly spot: SignSpot
  readonly state: SignState
  /** The child's own ink, when written. */
  readonly writing: Writing | null
}

/** The signs standing on the map: none before part 2, then one beside each animal that
 *  has one. A sign is written once its level is filed and the child's ink is kept; a filed
 *  level with no ink (an old device, a full quota) stays a blank board. */
export function mapSigns(
  records: Records,
  writings: Readonly<Record<string, Writing>>,
  standing: readonly ZooAnimalId[],
): readonly MapSign[] {
  if (!partTwoStarted(records)) return []
  const out: MapSign[] = []
  for (const animal of standing) {
    const spot = SIGN_SPOTS[animal]
    if (!spot) continue
    const writing = isFiled(records, spot.levelId) ? (writings[spot.word] ?? null) : null
    out.push({ animal, spot, state: writing ? 'written' : 'blank', writing })
  }
  return out
}

/** Whether this stop is one of the signs. */
export function isSignStop(entryLevel: string): boolean {
  return Object.values(SIGN_LEVEL_IDS).some((ids) => (ids as readonly string[]).includes(entryLevel))
}

/** What Pulpito says on the map while a sign is the next stop. */
export const SIGNS_MAP_LINE = '¡Volvieron todos! Pero la lluvia borró los carteles. ¡Vamos a escribirlos!'

/** Animals whose sign was written and has not been celebrated yet this session. Session
 *  memory on purpose, the same as `zoo/stars.ts`: the map remounts on every visit, and
 *  this is what lets the animal hop once for the sign just written. */
const celebrated = new Set<ZooAnimalId>()

export function takeNewlyWritten(signs: readonly MapSign[]): readonly ZooAnimalId[] {
  const fresh = signs.filter((s) => s.state === 'written' && !celebrated.has(s.animal)).map((s) => s.animal)
  for (const id of fresh) celebrated.add(id)
  return fresh
}

/** Tests only. */
export function forgetCelebratedSigns(): void {
  celebrated.clear()
}

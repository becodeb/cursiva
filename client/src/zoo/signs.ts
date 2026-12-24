// The enclosure signs of part 2: the rain erased them, and the child writes each animal's
// name back (`docs/30_SEGUNDA_PARTE_CARTELES.md`). Pure data and decisions; the drawing is
// `screen/MapSigns.tsx`. One row per animal: adding a sign is a row here, a `SIGNS` row in
// `levels/notebookLevels.ts` and a part 2 stop in `zoo/adventures.ts` and `zoo/journey.ts`.
import type { ZooAnimalId } from '../detective/assets'
import type { Writing } from './notebookWriting'
import { PART_TWO_START, partTwoStarted } from './journey'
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
  tortuga: { levelId: 'cartel-tortuga', word: 'tortuga', box: { x: 476, y: 512, w: 74, h: 36 } },
  delfin: { levelId: 'cartel-delfin', word: 'delfín', box: { x: 880, y: 214, w: 58, h: 36 } },
  oveja: { levelId: 'cartel-oveja', word: 'oveja', box: { x: 404, y: 106, w: 70, h: 38 } },
  abeja: { levelId: 'cartel-abeja', word: 'abeja', box: { x: 142, y: 386, w: 68, h: 38 } },
  vibora: { levelId: 'cartel-vibora', word: 'víbora', box: { x: 780, y: 410, w: 70, h: 38 } },
  erizo: { levelId: 'cartel-erizo', word: 'erizo', box: { x: 182, y: 122, w: 68, h: 38 } },
  pez: { levelId: 'cartel-pez', word: 'pez', box: { x: 404, y: 512, w: 66, h: 36 } },
}

/** The zoo's own sign, over the entrance: the last one, written with every letter learned. */
export const GATE_SIGN: SignSpot = { levelId: 'cartel-zoo', word: 'zoo', box: { x: 472, y: 552, w: 82, h: 42 } }

export type SignState = 'blank' | 'written'

export interface MapSign {
  /** Whose it is; `'zoo'` is the one at the entrance, which belongs to no animal. */
  readonly animal: ZooAnimalId | 'zoo'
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
  const stand = (animal: MapSign['animal'], spot: SignSpot): void => {
    const writing = isFiled(records, spot.levelId) ? (writings[spot.word] ?? null) : null
    out.push({ animal, spot, state: writing ? 'written' : 'blank', writing })
  }
  for (const animal of standing) {
    const spot = SIGN_SPOTS[animal]
    if (spot) stand(animal, spot)
  }
  stand('zoo', GATE_SIGN)
  return out
}

/** Whether this stop is one of the signs. */
export function isSignStop(entryLevel: string): boolean {
  return Object.values(SIGN_LEVEL_IDS).some((ids) => (ids as readonly string[]).includes(entryLevel))
}

/** What Pulpito says on the map while a sign is the next stop. */
const SIGNS_MAP_LINE = '¡Volvieron todos! Pero la lluvia borró los carteles. ¡Vamos a escribirlos!'
const NEXT_SIGN_LINE = '¡Con las letras que sabés ya podemos escribir otro cartel!'
const GATE_SIGN_LINE = '¡Falta un solo cartel: el de la entrada!'

/** The story is told once, at the first sign; after that each stop says what it is. */
export function signMapLine(entryLevel: string): string {
  if (entryLevel === PART_TWO_START) return SIGNS_MAP_LINE
  return entryLevel === GATE_SIGN.levelId ? GATE_SIGN_LINE : NEXT_SIGN_LINE
}

/** Animals whose sign was written and has not been celebrated yet this session. Session
 *  memory on purpose, the same as `zoo/stars.ts`: the map remounts on every visit, and
 *  this is what lets the animal hop once for the sign just written. */
const celebrated = new Set<ZooAnimalId>()

export function takeNewlyWritten(signs: readonly MapSign[]): readonly ZooAnimalId[] {
  const fresh = signs.flatMap((s) => (s.state === 'written' && s.animal !== 'zoo' && !celebrated.has(s.animal) ? [s.animal] : []))
  for (const id of fresh) celebrated.add(id)
  return fresh
}

/** Tests only. */
export function forgetCelebratedSigns(): void {
  celebrated.clear()
}

// What a child's card on the picker shows of their progress: the animals they rescued and
// the letters they wrote, as pictures only. Read from the child's own stored progress, so a
// card is recognisable and visibly grows. Pure over a storage; never throws.
import type { ZooAnimalId } from '../detective/assets'
import { NOTEBOOK_ANIMAL_IDS, isAnimalRescued } from '../zoo/notebook'
import { learnedLetters } from '../zoo/letterStrip'
import type { Writing } from '../zoo/notebookWriting'
import { readSnapshot } from './snapshot'
import { prefixedStorage, type StorageLike } from './storage'

export interface ProgressSign {
  /** Rescued animals, in the order the notebook lists them. */
  readonly animals: readonly ZooAnimalId[]
  /** Single letters the child wrote, in the order they learned them. */
  readonly letters: readonly Writing[]
}

export const NO_PROGRESS: ProgressSign = { animals: [], letters: [] }

export function progressSign(raw: StorageLike, profileId: string): ProgressSign {
  try {
    const snapshot = readSnapshot(prefixedStorage(raw, profileId), profileId, 0)
    const animals = NOTEBOOK_ANIMAL_IDS.filter((id) => isAnimalRescued(id, snapshot.levels))
    const letters = learnedLetters(snapshot.writings)
    return animals.length === 0 && letters.length === 0 ? NO_PROGRESS : { animals, letters }
  } catch {
    return NO_PROGRESS
  }
}

/** True when there is anything to draw on the card. */
export function hasSign(sign: ProgressSign | undefined): sign is ProgressSign {
  return !!sign && (sign.animals.length > 0 || sign.letters.length > 0)
}

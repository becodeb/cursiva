// Whether this child has already been through the caretaker's opening. Stored per
// child (`profiles/storage.ts` PER_CHILD_KEYS.prologueSeen), so a profile delete wipes
// it and another child on the same tablet still gets their own first time.
//
// Before this key the opening was "first visit until a level is recorded", which made it
// replay for a child who watched it and left before finishing a level. Existing children
// with records keep skipping it: `firstVisit` (App.tsx) still reads their records.
import { activeStorageOrNull } from '../profiles/active'
import { PER_CHILD_KEYS } from '../profiles/storage'

interface Reader {
  getItem(key: string): string | null
}
interface Writer {
  setItem(key: string, value: string): void
}

export function hasSeenPrologue(storage: Reader | null | undefined = activeStorageOrNull()): boolean {
  try {
    return storage?.getItem(PER_CHILD_KEYS.prologueSeen) === '1'
  } catch {
    return false
  }
}

/** Finished or skipped: the same to the child. Never throws. */
export function markPrologueSeen(storage: Writer | null | undefined = activeStorageOrNull()): void {
  try {
    storage?.setItem(PER_CHILD_KEYS.prologueSeen, '1')
  } catch {
    // A full quota or private mode: the worst case is the opening plays once more.
  }
}

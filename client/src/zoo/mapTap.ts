// Which animal taps on the map also lead into the adventure (kids-ready T5). The animal
// that stands in the highlighted sector sits right where the child looks and taps: it must
// go in, the same as the green button. Animals anywhere else just react, and a locked
// sector has no animals and no way in.
import type { ZooAnimalId } from '../detective/assets'
import { isOpen, nextAdventure, type Records, type ZooSector } from './sectors'

/** The level to enter when `animalId` is tapped, or `null` when the tap is only for the animal. */
export function levelForAnimalTap(animalId: ZooAnimalId, spotlight: ZooSector | null, records: Records): string | null {
  if (!spotlight || !isOpen(spotlight, records)) return null
  if (!spotlight.animals.some((a) => a.id === animalId)) return null
  return nextAdventure(spotlight, records)
}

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

/** What a tap on an open sector does. Only the next stop of the journey starts play; any other
 *  open sector makes Pulpito point to the next stop. Teacher/dev mode keeps everything open, and
 *  with no next stop (finale, or what is left is still locked) every open sector enters as before. */
export type SectorTap = 'enter' | 'point'

export function sectorTapAction(sector: ZooSector, spotlight: ZooSector | null, freeRoam: boolean): SectorTap {
  if (freeRoam || !spotlight) return 'enter'
  return sector.id === spotlight.id ? 'enter' : 'point'
}

/** The line Pulpito says when a tap was not on the next stop. */
export const POINT_TO_NEXT_LINE = '¡Vamos para allá!'

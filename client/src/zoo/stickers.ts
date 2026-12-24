// The figuritas: one for every finished page of the notebook (`zoo/practicePath.ts`), kept in
// the album of the libreta. They are derived from the number of pages, so there is nothing to
// save and nothing to lose. The same pictures come back on paper of another colour, sheet
// after sheet, so there is always one more to win.
import { ANIMAL_ART, GOAL_MEDUSA_ART, HAZARD_STARFISH_ART, type ArtImage } from '../detective/assets'
import { WORD_ART } from '../detective/wordArt'

export interface Sticker {
  readonly art: ArtImage
  /** What it shows, to be said. */
  readonly name: string
  /** Colour of its paper: one per sheet of the album. */
  readonly paper: string
}

const PICTURES: readonly (readonly [string, ArtImage])[] = (() => {
  const all: (readonly [string, ArtImage])[] = [
    ...Object.entries(WORD_ART).flatMap(([name, art]) => (art ? [[name, art] as const] : [])),
    ['gallina', ANIMAL_ART.gallina],
    ['medusa', GOAL_MEDUSA_ART],
    ['estrella de mar', HAZARD_STARFISH_ART],
  ]
  // The same drawing under two words is one figurita.
  const seen = new Set<string>()
  const unique = all.filter(([, art]) => !seen.has(art.href) && seen.add(art.href))
  // Shuffled once and for all: neighbours in the list (the family, the animals) come apart.
  const step = [7, 11, 13, 17].find((n) => unique.length % n !== 0) ?? 1
  return unique.map((_, i) => unique[(i * step) % unique.length])
})()

/** Figuritas on each sheet of the album. */
export const SHEET_SIZE = PICTURES.length

const PAPERS = ['#fff4d8', '#cfe8f3', '#fbd9c9', '#d6ecc9', '#e6d8f2', '#ffe28a', '#c8ebe2', '#f7cfe0']

/** The figurita won with page `number`, from 1. */
export function stickerFor(number: number): Sticker {
  const at = Math.max(0, number - 1)
  const [name, art] = PICTURES[at % SHEET_SIZE]
  return { name, art, paper: PAPERS[Math.floor(at / SHEET_SIZE) % PAPERS.length] }
}

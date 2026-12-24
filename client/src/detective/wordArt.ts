// What each written word means, as a picture: a child who cannot read yet has to see that
// "gato" is the cat, or the word is only a shape to trace. Keyed by the word exactly as it is
// written, accents included. A word with no row shows no picture; adding one is one row.
import { WORD_PICTURE_ART } from '../puppet/words'
import { ANIMAL_ART, ZOO_ANIMAL_ART, type ArtImage } from './assets'

export const WORD_ART: Readonly<Partial<Record<string, ArtImage>>> = {
  ...WORD_PICTURE_ART,
  gato: ANIMAL_ART.gato,
  vaca: ANIMAL_ART.vaca,
  // The signs name the animals of the zoo.
  llama: ZOO_ANIMAL_ART.llama,
  mono: ZOO_ANIMAL_ART.mono,
  pato: ZOO_ANIMAL_ART.pato,
  tortuga: ZOO_ANIMAL_ART.tortuga,
  delfín: ZOO_ANIMAL_ART.delfin,
  oveja: ZOO_ANIMAL_ART.oveja,
  abeja: ZOO_ANIMAL_ART.abeja,
  víbora: ZOO_ANIMAL_ART.vibora,
  erizo: ZOO_ANIMAL_ART.erizo,
  pez: ZOO_ANIMAL_ART.pez,
}

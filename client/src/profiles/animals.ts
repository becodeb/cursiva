// The sixteen animals a child can be, and the colours of their card. The same
// drawn animals double as the symbols of the picture key (`pictureKey.ts`): one
// vocabulary, nothing to read. `lupa` (an object) and `patito` (a second duck)
// are left out on purpose.
import type { PuppetName } from '../puppet/characters'

export const PROFILE_ANIMALS = [
  'pulpo',
  'pato',
  'oveja',
  'llama',
  'pez',
  'medusa',
  'tortuga',
  'mono',
  'erizo',
  'vibora',
  'abeja',
  'delfin',
  'caracol',
  'gallina',
  'vaca',
  'gato',
] as const satisfies readonly PuppetName[]

export type ProfileAnimal = (typeof PROFILE_ANIMALS)[number]

/** What the narrator says for each animal ("sos el pulpo"). */
export const ANIMAL_SPOKEN: Readonly<Record<ProfileAnimal, string>> = {
  pulpo: 'el pulpo',
  pato: 'el pato',
  oveja: 'la oveja',
  llama: 'la llama',
  pez: 'el pez',
  medusa: 'la medusa',
  tortuga: 'la tortuga',
  mono: 'el mono',
  erizo: 'el erizo',
  vibora: 'la víbora',
  abeja: 'la abeja',
  delfin: 'el delfín',
  caracol: 'el caracol',
  gallina: 'la gallina',
  vaca: 'la vaca',
  gato: 'el gato',
}

export const PROFILE_COLOURS = [
  { id: 'rojo', fill: '#f4a6a0', edge: '#c9564c' },
  { id: 'naranja', fill: '#f8c58f', edge: '#cc7a1f' },
  { id: 'amarillo', fill: '#f6e38b', edge: '#bfa11c' },
  { id: 'verde', fill: '#b5e0a0', edge: '#4f9a35' },
  { id: 'celeste', fill: '#a8dcef', edge: '#3a92b5' },
  { id: 'azul', fill: '#a9b9ee', edge: '#4a5fb8' },
  { id: 'violeta', fill: '#d2b4ec', edge: '#8650b3' },
  { id: 'rosa', fill: '#f4b6d6', edge: '#c24f8a' },
] as const

export type ProfileColourId = (typeof PROFILE_COLOURS)[number]['id']

const COLOUR_IDS: ReadonlySet<string> = new Set(PROFILE_COLOURS.map((c) => c.id))
const ANIMAL_IDS: ReadonlySet<string> = new Set(PROFILE_ANIMALS)

export function isProfileAnimal(value: unknown): value is ProfileAnimal {
  return typeof value === 'string' && ANIMAL_IDS.has(value)
}

export function isProfileColour(value: unknown): value is ProfileColourId {
  return typeof value === 'string' && COLOUR_IDS.has(value)
}

export function colourOf(id: ProfileColourId): (typeof PROFILE_COLOURS)[number] {
  return PROFILE_COLOURS.find((c) => c.id === id) ?? PROFILE_COLOURS[0]
}

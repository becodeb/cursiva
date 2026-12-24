// What the notebook pages practise, as data: the letters joined two by two, the words and the
// short phrases, each one ready as soon as its letters were met. `zoo/practicePath.ts` decides
// when each comes back and how much help it brings.
import { baseCharOf } from '../letters/anchors'

/** The letters in the order the story teaches them (`levels/notebookLevels.ts`). */
export const TEACHING_ORDER: readonly string[] = [...'mnuoaletipdgrcsfvbjhyzñqkxw']

export type Theme = 'animales' | 'comida' | 'casa' | 'familia' | 'naturaleza' | 'cuerpo' | 'juegos' | 'cortitas'

/** How a page of that theme is announced. */
export const THEME_NAMES: Readonly<Record<Theme, string>> = {
  animales: 'los animales',
  comida: 'la comida',
  casa: 'la casa',
  familia: 'la familia',
  naturaleza: 'la naturaleza',
  cuerpo: 'el cuerpo',
  juegos: 'jugar y pasear',
  cortitas: 'las cortitas',
}

const list = (text: string): readonly string[] => text.trim().split(/\s+/)

/** Common words a child of five to seven says, up to seven letters, so they fit the line large. */
export const THEME_WORDS: Readonly<Record<Theme, readonly string[]>> = {
  cortitas: list('un no la el tu ti mi sí más hola chau'),
  animales: list(`gato vaca foca rana loro koala oso pato mono llama oveja abeja pez delfín erizo tortuga
    víbora león lobo sapo perro conejo ratón burro cebra jirafa gallina gallo pollo toro zorro tigre
    puma búho pulpo ballena mosca hormiga araña ñandú yacaré panda topo nido ala pico cola ave`),
  comida: list(`pan queso uva pera banana limón tomate papa sopa torta helado leche huevo agua
    mate miel arroz galleta maní melón coco ajo jugo té kiwi`),
  casa: list('casa taza tapa mesa silla cama puerta llave vaso plato jarra reloj balde jabón vela lápiz libro hoja lupa'),
  familia: list('papá mamá bebé niño niña nena nene abuela abuelo tía tío amigo amiga hermano yo'),
  naturaleza: list(`sol luna ola mar nube río lluvia flor árbol pino isla nieve viento fuego arena piedra
    montaña semilla bosque lago`),
  cuerpo: list('mano dedo ojo boca nariz pelo pie oreja rodilla diente uña'),
  juegos: list('taxi auto tren avión barco pelota globo muñeca yoyó moto bici kayak circo títere payaso rueda hamaca zapato'),
}

/** Two or three short words together: the space is learned here, once the words are friends. */
export const PHRASES: readonly string[] = [
  'la luna', 'la ola', 'una ola', 'mi mano', 'mi papá', 'mi mamá', 'el pan', 'un pino', 'mi tío',
  'el gato', 'un dedo', 'el loro', 'la rana', 'el sol', 'mi casa', 'la foca', 'la sopa', 'mi cama',
  'la vaca', 'mi bebé', 'una uva', 'el oso', 'un ojo', 'la mesa', 'el lobo', 'un sapo', 'la nube',
  'soy yo', 'la taza', 'un pez', 'el mar', 'el río', 'la flor', 'un león', 'el tren', 'la moto',
  'el niño', 'el queso', 'un koala', 'un taxi', 'el pato', 'la miel', 'un globo', 'mi pelo',
  'la mano', 'mi dedo', 'tu mano', 'tu casa', 'tu gato', 'mi perro', 'mi libro', 'mi amigo',
  'la torta', 'la leche', 'una pera', 'el agua', 'el té', 'la silla', 'el vaso', 'el plato', 'la llave',
  'el árbol', 'la lluvia', 'el fuego', 'la isla', 'la abeja', 'la oveja', 'el erizo', 'el tigre', 'un búho',
  'el puma', 'el pulpo', 'el pie', 'la boca', 'mi nariz', 'la uña', 'el circo', 'mi bici', 'el auto', 'la pelota',
  'te amo', 'te quiero', 'yo leo', 'yo juego', 'yo dibujo', 'buen día', 'muy bien', 'hola papá', 'hola sol',
  'más agua', 'dos osos', 'tres gatos', 'sol y mar', 'pan y té', 'sal y ajo',
  'papá lee',
]

/** How many letters a child must have met for this text to be all theirs: 1 = only the first.
 *  An accent belongs to its vowel, the ñ is its own letter. */
export function lettersNeeded(text: string): number {
  return Math.max(
    ...[...text].filter((char) => char !== ' ').map((char) => {
      const at = TEACHING_ORDER.indexOf(char === 'ñ' ? char : baseCharOf(char))
      if (at < 0) throw new Error(`Letra que no se enseña: ${char} en ${text}`)
      return at + 1
    }),
  )
}

const VOWELS = 'aeiou'
/** Consonants whose syllables do not follow the plain rule. */
const SPECIAL_SYLLABLES: Readonly<Record<string, readonly string[]>> = {
  q: ['que', 'qui'],
  g: ['ga', 'go', 'gu', 'gue', 'gui'],
  // Rare letters: only the syllables a child meets in a word.
  k: ['ka', 'ko', 'ki'],
  x: ['xi', 'axi'],
  w: ['wi', 'iwi'],
}
/** Consonants that also close a syllable. */
const CLOSERS = 'nlrsm'

/** Letters joined, before any word: `mm` and `mn` while there is no vowel yet, then syllables. */
export const GROUPS: readonly string[] = (() => {
  const out = ['mm', 'nn', 'mn', 'nm']
  for (const consonant of TEACHING_ORDER.filter((c) => !VOWELS.includes(c))) {
    const own = SPECIAL_SYLLABLES[consonant]
    if (own) {
      out.push(...own)
      continue
    }
    for (const vowel of VOWELS) out.push(consonant + vowel)
    if (CLOSERS.includes(consonant)) for (const vowel of VOWELS) out.push(vowel + consonant)
  }
  return [...out, 'oa', 'ue', 'ie', 'ai', 'lla', 'lle', 'llo', 'rra', 'rro', 'cha', 'che', 'cho', 'pla', 'tra', 'bra', 'flo', 'gru']
    // `la`, `un` or `mi` are words already.
    .filter((text) => !Object.values(THEME_WORDS).some((words) => words.includes(text)))
    .map((text, i) => ({ text, i, at: lettersNeeded(text) }))
    .sort((a, b) => a.at - b.at || a.i - b.i)
    .map((g) => g.text)
})()

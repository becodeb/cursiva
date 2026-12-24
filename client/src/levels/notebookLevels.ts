// The levels of the bridge to cursive (`docs/25` 4.2 to 4.6, `docs/21` §3.3). Data,
// generated from one table, so a letter's whole sequence is one row: the family's
// gesture made small on the rule, then each letter in the detective's notebook, then
// the words those letters allow. Every id here is persisted: add, never rename.
import { buildWord } from '../letters/combinations'
import { exitKindFor } from '../letters/anchors'
import { LETTER_REGISTRY } from '../letters/registry'
import { flattenPathD } from '../letters/svgLetter'
import type { ArtImage } from '../detective/assets'
import { ZOO_ANIMAL_ART } from '../detective/assets'
import { bridges, garland, loops, ovals, peaks } from './paths'
import type { LetterMorphConfig, LevelConfig, LevelFeedback, LevelRules, LevelView } from './types'

const FEEDBACK: LevelFeedback = { tone: true, haptics: true, rail: false }

/** Wide enough for a fingertip at the zoom a letter is shown at. */
const LETTER_CORRIDOR = 46
const WORD_CORRIDOR = 60
const BRIDGE_CORRIDOR = 56
/** Far under a wobbly stroke's 75 to 80 (`game/letterScore.test.ts`): this pillar
 *  is there to stop a zigzag and a stroke made of stops, not a small hand. */
const LETTER_MIN_FLUENCY = 35
const LETTER_MIN_ACCURACY = 60
const FREEHAND_MIN_ACCURACY = 50

/** A letter or a word with a dot or a cross is the joined stroke and then one stroke for
 *  each pen lift, always in that order. The lifts are free; any more cost fluency. */
function letterRules(minAccuracy: number, strokeCount = 1): LevelRules {
  return {
    mustBeContinuous: strokeCount === 1,
    enforceOrder: true,
    minFluency: LETTER_MIN_FLUENCY,
    minAccuracy,
    ...(strokeCount > 1 ? { strokeCount } : null),
  }
}

/** The strokes of a letter, in writing order: its body, then the dot or the cross. */
function strokesOf(char: string): string[] {
  const { d, segments } = LETTER_REGISTRY[char].pathDefinition
  return segments ?? [d]
}

/** A window on the sheet: down to the baseline, up to whatever the writing reaches. */
function bandFor(paths: readonly string[]): { y: number; height: number; width: number } {
  const points = paths.flatMap((d) => flattenPathD(d).points)
  const xs = points.map((p) => p.x)
  const top = Math.min(...points.map((p) => p.y))
  const y = top < 280 ? 130 : 240
  return { y, height: 470 - y, width: Math.max(...xs) - Math.min(...xs) }
}

/** Room between the model's end and the child's start dot in the copy step, in the page's
 *  own units. The dot is 22 wide on each side of the start, so this leaves a clear
 *  stretch of paper about as long as the dot is wide: with less, the model reads as
 *  the line the child has to carry on from. */
export const MODEL_GAP = 80
/** Margin the copy page keeps beside the model and the child's letter, in total. */
const COPY_MARGIN = 110

/** The page for one letter, whose writing is `letterWidth` wide: one size for all of its
 *  steps, with room for the letter, its model and the gap between them. `modelDx` is how
 *  far the model sits to the left of the child's own place, `shiftX` how far the child's
 *  letter moves right of the page's middle so the pair is centred as a whole. */
export function copyLayout(letterWidth: number): { width: number; modelDx: number; shiftX: number } {
  const width = Math.max(640, Math.ceil(letterWidth * 2 + MODEL_GAP + COPY_MARGIN))
  const modelDx = Math.max(Math.round(width * 0.42), Math.ceil(letterWidth + MODEL_GAP))
  return { width, modelDx, shiftX: Math.round(modelDx / 2) }
}

/** Letters written side by side on a calco and a punteado line, like a calligraphy notebook. */
export const ROW_REPEAT = 3
/** Paper between one slot's letter and the next one's, in sheet units. */
const SLOT_GAP = 150
const ROW_MARGIN = 90

/** The page for a row of `ROW_REPEAT` slots, each wide enough for a letter of `letterWidth`. */
export function rowLayout(letterWidth: number): { width: number; slotWidth: number } {
  const slotWidth = Math.ceil(letterWidth + SLOT_GAP)
  return { width: Math.max(640, slotWidth * ROW_REPEAT + ROW_MARGIN), slotWidth }
}

/** How far slot `index` (0-based) sits from the middle of the line. */
export function slotShift(index: number, slotWidth: number): number {
  return (index - (ROW_REPEAT - 1) / 2) * slotWidth
}

function letterView(char: string, shift = 0): LevelView {
  const { y, height, width } = bandFor(strokesOf(char))
  return { width: copyLayout(width).width, y, height, shiftX: shift }
}

interface LetterRow {
  readonly char: string
  /** Its name with the article, as it is said aloud. */
  readonly named: string
  /** A word with that letter's sound, one the child knows: the name alone does not say it. */
  readonly anchor: string
  /** Spoken while the arm draws it. */
  readonly description: string
  /** The bridge whose gesture it starts with, the family that taught it, and how much of the
   *  child's line there is one gesture of this letter. */
  readonly from: readonly [bridgeLevelId: string, family: string, fraction: number]
  /** Ends a sitting: back to the map, the rest waits there. Who cheers for it. */
  readonly sittingEnd?: ArtImage
}

const PUENTES = ['duck-puente', 'duck', 2 / 3] as const
const GUIRNALDA = ['fish-puente', 'fish', 2 / 3] as const
const VUELTA = ['turtle-puente', 'turtles', 1 / 3] as const
const RULO = ['monkey-puente', 'monkeys', 1 / 3] as const
const PICO = ['tip-puente', 'tip', 1 / 3] as const

/** In the order a child reaches them: `zoo/journey.ts` follows the story, and
 *  the duck comes first (`docs/25` 4.6's pairs, each after its own family). */
const LETTERS: readonly LetterRow[] = [
  { char: 'm', named: 'la eme', anchor: 'mono', from: ['duck-puente', 'duck', 1], sittingEnd: ZOO_ANIMAL_ART.pato, description: 'Subo y bajo, tres puentes, sin levantar el dedo. ¡Mirá!' },
  { char: 'n', named: 'la ene', anchor: 'nube', from: PUENTES, description: 'Subo y bajo, dos puentes, sin levantar el dedo. ¡Mirá!' },
  { char: 'u', named: 'la u', anchor: 'uva', from: GUIRNALDA, sittingEnd: ZOO_ANIMAL_ART.pez, description: 'Subo, bajo con una pancita, subo y bajo. ¡Mirá!' },
  { char: 'o', named: 'la o', anchor: 'oso', from: VUELTA, sittingEnd: ZOO_ANIMAL_ART.tortuga, description: 'Subo, doy la vuelta para atrás y termino arriba, en la banderita.' },
  { char: 'a', named: 'la a', anchor: 'abeja', from: VUELTA, description: 'Subo, doy la vuelta para atrás, cierro arriba y bajo.' },
  { char: 'l', named: 'la ele', anchor: 'luna', from: RULO, sittingEnd: ZOO_ANIMAL_ART.mono, description: 'Subo bien alto, doy la vuelta y bajo derecho a la raya.' },
  { char: 'e', named: 'la e', anchor: 'erizo', from: RULO, sittingEnd: ZOO_ANIMAL_ART.mono, description: 'Subo un poquito, doy una vuelta chiquita y bajo a la raya.' },
  // Part 2 (`docs/30`): a box of new letters before each new sign. Tramo 1.
  { char: 't', named: 'la te', anchor: 'tortuga', from: PICO, sittingEnd: ZOO_ANIMAL_ART.pato, description: 'Subo, bajo derecho a la raya y salgo. Después, la rayita. ¡Mirá!' },
  { char: 'i', named: 'la i', anchor: 'isla', from: PICO, description: 'Subo a la punta, bajo y salgo. Después, el puntito. ¡Mirá!' },
  { char: 'p', named: 'la pe', anchor: 'pato', from: PICO, sittingEnd: ZOO_ANIMAL_ART.pato, description: 'Subo, bajo hasta el fondo, subo y doy la vuelta. ¡Mirá!' },
  // Tramo 2: d and g open with the turn of the a.
  { char: 'd', named: 'la de', anchor: 'dedo', from: VUELTA, sittingEnd: ZOO_ANIMAL_ART.tortuga, description: 'Como la a, pero subo bien alto y bajo a la raya. ¡Mirá!' },
  { char: 'g', named: 'la ge', anchor: 'gato', from: VUELTA, description: 'Como la a, pero bajo hasta el fondo y hago un rulo. ¡Mirá!' },
  { char: 'r', named: 'la erre', anchor: 'rana', from: PICO, description: 'Subo a la punta, hago un hombrito y bajo a la raya. ¡Mirá!' },
  // Tramo 3.
  { char: 'c', named: 'la ce', anchor: 'casa', from: VUELTA, sittingEnd: ZOO_ANIMAL_ART.delfin, description: 'Subo, doy media vuelta para atrás y salgo por la raya. ¡Mirá!' },
  { char: 's', named: 'la ese', anchor: 'sol', from: PICO, description: 'Subo a la punta, bajo con una pancita y salgo por la raya.' },
  { char: 'f', named: 'la efe', anchor: 'foca', from: RULO, description: 'Un rulo alto, bajo hasta el fondo y otro rulo abajo. ¡Mirá!' },
  // Tramo 4. In Argentina the two are "ve corta" and "be larga": the sound is the same.
  { char: 'v', named: 'la ve corta', anchor: 'vaca', from: PUENTES, sittingEnd: ZOO_ANIMAL_ART.abeja, description: 'Un puente, subo otra vez y termino arriba, en la banderita.' },
  { char: 'b', named: 'la be larga', anchor: 'burro', from: RULO, description: 'Un rulo alto, bajo, subo un poco y termino en la banderita.' },
  { char: 'j', named: 'la jota', anchor: 'jirafa', from: PICO, description: 'Subo, bajo al fondo y hago un rulo. Después, el puntito.' },
  // Tramo 5. The ñ comes last: it is the n, which by now is an old friend, with its hat.
  { char: 'h', named: 'la hache', anchor: 'hoja', from: RULO, sittingEnd: ZOO_ANIMAL_ART.erizo, description: 'Un rulo alto, bajo derecho a la raya y hago un puente. ¡Mirá!' },
  { char: 'y', named: 'la i griega', anchor: 'yoyó', from: GUIRNALDA, description: 'Como la u, pero bajo hasta el fondo y hago un rulo. ¡Mirá!' },
  { char: 'z', named: 'la zeta', anchor: 'zapato', from: RULO, description: 'Subo, doy la vuelta, y abajo hago un rulo hasta el fondo.' },
  { char: 'ñ', named: 'la eñe', anchor: 'ñandú', from: PUENTES, description: 'Como la ene, y al final su sombrerito. ¡Mirá!' },
  // Tramo 6: the four rare ones.
  { char: 'q', named: 'la cu', anchor: 'queso', from: VUELTA, sittingEnd: ZOO_ANIMAL_ART.mono, description: 'Como la a, pero bajo al fondo y vuelvo. Después, la rayita.' },
  { char: 'k', named: 'la ka', anchor: 'koala', from: RULO, description: 'Un rulo alto, bajo, hago un nudito y salgo por la raya. ¡Mirá!' },
  { char: 'x', named: 'la equis', anchor: 'taxi', from: PICO, description: 'Una línea que sube. Después, otra que baja y la cruza. ¡Mirá!' },
  { char: 'w', named: 'la doble ve', anchor: 'kiwi', from: GUIRNALDA, description: 'Como la u, subo otra vez y termino arriba, en la banderita.' },
]

/** What a letter is called when it is said aloud on its own (`screen/LetterStrip.tsx`). */
export function spokenLetter(char: string): string {
  const row = LETTERS.find((r) => r.char === char)
  return row ? `${row.named}, de ${row.anchor}` : char
}

function morphOf({ from: [bridgeLevelId, family, fraction], named, anchor }: LetterRow): LetterMorphConfig {
  return { bridgeLevelId, family, fraction, line: `¡Mirá tu línea! ¡Se convierte en ${named}, de ${anchor}!` }
}

const DOTTED_HINT = 'Seguí los puntitos con el dedo.'

/** A letter or a word as part of a level id: plain ASCII, because ids travel in links. */
function idPart(text: string): string {
  if (text === 'ñ') return 'enie'
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function letterLevelIds(char: string): readonly string[] {
  const id = idPart(char)
  return [`${id}-calco`, `${id}-punteado`, `${id}-copia`, `${id}-memoria`]
}

function letterLevels(row: LetterRow): LevelConfig[] {
  const { char, description, named, anchor } = row
  const paths = strokesOf(char)
  const letterRule = (minAccuracy: number): LevelRules => letterRules(minAccuracy, paths.length)
  const base = {
    phase: 3 as const,
    kind: 'path' as const,
    surface: 'ruled' as const,
    maze: false,
    resetOnContact: false,
    carrier: false,
    feedback: FEEDBACK,
    paths,
    corridorWidth: LETTER_CORRIDOR,
    showGuide: true,
    letters: [char],
    demo: true,
  }
  const view = letterView(char)
  const strip = rowLayout(bandFor(paths).width)
  // The first slot is the leftmost: the wrapper moves the guide along the line.
  const rowView = { ...view, width: strip.width, shiftX: slotShift(0, strip.slotWidth) }
  const layout = copyLayout(bandFor(paths).width)
  const highExit = exitKindFor(char) !== 'baseline'
  const [trace, dotted, copy, memory] = letterLevelIds(char)
  return [
    {
      ...base,
      id: trace,
      title: `La ${char}`,
      hint: `${description} Ahora vos.`,
      rules: letterRule(LETTER_MIN_ACCURACY),
      view: rowView,
      guideBand: 'full',
      demoSeconds: 5,
      notebook: { step: 'trace', text: char, morph: morphOf(row), repeat: ROW_REPEAT, slotWidth: strip.slotWidth },
    },
    {
      ...base,
      id: dotted,
      title: `La ${char} de puntitos`,
      hint: highExit ? `${DOTTED_HINT} Terminá arriba, en la banderita.` : DOTTED_HINT,
      rules: letterRule(LETTER_MIN_ACCURACY),
      view: rowView,
      guideBand: 'dotted',
      demoSeconds: 5,
      notebook: { step: 'dotted', text: char, repeat: ROW_REPEAT, slotWidth: strip.slotWidth },
    },
    {
      ...base,
      id: copy,
      title: `Copiá la ${char}`,
      hint: `Mirá ${named}, de ${anchor}. Hacé una igual acá al lado.${highExit ? ' Terminá arriba.' : ''}`,
      rules: letterRule(FREEHAND_MIN_ACCURACY),
      view: { ...view, shiftX: layout.shiftX },
      guideBand: 'minimal',
      demoSeconds: 5,
      keepWriting: char,
      notebook: { step: 'copy', text: char, freehand: true, modelDx: layout.modelDx },
    },
    {
      ...base,
      id: memory,
      title: `La ${char} de memoria`,
      hint: `Ahora sin mirar: ${named}, de ${anchor}. ¿Te acordás cómo era?`,
      rules: letterRule(FREEHAND_MIN_ACCURACY),
      view,
      guideBand: 'none',
      demoSeconds: 5,
      keepWriting: char,
      notebook: { step: 'memory', text: char, freehand: true, ...(row.sittingEnd ? { sittingEnd: { named, animal: row.sittingEnd } } : null) },
    },
  ]
}

/** Calco, copia, memoria: the routine again, without its dotted step. */
function secondLetterIds(char: string): readonly string[] {
  const [trace, , copy, memory] = letterLevelIds(char)
  return [trace, copy, memory]
}

interface WordRow {
  readonly id: string
  readonly word: string
  readonly animal: ArtImage
  /** The word ends a sitting: its keepsake goes back to the map. */
  readonly sittingEnd?: true
}

/** Each built only from letters practised before it (`docs/30` lists them by tramo). */
export const WORDS: readonly WordRow[] = [
  { id: 'palabra-un', word: 'un', animal: ZOO_ANIMAL_ART.pez },
  { id: 'palabra-no', word: 'no', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-mano', word: 'mano', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-la', word: 'la', animal: ZOO_ANIMAL_ART.mono },
  { id: 'palabra-el', word: 'el', animal: ZOO_ANIMAL_ART.mono },
  { id: 'palabra-ola', word: 'ola', animal: ZOO_ANIMAL_ART.mono },
  { id: 'palabra-luna', word: 'luna', animal: ZOO_ANIMAL_ART.mono },
  { id: 'palabra-tu', word: 'tu', animal: ZOO_ANIMAL_ART.pato },
  { id: 'palabra-ti', word: 'ti', animal: ZOO_ANIMAL_ART.pato, sittingEnd: true },
  { id: 'palabra-pan', word: 'pan', animal: ZOO_ANIMAL_ART.pato },
  { id: 'palabra-tapa', word: 'tapa', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-pino', word: 'pino', animal: ZOO_ANIMAL_ART.mono },
  { id: 'palabra-dedo', word: 'dedo', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-gato', word: 'gato', animal: ZOO_ANIMAL_ART.tortuga, sittingEnd: true },
  { id: 'palabra-rana', word: 'rana', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-loro', word: 'loro', animal: ZOO_ANIMAL_ART.tortuga, sittingEnd: true },
  { id: 'palabra-papa', word: 'papá', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-mama', word: 'mamá', animal: ZOO_ANIMAL_ART.tortuga },
  { id: 'palabra-casa', word: 'casa', animal: ZOO_ANIMAL_ART.delfin },
  { id: 'palabra-sol', word: 'sol', animal: ZOO_ANIMAL_ART.delfin, sittingEnd: true },
  { id: 'palabra-foca', word: 'foca', animal: ZOO_ANIMAL_ART.delfin },
  { id: 'palabra-vaca', word: 'vaca', animal: ZOO_ANIMAL_ART.abeja },
  { id: 'palabra-bebe', word: 'bebé', animal: ZOO_ANIMAL_ART.abeja, sittingEnd: true },
  { id: 'palabra-ojo', word: 'ojo', animal: ZOO_ANIMAL_ART.abeja },
  { id: 'palabra-yo', word: 'yo', animal: ZOO_ANIMAL_ART.erizo },
  { id: 'palabra-hola', word: 'hola', animal: ZOO_ANIMAL_ART.erizo, sittingEnd: true },
  { id: 'palabra-taza', word: 'taza', animal: ZOO_ANIMAL_ART.erizo },
  { id: 'palabra-zapato', word: 'zapato', animal: ZOO_ANIMAL_ART.erizo },
  { id: 'palabra-ninio', word: 'niño', animal: ZOO_ANIMAL_ART.erizo },
  { id: 'palabra-queso', word: 'queso', animal: ZOO_ANIMAL_ART.mono },
  { id: 'palabra-koala', word: 'koala', animal: ZOO_ANIMAL_ART.mono, sittingEnd: true },
  { id: 'palabra-taxi', word: 'taxi', animal: ZOO_ANIMAL_ART.mono, sittingEnd: true },
  { id: 'palabra-kiwi', word: 'kiwi', animal: ZOO_ANIMAL_ART.mono },
]

/** What the pen goes back to do once the word is written: "el puntito y la tilde". */
export function finishingMarks(word: string): string | null {
  const marks: string[] = []
  if (/[tq]/.test(word)) marks.push('la rayita')
  if (/[ij]/.test(word)) marks.push('el puntito')
  if (/ñ/.test(word)) marks.push('el sombrerito')
  if (/[áéíóú]/.test(word)) marks.push('la tilde')
  return marks.length > 0 ? marks.join(' y ') : null
}

function wordHint(word: string): string {
  const marks = finishingMarks(word)
  return marks
    ? `Escribimos ${word} de corrido. Al final, ${marks}. Ahora vos.`
    : `Ahora escribimos ${word}, todo de corrido. ¡Mirá! Ahora vos.`
}

/** The same word from memory: tracing it teaches the joins, and only writing it without a
 *  model asks the child to bring the letters back (`docs/25` C8). It is said, never shown. */
export function dictationId(wordId: string): string {
  return wordId.replace(/^palabra-/, 'dictado-')
}

/** `base` is the word's own level: the line is the same, and joining it twice is slow. */
function dictationLevel(row: WordRow, base: LevelConfig): LevelConfig {
  return {
    ...base,
    id: dictationId(row.id),
    title: `Dictado: ${row.word}`,
    hint: `Decí despacito: ${row.word}. Ahora escribila sin mirar.`,
    rules: { ...base.rules, minAccuracy: FREEHAND_MIN_ACCURACY },
    guideBand: 'none',
    notebook: { step: 'memory', text: row.word, freehand: true, animal: row.animal },
  }
}

/** A word written on an enclosure's wooden sign (part 2). The same level as a notebook
 *  word, drawn on a board. Adding an animal's sign is one row here, one in `zoo/signs.ts`
 *  and a part 2 stop (`docs/30_SEGUNDA_PARTE_CARTELES.md`). */
interface SignRow extends WordRow {
  readonly hint: string
}

function animalSign(id: string, word: string, animal: ArtImage): SignRow {
  return { id, word, animal, hint: `Escribí ${word} en el cartel, así todos saben quién vive acá.` }
}

export const SIGNS: readonly SignRow[] = [
  animalSign('cartel-llama', 'llama', ZOO_ANIMAL_ART.llama),
  animalSign('cartel-mono', 'mono', ZOO_ANIMAL_ART.mono),
  animalSign('cartel-pato', 'pato', ZOO_ANIMAL_ART.pato),
  animalSign('cartel-tortuga', 'tortuga', ZOO_ANIMAL_ART.tortuga),
  animalSign('cartel-delfin', 'delfín', ZOO_ANIMAL_ART.delfin),
  animalSign('cartel-oveja', 'oveja', ZOO_ANIMAL_ART.oveja),
  animalSign('cartel-abeja', 'abeja', ZOO_ANIMAL_ART.abeja),
  animalSign('cartel-vibora', 'víbora', ZOO_ANIMAL_ART.vibora),
  animalSign('cartel-erizo', 'erizo', ZOO_ANIMAL_ART.erizo),
  animalSign('cartel-pez', 'pez', ZOO_ANIMAL_ART.pez),
  // The last one is the zoo's own, over the entrance: with every letter learned it opens again.
  { id: 'cartel-zoo', word: 'zoo', animal: ZOO_ANIMAL_ART.mono, hint: 'El último cartel, el de la entrada. ¡Escribí zoo y abrimos!' },
]

function signLevel(row: SignRow): LevelConfig {
  const base = wordLevel(row)
  return {
    ...base,
    title: `El cartel: ${row.word}`,
    hint: row.hint,
    notebook: { step: 'word', text: row.word, animal: row.animal, surface: 'sign' },
  }
}

function wordLevel({ id, word, animal, sittingEnd }: WordRow): LevelConfig {
  const config = buildWord(word.split(''))
  // The joined stroke, then the dots and crosses its letters leave for last.
  const paths = config.pathDefinition.segments ?? [config.pathDefinition.d]
  const { y, height } = bandFor(paths)
  return {
    id,
    phase: 5,
    kind: 'path',
    surface: 'ruled',
    maze: false,
    resetOnContact: false,
    carrier: false,
    feedback: FEEDBACK,
    title: `La palabra ${word}`,
    hint: wordHint(word),
    paths,
    corridorWidth: WORD_CORRIDOR,
    rules: letterRules(LETTER_MIN_ACCURACY, paths.length),
    showGuide: true,
    letters: word.split(''),
    demo: true,
    demoSeconds: 7,
    view: { width: 640, y, height },
    guideBand: 'full',
    keepWriting: word,
    notebook: { step: 'word', text: word, animal, ...(sittingEnd ? { sittingEnd: { named: word, animal } } : null) },
  }
}

function bridgeLevel(id: string, title: string, hint: string, path: string, y: number): LevelConfig {
  return {
    id,
    phase: 3,
    title,
    hint,
    kind: 'path',
    surface: 'ruled',
    maze: false,
    resetOnContact: false,
    carrier: false,
    feedback: FEEDBACK,
    paths: [path],
    corridorWidth: BRIDGE_CORRIDOR,
    rules: { mustBeContinuous: true, enforceOrder: true, minFluency: 0, minAccuracy: LETTER_MIN_ACCURACY },
    showGuide: true,
    // No letter yet: the gesture is what is being carried over.
    letters: [],
    demo: true,
    demoSeconds: 4,
    view: { width: 760, y, height: 470 - y },
    guideBand: 'full',
    peekingRule: true,
    keepWriting: id,
  }
}

/** The gesture a family already knows, at letter size. */
export const BRIDGE_LEVELS: readonly LevelConfig[] = [
  bridgeLevel(
    'duck-puente',
    'Los puentes en la línea',
    'Los puentes del pato, ahora chiquitos, sobre la línea.',
    bridges({ x0: 170, x1: 590, yTop: 300, yBase: 420, cycles: 3, footRise: 62, footLean: 4, topHandle: 34 }),
    240,
  ),
  bridgeLevel(
    'fish-puente',
    'La guirnalda en la línea',
    'La guirnalda de los peces, ahora chiquita, sobre la línea.',
    garland({ x0: 170, x1: 590, yTop: 300, yBottom: 420, cycles: 3 }),
    240,
  ),
  bridgeLevel(
    'turtle-puente',
    'Las vueltas en la línea',
    'Las vueltas de la tortuga, ahora chiquitas, sobre la línea.',
    ovals({ x0: 160, x1: 600, cy: 360, rx: 52, ry: 60, count: 3 }),
    240,
  ),
  bridgeLevel(
    'tip-puente',
    'Los picos en la línea',
    'Subimos a la punta y bajamos derechito: tres picos, sin levantar el dedo.',
    peaks({ x0: 170, yBase: 420, yTop: 290, count: 3, width: 130 }),
    240,
  ),
  bridgeLevel(
    'monkey-puente',
    'Los rulos en la línea',
    'Los rulos del mono, ahora chiquitos, sobre la línea.',
    loops({ x0: 150, x1: 610, yBase: 420, yTop: 180, cycles: 3 }),
    130,
  ),
]

export const LETTER_LEVELS: readonly LevelConfig[] = LETTERS.flatMap(letterLevels)
export const SIGN_LEVELS: readonly LevelConfig[] = SIGNS.map(signLevel)
const PLAIN_WORD_LEVELS: readonly LevelConfig[] = WORDS.map(wordLevel)
export const DICTATION_LEVELS: readonly LevelConfig[] = WORDS.map((row, i) => dictationLevel(row, PLAIN_WORD_LEVELS[i]))
export const WORD_LEVELS: readonly LevelConfig[] = [...PLAIN_WORD_LEVELS, ...SIGN_LEVELS]

/** The levels of each chapter, in play order. Here rather than in `zoo/`, because
 *  both the sectors and the adventures read it and adventures imports sectors. */
export const CHAPTER_LEVEL_IDS = {
  mn: ['duck-puente', ...letterLevelIds('m'), ...secondLetterIds('n')],
  u: ['fish-puente', ...letterLevelIds('u'), 'palabra-un'],
  oa: ['turtle-puente', ...letterLevelIds('o'), ...secondLetterIds('a'), 'palabra-no', 'palabra-mano'],
  le: ['monkey-puente', ...letterLevelIds('l'), ...secondLetterIds('e'), 'palabra-la', 'palabra-el', 'palabra-ola', 'palabra-luna'],
  // Part 2, tramo 1: five levels a sitting, as the others (`sittingEnd` on te, ti and pe).
  tip: [
    'tip-puente',
    ...letterLevelIds('t'),
    ...secondLetterIds('i'),
    'palabra-tu',
    'palabra-ti',
    ...letterLevelIds('p'),
    'palabra-pan',
    'palabra-tapa',
    'palabra-pino',
  ],
  // The rest of the alphabet. No bridge level: the gestures are all known by now, and each
  // letter opens on the one it starts with (`from`). Each chapter ends on a dictation of a
  // word from an earlier sitting.
  dgr: [
    ...letterLevelIds('d'),
    ...secondLetterIds('g'),
    'palabra-dedo',
    'palabra-gato',
    ...secondLetterIds('r'),
    'palabra-rana',
    'palabra-loro',
    'palabra-papa',
    'palabra-mama',
    'dictado-gato',
  ],
  csf: [
    ...letterLevelIds('c'),
    ...secondLetterIds('s'),
    'palabra-casa',
    'palabra-sol',
    ...secondLetterIds('f'),
    'palabra-foca',
    'dictado-sol',
  ],
  vbj: [
    ...letterLevelIds('v'),
    ...secondLetterIds('b'),
    'palabra-vaca',
    'palabra-bebe',
    ...secondLetterIds('j'),
    'palabra-ojo',
    'dictado-vaca',
  ],
  hyz: [
    ...letterLevelIds('h'),
    ...secondLetterIds('y'),
    'palabra-yo',
    'palabra-hola',
    ...secondLetterIds('z'),
    'palabra-taza',
    'palabra-zapato',
  ],
  // The ñ has a box of its own: one sitting, and the only letter of the alphabet that is ours.
  enie: [...secondLetterIds('ñ'), 'palabra-ninio', 'dictado-hola'],
  qkxw: [
    ...letterLevelIds('q'),
    ...secondLetterIds('k'),
    'palabra-queso',
    'palabra-koala',
    ...secondLetterIds('x'),
    'palabra-taxi',
    ...secondLetterIds('w'),
    'palabra-kiwi',
    'dictado-koala',
  ],
} as const

/** Part 2's first stops, one per sign (`zoo/adventures.ts`). */
export const SIGN_LEVEL_IDS = {
  llama: ['cartel-llama'],
  mono: ['cartel-mono'],
  pato: ['cartel-pato'],
  tortuga: ['cartel-tortuga'],
  delfin: ['cartel-delfin'],
  oveja: ['cartel-oveja'],
  abeja: ['cartel-abeja'],
  vibora: ['cartel-vibora'],
  erizo: ['cartel-erizo'],
  pez: ['cartel-pez'],
  zoo: ['cartel-zoo'],
} as const

/** A second letter's dotted step is left out of the story: the child already knows the
 *  routine, and tracing then copying is what the evidence asks for (`docs/25` C8). The
 *  levels stay in the catalog, because a level id is never deleted: a child who filed
 *  one keeps it, and a dev link still opens it. */
export const RESTING_LEVEL_IDS: readonly string[] = [...'naeigrsfbjyzñkxw'].map((char) => letterLevelIds(char)[1])

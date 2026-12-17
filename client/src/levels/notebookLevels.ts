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
import type { LetterMorphConfig, LevelConfig, LevelFeedback, LevelRules, LevelView, NotebookStep } from './types'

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
  /** Spoken while the arm draws it. */
  readonly description: string
  readonly morph: LetterMorphConfig
  /** The first letter of a pair ends a sitting: back to the map, the rest waits there. */
  readonly sittingEnd?: { readonly named: string; readonly animal: ArtImage }
}

function morph(bridgeLevelId: string, family: string, fraction: number, named: string): LetterMorphConfig {
  return { bridgeLevelId, family, fraction, line: `¡Mirá tu línea! ¡Se convierte en ${named}!` }
}

/** In the order a child reaches them: `zoo/journey.ts` follows the story, and
 *  the duck comes first (`docs/25` 4.6's pairs, each after its own family). */
const LETTERS: readonly LetterRow[] = [
  {
    char: 'm',
    description: 'Subo y bajo, tres puentes, sin levantar el dedo. ¡Mirá!',
    morph: morph('duck-puente', 'duck', 1, 'la eme'),
    sittingEnd: { named: 'la eme', animal: ZOO_ANIMAL_ART.pato },
  },
  {
    char: 'n',
    description: 'Subo y bajo, dos puentes, sin levantar el dedo. ¡Mirá!',
    morph: morph('duck-puente', 'duck', 2 / 3, 'la ene'),
  },
  {
    char: 'u',
    description: 'Subo, bajo con una pancita, subo y bajo. ¡Mirá!',
    morph: morph('fish-puente', 'fish', 2 / 3, 'la u'),
    sittingEnd: { named: 'la u', animal: ZOO_ANIMAL_ART.pez },
  },
  {
    char: 'o',
    description: 'Subo, doy la vuelta para atrás y termino arriba, en la marca naranja.',
    morph: morph('turtle-puente', 'turtles', 1 / 3, 'la o'),
    sittingEnd: { named: 'la o', animal: ZOO_ANIMAL_ART.tortuga },
  },
  {
    char: 'a',
    description: 'Subo, doy la vuelta para atrás, cierro arriba y bajo.',
    morph: morph('turtle-puente', 'turtles', 1 / 3, 'la a'),
  },
  {
    char: 'l',
    description: 'Subo bien alto, doy la vuelta y bajo derecho a la raya.',
    morph: morph('monkey-puente', 'monkeys', 1 / 3, 'la ele'),
    sittingEnd: { named: 'la ele', animal: ZOO_ANIMAL_ART.mono },
  },
  {
    char: 'e',
    description: 'Subo un poquito, doy una vuelta chiquita y bajo a la raya.',
    morph: morph('monkey-puente', 'monkeys', 1 / 3, 'la e'),
    sittingEnd: { named: 'la e', animal: ZOO_ANIMAL_ART.mono },
  },
  // Part 2, tramo 1: the box Pulpito finds by the pond (`docs/30`). Their bridge is the
  // peaks the three of them start with, and the duck's sign comes after them.
  {
    char: 't',
    description: 'Subo, bajo derecho a la raya y salgo. Después, la rayita. ¡Mirá!',
    morph: morph('tip-puente', 'tip', 1 / 3, 'la te'),
    sittingEnd: { named: 'la te', animal: ZOO_ANIMAL_ART.pato },
  },
  {
    char: 'i',
    description: 'Subo a la punta, bajo y salgo. Después, el puntito. ¡Mirá!',
    morph: morph('tip-puente', 'tip', 1 / 3, 'la i'),
  },
  {
    char: 'p',
    description: 'Subo, bajo hasta el fondo, subo y doy la vuelta. ¡Mirá!',
    morph: morph('tip-puente', 'tip', 1 / 3, 'la pe'),
    sittingEnd: { named: 'la pe', animal: ZOO_ANIMAL_ART.pato },
  },
]

const STEP_HINT: Readonly<Record<Exclude<NotebookStep, 'trace' | 'word'>, string>> = {
  dotted: 'Seguí los puntitos con el dedo.',
  copy: 'Hacé una igual acá al lado, con el dedo.',
  memory: 'Ahora no hay guía: hacela con el dedo, vos sola.',
}

export function letterLevelIds(char: string): readonly string[] {
  return [`${char}-calco`, `${char}-punteado`, `${char}-copia`, `${char}-memoria`]
}

function letterLevels(row: LetterRow): LevelConfig[] {
  const { char, description } = row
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
  const highExit = exitKindFor(char) === 'top'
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
      notebook: { step: 'trace', text: char, morph: row.morph, repeat: ROW_REPEAT, slotWidth: strip.slotWidth },
    },
    {
      ...base,
      id: dotted,
      title: `La ${char} de puntitos`,
      hint: highExit ? `${STEP_HINT.dotted} Terminá arriba, en la marca naranja.` : STEP_HINT.dotted,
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
      hint: highExit ? `${STEP_HINT.copy} Terminá arriba, en la marca naranja.` : STEP_HINT.copy,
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
      hint: STEP_HINT.memory,
      rules: letterRule(FREEHAND_MIN_ACCURACY),
      view,
      guideBand: 'none',
      demoSeconds: 5,
      keepWriting: char,
      notebook: { step: 'memory', text: char, freehand: true, ...(row.sittingEnd ? { sittingEnd: row.sittingEnd } : null) },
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

/** Each built only from letters practised before it. Accents stay out: `buildWord`
 *  has no accent stroke, so `mamá` would be written wrong (`docs/25` §9). */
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
]

/** A word written on an enclosure's wooden sign (part 2). The same level as a notebook
 *  word, drawn on a board. Adding an animal's sign is one row here, one in `zoo/signs.ts`
 *  and a part 2 stop (`docs/30_SEGUNDA_PARTE_CARTELES.md`). */
interface SignRow extends WordRow {
  readonly hint: string
}

export const SIGNS: readonly SignRow[] = [
  { id: 'cartel-llama', word: 'llama', animal: ZOO_ANIMAL_ART.llama, hint: 'Escribí llama en el cartel, así todos saben quién vive acá.' },
  { id: 'cartel-mono', word: 'mono', animal: ZOO_ANIMAL_ART.mono, hint: 'Escribí mono en el cartel, así todos saben quién vive acá.' },
  { id: 'cartel-pato', word: 'pato', animal: ZOO_ANIMAL_ART.pato, hint: 'Escribí pato en el cartel, así todos saben quién vive acá.' },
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
    hint: `Ahora escribimos ${word}, todo de corrido. ¡Mirá! Ahora vos.`,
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
export const WORD_LEVELS: readonly LevelConfig[] = [...WORDS.map(wordLevel), ...SIGN_LEVELS]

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
} as const

/** Part 2's first stops, one per sign (`zoo/adventures.ts`). */
export const SIGN_LEVEL_IDS = {
  llama: ['cartel-llama'],
  mono: ['cartel-mono'],
  pato: ['cartel-pato'],
} as const

/** A second letter's dotted step is left out of the story: the child already knows the
 *  routine, and tracing then copying is what the evidence asks for (`docs/25` C8). The
 *  levels stay in the catalog, because a level id is never deleted: a child who filed
 *  one keeps it, and a dev link still opens it. */
export const RESTING_LEVEL_IDS: readonly string[] = ['n', 'a', 'e', 'i'].map((char) => `${char}-punteado`)

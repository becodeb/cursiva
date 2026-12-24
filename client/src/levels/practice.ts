// The levels of the notebook pages (`zoo/practicePath.ts`): letters joined, words and short
// phrases, each in four steps that take the help away little by little. There are more than a
// thousand, so none is built until it is played, and the id says everything needed to build it:
// `cuaderno-<step>-<text>`. Those ids are persisted like any other: add, never rename.
import { buildWord } from '../letters/combinations'
import { LETTER_REGISTRY } from '../letters/registry'
import { transformPathD } from '../letters/svgLetter'
import { baseCharOf } from '../letters/anchors'
import { GROUPS } from './curriculum'
import {
  BASE_LEVEL,
  FREEHAND_MIN_ACCURACY,
  LETTER_MIN_ACCURACY,
  MODEL_GAP,
  WORDS,
  WORD_CORRIDOR,
  bandFor,
  copyLayout,
  dictationId,
  finishingMarks,
  letterLevelIds,
  letterRules,
  rowLayout,
  slotShift,
} from './notebookLevels'
import type { LevelConfig } from './types'

/** From the most help to none: over the line, over dots, beside the model, from memory. */
export type PracticeStep = 'calco' | 'punteado' | 'copia' | 'memoria'
export const PRACTICE_STEPS: readonly PracticeStep[] = ['calco', 'punteado', 'copia', 'memoria']

const PREFIX = 'cuaderno-'
const ACCENTS: Readonly<Record<string, string>> = { á: 'A', é: 'E', í: 'I', ó: 'O', ú: 'U', ñ: 'N', ' ': '-' }
const FROM_SLUG: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(ACCENTS).map(([char, code]) => [code, char]))

/** Plain ASCII and reversible, because ids travel in links: papá is `papA`. */
const slugOf = (text: string): string => [...text].map((char) => ACCENTS[char] ?? char).join('')
const textOf = (slug: string): string => [...slug].map((code) => FROM_SLUG[code] ?? code).join('')

const GROUP_TEXTS: ReadonlySet<string> = new Set(GROUPS)
const WORD_IDS = new Map(WORDS.map((row) => [row.word, row.id]))

/** The level of the story where this word is traced, if it is one of its words. */
export const storyWordId = (text: string): string | undefined => WORD_IDS.get(text)

/** The level where `text` is written at `step`. A letter, and the dictation of a word, keep the
 *  ids they always had, so what a child already did with them counts. The traced word of the
 *  story does not lend its id: practising it here would tick it off the story before its turn. */
export function practiceLevelId(text: string, step: PracticeStep): string {
  if (text.length === 1) return letterLevelIds(text)[PRACTICE_STEPS.indexOf(step)]
  const wordId = storyWordId(text)
  if (wordId && step === 'memoria') return dictationId(wordId)
  return `${PREFIX}${step}-${slugOf(text)}`
}

/** Letters joined that are not a word yet: `ma`, `mn`. */
export function isGroup(text: string): boolean {
  return GROUP_TEXTS.has(text)
}

/** How it is said: a syllable is read, two consonants are named. */
export function spokenText(text: string): string {
  if ([...text].some((char) => 'aeiou'.includes(baseCharOf(char)))) return text
  const names: Readonly<Record<string, string>> = { m: 'eme', n: 'ene' }
  return [...text].map((char) => names[char] ?? char).join(' y ')
}

/** Paper between two words of a phrase. */
const SPACE = 85

function strokesOfText(text: string): string[] {
  let shift = 0
  return text.split(' ').flatMap((word) => {
    const { d, segments } = buildWord([...word]).pathDefinition
    const strokes = segments ?? [d]
    const xs = strokes.flatMap((s) => [...s.matchAll(/(-?[\d.]+)[ ,]-?[\d.]+/g)].map((m) => Number(m[1])))
    const left = Math.min(...xs)
    const moved = strokes.map((s) => transformPathD(s, 1, 1, shift - left, 0))
    shift += Math.max(...xs) - left + SPACE
    return moved
  })
}

/** Under this width the model fits beside the writing; a longer word has it on the line above. */
const BESIDE_MAX = 380
/** One notebook line up. */
const LINE_UP = 330
/** Paper under the lower of two lines, where Pulpito stands. */
const ROOM_BELOW = 130
/** Paper on both sides of a word, in total. */
const PAGE_MARGIN = 260

/** Two slots on the line: two letters joined are as wide as a word. */
const GROUP_REPEAT = 2

function hintFor(text: string, step: PracticeStep, group: boolean, above: boolean): string {
  const said = spokenText(text)
  const marks = finishingMarks(text)
  if (step === 'calco') {
    if (group) return `Las letras se dan la mano: ${said}. ${marks ? `Al final, ${marks}.` : 'Todo de corrido.'} Ahora vos.`
    if (text.includes(' ')) return `Escribimos ${said}. Entre palabra y palabra dejamos un lugarcito.`
    return marks ? `Escribimos ${said} de corrido. Al final, ${marks}. Ahora vos.` : `Ahora escribimos ${said}, todo de corrido. ¡Mirá! Ahora vos.`
  }
  if (step === 'punteado') return `Seguí los puntitos: ${said}.`
  if (step === 'copia') return `Mirá: ${said}. Hacé una igual ${above ? 'acá abajo' : 'acá al lado'}.`
  return `Decí despacito: ${said}. Ahora sin mirar.`
}

function buildPracticeLevel(id: string, text: string, step: PracticeStep): LevelConfig {
  const paths = strokesOfText(text)
  const { y, height, width } = bandFor(paths)
  const group = isGroup(text)
  const written = step === 'copia' || step === 'memoria'
  const above = step === 'copia' && width > BESIDE_MAX
  const base: LevelConfig = {
    ...BASE_LEVEL,
    id,
    title: `Cuaderno: ${text}`,
    hint: hintFor(text, step, group, above),
    paths,
    corridorWidth: WORD_CORRIDOR,
    rules: letterRules(written ? FREEHAND_MIN_ACCURACY : LETTER_MIN_ACCURACY, paths.length),
    letters: [...text].filter((char) => char !== ' '),
    // The arm shows the way the first time; from the dots on the child already knows it.
    demo: step === 'calco',
    demoSeconds: Math.min(9, 4 + text.length * 0.7),
    // Clear of the rings on the left and of the page's edge on the right.
    view: { width: Math.max(640, width + PAGE_MARGIN), y, height },
    guideBand: step === 'calco' ? 'full' : step === 'punteado' ? 'dotted' : step === 'copia' ? 'minimal' : 'none',
  }
  if (step === 'memoria') return { ...base, notebook: { step: 'memory', text, freehand: true, practice: true } }
  if (step === 'copia') {
    if (above) {
      return { ...base, view: { width: width + PAGE_MARGIN, y: y - LINE_UP, height: height + LINE_UP + ROOM_BELOW }, notebook: { step: 'copy', text, freehand: true, modelDy: LINE_UP, practice: true } }
    }
    const layout = copyLayout(width)
    return { ...base, view: { width: layout.width, y, height, shiftX: layout.shiftX }, notebook: { step: 'copy', text, freehand: true, modelDx: Math.max(layout.modelDx, width + MODEL_GAP), practice: true } }
  }
  const notebookStep = step === 'calco' ? 'trace' : 'dotted'
  if (!group) return { ...base, notebook: { step: step === 'calco' ? 'word' : 'dotted', text, practice: true } }
  const strip = rowLayout(width, GROUP_REPEAT)
  return {
    ...base,
    view: { width: strip.width, y, height, shiftX: slotShift(0, strip.slotWidth, GROUP_REPEAT) },
    notebook: { step: notebookStep, text, repeat: GROUP_REPEAT, slotWidth: strip.slotWidth, practice: true },
  }
}

const built = new Map<string, LevelConfig>()

/** The practice level with this id, built the first time it is asked for; `null` when the id is
 *  not one. */
export function practiceLevel(id: string): LevelConfig | null {
  const known = built.get(id)
  if (known) return known
  const match = /^cuaderno-(calco|punteado|copia|memoria)-([a-zA-Z-]+)$/.exec(id)
  if (!match) return null
  const text = textOf(match[2])
  if (text.length < 2 || text.trim() !== text || text.includes('  ') || [...text].some((char) => char !== ' ' && !LETTER_REGISTRY[char])) return null
  const level = buildPracticeLevel(id, text, match[1] as PracticeStep)
  built.set(id, level)
  return level
}

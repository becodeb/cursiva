// The notebook: the slow road between one new letter and the next (`docs/32`). The story shows
// a letter; the pages make it the child's own, first over a guide, then joined to another,
// then inside a word, and only at the end from memory.
//
// No clock and no calendar anywhere: a child who plays one hour a week and one who plays every
// day walk the same road, each at their pace. What moves it is one number, the pages finished.
//
// Three decisions, all pure:
//   gates     how many pages come before each new letter of the story.
//   schedule  WHAT a page practises. The same for everybody, and it never ends: everything
//             comes back after 1, 2, 4, 8... pages, so nothing is learned once and dropped.
//   stage     HOW it is practised, from this child's own records: each text gives up its guide
//             only after going well with it, and gets it back when memory failed.
import {
  GROUPS,
  PHRASES,
  TEACHING_ORDER,
  THEME_NAMES,
  THEME_WORDS,
  lettersNeeded,
  type Theme,
} from '../levels/curriculum'
import { letterLevelIds } from '../levels/notebookLevels'
import { PRACTICE_STEPS, practiceLevelId, storyWordId, type PracticeStep } from '../levels/practice'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { ADVENTURES, adventureFor } from './adventures'
import { JOURNEY } from './journey'
import { isFiled, type Records } from './sectors'

/** The child's place in the notebook, kept as one more record so it is saved, merged and synced
 *  like the rest: `approvals` = pages finished, `attempts` = lines finished ever,
 *  `streakPass` = lines finished of the page now open. */
export const NOTEBOOK_RECORD_ID = 'cuaderno'

/** Every level of the story, in the order the child walks it. */
export const STORY: readonly string[] = JOURNEY.flatMap((entry) => adventureFor(entry)?.levelIds ?? [entry])

/** Pages after meeting each letter. The first letters have little to join yet; later ones have
 *  whole words. It comes to about one new letter an hour, which is plenty at this age. */
const FIRST_PAGES = [2, 3, 4, 5, 6, 7]
const PAGES_PER_LETTER = 8
/** Pages after a run of the story's own words. */
const PAGES_AFTER_WORDS = 2

interface Gate {
  readonly levelId: string
  /** Pages that must be finished before this level opens. */
  readonly pages: number
}

/** For every level of the story, the pages that come before it (they only add up). */
const PAGES_BEFORE: ReadonlyMap<string, number> = (() => {
  const out = new Map<string, number>()
  const lastSteps = new Map(TEACHING_ORDER.map((char, i) => [letterLevelIds(char)[2], i]))
  let pages = 0
  for (const [i, id] of STORY.entries()) {
    out.set(id, pages)
    const letter = lastSteps.get(id)
    if (letter !== undefined) pages += FIRST_PAGES[letter] ?? PAGES_PER_LETTER
    else if (id.startsWith('palabra-') && !STORY[i + 1]?.startsWith('palabra-')) pages += PAGES_AFTER_WORDS
  }
  return out
})()

/** Pages that come before a level of the story. */
export const pagesBefore = (levelId: string): number => PAGES_BEFORE.get(levelId) ?? 0

/** Pages finished by the time the story ends. From here on the notebook goes on by itself. */
export const STORY_PAGES: number = Math.max(...PAGES_BEFORE.values())

/** The levels that wait behind some pages, for tests and docs. */
export const GATES: readonly Gate[] = STORY.flatMap((levelId, i) => {
  const pages = PAGES_BEFORE.get(levelId)!
  return pages > (PAGES_BEFORE.get(STORY[i - 1]) ?? 0) ? [{ levelId, pages }] : []
})

/**
 * Pages this child has behind them. A child who was already further on in the story when the
 * notebook grew does not go back to fill pages in: whatever they reached counts as reached.
 */
export function pagesDone(records: Records): number {
  let reached = 0
  for (const [id, pages] of PAGES_BEFORE) if (pages > reached && isFiled(records, id)) reached = pages
  return Math.max(reached, records[NOTEBOOK_RECORD_ID]?.approvals ?? 0)
}

/** Is the notebook what comes next, before `levelId`? */
export function pagesDueBefore(levelId: string, records: Records): boolean {
  return pagesDone(records) < (PAGES_BEFORE.get(levelId) ?? 0)
}

/** The first level of the story not done yet, or `null` when it is finished. */
function nextStoryLevel(records: Records): string | null {
  return STORY.find((id) => !isFiled(records, id)) ?? null
}

type Kind = 'letter' | 'group' | 'word' | 'phrase'

interface Item {
  readonly text: string
  readonly kind: Kind
  readonly theme?: Theme
  /** First page that may bring it: its letters were met before that page. */
  readonly from: number
  seen: number
  due: number
}

/** Pages until something comes back, by how many times it came. */
const RETURNS_AFTER = [1, 2, 4, 7, 12, 20, 32, 50]
const returnsAfter = (seen: number): number => RETURNS_AFTER[Math.min(seen, RETURNS_AFTER.length) - 1]

/** Consecutive pages of the last part that share a theme. */
export const THEME_PAGES = 8
const THEME_ORDER: readonly Theme[] = ['animales', 'familia', 'comida', 'naturaleza', 'casa', 'juegos', 'cuerpo']

/** The page each letter is met before: the pages its own story level waits for. */
const letterPage = (index: number): number => PAGES_BEFORE.get(letterLevelIds(TEACHING_ORDER[index])[0]) ?? 0

function allItems(): Item[] {
  const make = (kind: Kind, texts: readonly string[], theme?: Theme): Item[] =>
    texts.map((text) => ({ text, kind, theme, from: letterPage(lettersNeeded(text) - 1), seen: 0, due: 0 }))
  return [
    ...make('letter', TEACHING_ORDER),
    ...make('group', GROUPS),
    ...(Object.keys(THEME_WORDS) as Theme[]).flatMap((theme) => make('word', THEME_WORDS[theme], theme)),
    ...make('phrase', PHRASES),
  ]
}

interface ScheduledPage {
  readonly theme: Theme | null
  /** In order. `null` is the rest in the middle: a game the child already knows. */
  readonly lines: readonly (string | null)[]
}

const items = allItems()
const scheduled: ScheduledPage[] = []

/** What page `index` (from 0) practises. Built in order and kept: page 300 depends on what the
 *  299 before it brought. */
export function schedulePage(index: number): ScheduledPage {
  while (scheduled.length <= index) scheduled.push(buildPage(scheduled.length))
  return scheduled[index]
}

function buildPage(page: number): ScheduledPage {
  const taken = new Set<Item>()
  const theme = page >= STORY_PAGES ? THEME_ORDER[Math.floor((page - STORY_PAGES) / THEME_PAGES) % THEME_ORDER.length] : null
  /** What is due the longest; or something new; or whatever comes back soonest. */
  const pick = (kinds: readonly Kind[], wantNew: boolean): string | null => {
    const pool = items.filter((i) => kinds.includes(i.kind) && i.from <= page && !taken.has(i))
    const due = pool.filter((i) => i.seen > 0 && i.due <= page).sort((a, b) => a.due - b.due)[0]
    // New ones follow the letters just met, or the theme of the page.
    const fresh = pool
      .filter((i) => i.seen === 0)
      .sort((a, b) => Number(b.theme === theme) - Number(a.theme === theme) || (theme ? a.from - b.from : b.from - a.from))[0]
    const soonest = pool.filter((i) => i.seen > 0).sort((a, b) => a.due - b.due)[0]
    const chosen = (wantNew ? (fresh ?? due) : (due ?? fresh)) ?? soonest
    if (!chosen) return null
    taken.add(chosen)
    chosen.seen += 1
    chosen.due = page + returnsAfter(chosen.seen)
    return chosen.text
  }
  const before = [pick([theme && page % 2 === 1 ? 'group' : 'letter'], false), theme ? pick(['word'], false) : pick(['letter'], false), theme ? pick(['word'], true) : pick(['group'], true)]
  const after = theme
    ? [pick(['word'], false), pick(['phrase'], page % 2 === 0)]
    : [pick(['group'], false), page % 4 === 3 ? (pick(['phrase'], false) ?? pick(['word'], false)) : pick(['word'], page % 2 === 0)]
  const some = (lines: readonly (string | null)[]): string[] => lines.filter((line): line is string => line !== null)
  return { theme, lines: [...some(before), null, ...some(after)] }
}

/** Times a step has to go well before its help is taken away. Letters ask for more: everything
 *  else is made of them. */
const TIMES: Readonly<Record<PracticeStep, readonly [letter: number, joined: number]>> = {
  calco: [3, 2],
  punteado: [3, 2],
  copia: [4, 3],
  memoria: [Infinity, Infinity],
}
/** So clean that once less is enough: a child who already can is not held back. */
const VERY_GOOD = 92
/** Under this, a step has not gone well yet, however many times it was let through. */
const GOOD = 70
/** And after this many times it moves on anyway: the app never blocks (`docs/01` §5). */
const ENOUGH = 5

/** How much help `text` brings today. */
export function stepFor(text: string, records: Records): PracticeStep {
  const recordOf = (step: PracticeStep): LevelRecord => {
    const own = records[practiceLevelId(text, step)] ?? EMPTY_RECORD
    // Traced in the story is traced.
    const story = step === 'calco' ? records[storyWordId(text) ?? ''] : undefined
    return story && story.approvals > own.approvals ? story : own
  }
  // Already written well without looking, here or before the notebook had pages: no going back.
  if (recordOf('memoria').bestAccuracy >= GOOD) return 'memoria'
  for (const step of PRACTICE_STEPS) {
    if (step === 'memoria') break
    const { approvals, bestAccuracy } = recordOf(step)
    const times = Math.max(1, TIMES[step][text.length === 1 ? 0 : 1] - (bestAccuracy >= VERY_GOOD ? 1 : 0))
    if (approvals >= ENOUGH || (approvals >= times && bestAccuracy >= GOOD)) continue
    return step
  }
  // Memory did not go well: the model comes back once for each time, then memory again.
  const memory = recordOf('memoria')
  const helped = recordOf('copia').approvals - TIMES.copia[text.length === 1 ? 0 : 1]
  if (memory.approvals > 0 && helped < memory.approvals) return 'copia'
  return 'memoria'
}

/** The games that can be the rest in the middle of a page: the ones of the rescues. */
const REST_GAMES: readonly string[] = ADVENTURES.filter((a) => !a.chapter).flatMap((a) => a.levelIds)

/** A game this child already finished, a different one each page. */
function restGame(page: number, records: Records): string | null {
  const known = REST_GAMES.filter((id) => isFiled(records, id))
  // A step coprime with any list length near this one, so neighbours are not neighbours again.
  return known.length > 0 ? known[(page * 17) % known.length] : null
}

/** What Pulpito says when the notebook is next, a different one each page: it is heard often. */
const PAGE_LINES = [
  '¡Ahora, al cuaderno!',
  '¿Escribimos otra página?',
  '¡Vamos por otra figurita!',
  '¡Otra página, sin apuro!',
]
export const pageLine = (number: number): string => PAGE_LINES[(number - 1) % PAGE_LINES.length]

/** The closing line of a page, and what is said over it. */
export const PAGE_DONE_LINE = '¡Página lista!'
export const PAGE_DONE_NARRATION = `${PAGE_DONE_LINE} ¡Te ganaste una figurita!`

/** The paper header over each line of a page. */
export const pageTitle = (number: number): string => `Página ${number}`

export interface NotebookPage {
  /** Counted from 1, as it is shown. */
  readonly number: number
  readonly theme: string | null
  readonly levelIds: readonly string[]
  /** Lines already finished: a page left halfway goes on where it was. */
  readonly start: number
}

/** The page this child is on, whatever the story says. */
export function currentPage(records: Records): NotebookPage {
  const index = pagesDone(records)
  const { lines, theme } = schedulePage(index)
  const levelIds = lines.flatMap((text) => {
    const id = text === null ? restGame(index, records) : practiceLevelId(text, stepFor(text, records))
    return id ? [id] : []
  })
  const own = records[NOTEBOOK_RECORD_ID]
  // Lines counted on an earlier page (another device was further on) are not this page's.
  const start = own && own.approvals === index ? own.streakPass : 0
  return { number: index + 1, theme: theme && THEME_NAMES[theme], levelIds, start: Math.min(start, levelIds.length - 1) }
}

/** The page to offer on the map now, or `null` while the story goes first. After the story
 *  there is always one. */
export function pageDue(records: Records): NotebookPage | null {
  const next = nextStoryLevel(records)
  if (next !== null && !pagesDueBefore(next, records)) return null
  return currentPage(records)
}

/** The record after one more line of `page` is done. */
export function lineDone(records: Records, page: NotebookPage, index: number): LevelRecord {
  const own = records[NOTEBOOK_RECORD_ID] ?? EMPTY_RECORD
  const last = index >= page.levelIds.length - 1
  return {
    ...own,
    attempts: own.attempts + 1,
    approvals: last ? page.number : Math.max(own.approvals, page.number - 1),
    streakPass: last ? 0 : index + 1,
  }
}

/** The story just ended and its last pages are done: time for the party, once. */
export function storyJustFinished(records: Records): boolean {
  const own = records[NOTEBOOK_RECORD_ID]
  return nextStoryLevel(records) === null && pagesDone(records) === STORY_PAGES && (own?.streakPass ?? 0) === 0
}

/** Everything a page can write, for tests. */
export const PRACTICE_TEXTS: readonly string[] = [...new Set(items.map((i) => i.text))]

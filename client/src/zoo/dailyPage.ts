// The notebook page of the day: a short warm-up of what the child already learned, offered
// the first time they open the map on a new calendar day (`docs/31_PAGINA_DEL_CUADERNO.md`).
// Spaced retrieval of letters is what the research asks for (`docs/25`), and a page of three
// levels they have already filed costs little and keeps the hand loose.
//
// Pure over the records, the date and the last stamped day. The one piece of memory, the
// day stamp, lives in the child's own storage under `PER_CHILD_KEYS.lastDay`; reading and
// writing it never throws, like every other per-child key.
import { LETTER_LEVELS, WORDS, dictationId, letterLevelIds } from '../levels/notebookLevels'
import { baseCharOf } from '../letters/anchors'
import type { LevelRecord } from '../game/types'
import { isFiled, type Records } from './sectors'
import { PER_CHILD_KEYS, type StorageLike } from '../profiles/storage'

/** What Pulpito says when the map offers the page. */
export const PAGE_LINE = '¡Primero, una página del cuaderno para calentar la mano!'

/** The closing line of the page. */
export const PAGE_DONE_LINE = '¡Página lista!'

/** The paper header over each level of the page. */
export const PAGE_TITLE = 'Página del cuaderno'

/** Local calendar day, `YYYY-MM-DD`: a child's day is the one on the tablet's clock. */
export function localDay(date: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** The learned letters in teaching order: those whose memory step is filed. */
export function learnedLetterChars(records: Records): readonly string[] {
  const chars: string[] = []
  for (const level of LETTER_LEVELS) {
    if (!level.id.endsWith('-memoria')) continue
    const char = level.letters?.[0]
    if (char && isFiled(records, level.id)) chars.push(char)
  }
  return chars
}

/** How much one more time done well counts against a level, in points of accuracy. Without it
 *  the page would bring back the same letter every day, because `bestAccuracy` never drops:
 *  a hard letter returns for a few days and then gives its place to the next one, and one
 *  just learned comes before one written many times. */
const PRACTISED = 8

/** Lower asks for practice sooner. `records` are every level where the same thing was written. */
function ease(records: ReadonlyArray<LevelRecord | undefined>): number {
  const accuracy = records[0]?.bestAccuracy ?? 0
  const times = records.reduce((sum, r) => sum + (r?.approvals ?? 0), 0)
  return accuracy + PRACTISED * times
}

/** From here a word or a letter is known well enough to be written with no model. */
export const READY_FOR_MEMORY = 75

/** The learned word to practise among `candidates`: the one that asks for it most, then the
 *  earlier one. Traced while it is still shaky, and from memory (its dictation) after that. */
function weakestWord(records: Records, learned: ReadonlySet<string>, wanted: (word: string) => boolean): string | null {
  let best: { id: string; ease: number } | null = null
  for (const row of WORDS) {
    if (!wanted(row.word) || !isFiled(records, row.id)) continue
    if (![...row.word].every((char) => learned.has(baseCharOf(char)) || learned.has(char))) continue
    const traced = records[row.id]
    const dictated = records[dictationId(row.id)]
    const need = ease([traced, dictated])
    const id = (traced?.bestAccuracy ?? 0) >= READY_FOR_MEMORY ? dictationId(row.id) : row.id
    if (best === null || need < best.ease) best = { id, ease: need }
  }
  return best?.id ?? null
}

/** The learned letter that asks for practice most, or `null`: copied beside its model while its
 *  memory step went poorly, and from memory once it went well. */
function weakestLetter(records: Records, learned: readonly string[]): string | null {
  const known = new Set(LETTER_LEVELS.map((level) => level.id))
  let best: { id: string; ease: number; fails: number; attempts: number } | null = null
  for (const char of learned) {
    const [, , copy, memory] = letterLevelIds(char)
    if (!known.has(copy)) continue
    const record = records[memory]
    const ready = (record?.bestAccuracy ?? 0) >= READY_FOR_MEMORY
    const entry = {
      id: ready ? memory : copy,
      ease: ease([record, records[copy]]),
      fails: record?.streakFail ?? 0,
      attempts: record?.attempts ?? 0,
    }
    // Teaching order breaks the last tie: the first one seen stays.
    if (
      best === null ||
      entry.ease < best.ease ||
      (entry.ease === best.ease && (entry.fails > best.fails || (entry.fails === best.fails && entry.attempts > best.attempts)))
    ) {
      best = entry
    }
  }
  return best?.id ?? null
}

export interface DailyPageOptions {
  /** Teacher/dev flag: offer the page even on a day that already had one. */
  force?: boolean
}

/**
 * Up to three EXISTING level ids, in play order, or `null` when no page applies: the learned
 * letter, two-letter word and longer word that ask for practice most, each with a model
 * while it is shaky and from memory once it is not.
 * A part that has nothing to offer is skipped. `null` too when fewer than two letters are
 * learned, when today already had its page, and on a child's very first day (`lastDay`
 * empty): nothing was learned yesterday to warm up.
 */
export function dailyPage(
  records: Records,
  today: string,
  lastDay: string | null | undefined,
  options: DailyPageOptions = {},
): readonly string[] | null {
  if (!options.force) {
    if (!lastDay || lastDay === today) return null
  }
  const learned = learnedLetterChars(records)
  if (learned.length < 2) return null
  const known = new Set(learned)
  const ids = [
    weakestLetter(records, learned),
    weakestWord(records, known, (word) => word.length === 2),
    weakestWord(records, known, (word) => word.length > 2),
  ].filter((id): id is string => id !== null)
  return ids.length > 0 ? ids : null
}

/** The day last stamped for this child, or `''` (never stamped, or storage unavailable). */
export function loadLastDay(storage: StorageLike | null): string {
  try {
    const text = storage?.getItem(PER_CHILD_KEYS.lastDay) ?? ''
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ''
  } catch {
    return ''
  }
}

/** Stamps `day`. Never moves the stamp back, so an old device cannot reopen a finished day. */
export function saveLastDay(storage: StorageLike | null, day: string): void {
  try {
    if (!storage || loadLastDay(storage) >= day) return
    storage.setItem(PER_CHILD_KEYS.lastDay, day)
  } catch {
    // unavailable: the page may be offered once more, never a broken map
  }
}

/**
 * The page the map should offer right now, or `null`. Reads the stamp BEFORE anything
 * stamps it: the caller stamps the day only when this is `null`, or once the page is done.
 */
export function pageForToday(records: Records, storage: StorageLike | null, now: Date, options: DailyPageOptions = {}): readonly string[] | null {
  return dailyPage(records, localDay(now), loadLastDay(storage), options)
}

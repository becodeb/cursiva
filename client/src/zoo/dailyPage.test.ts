// The notebook page of the day (`zoo/dailyPage.ts`). Node environment, no DOM.
import { describe, expect, it } from 'vitest'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { DICTATION_LEVELS, LETTER_LEVELS, WORDS, letterLevelIds } from '../levels/notebookLevels'
import { getLevel } from '../levels/catalog'
import { PER_CHILD_KEYS, type StorageLike } from '../profiles/storage'
import { type Records } from './sectors'
import { dailyPage, learnedLetterChars, loadLastDay, localDay, pageForToday, READY_FOR_MEMORY, saveLastDay } from './dailyPage'

const TODAY = '2026-12-17'
const YESTERDAY = '2026-12-16'

function rec(accuracy = 80, extra: Partial<LevelRecord> = {}): LevelRecord {
  return { ...EMPTY_RECORD, approvals: 1, attempts: 1, bestAccuracy: accuracy, ...extra }
}

/** The memory step of each letter filed, with its own accuracy. */
function learned(accuracies: Readonly<Record<string, number | Partial<LevelRecord>>>, more: Records = {}): Records {
  const out: Record<string, LevelRecord> = { ...more }
  for (const [char, value] of Object.entries(accuracies)) {
    out[`${char}-memoria`] = typeof value === 'number' ? rec(value) : rec(80, value)
  }
  return out
}

function memoryStorage(initial?: string): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>(initial ? [[PER_CHILD_KEYS.lastDay, initial]] : [])
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

describe('dailyPage', () => {
  it('learned = the letter\'s memory step is filed, in teaching order', () => {
    expect(learnedLetterChars({})).toEqual([])
    expect(learnedLetterChars({ 'n-memoria': rec(), 'm-memoria': rec(), 'u-calco': rec() })).toEqual(['m', 'n'])
    expect(learnedLetterChars({ 'm-memoria': { ...EMPTY_RECORD, attempts: 3 } })).toEqual([])
  })

  it('offers nothing with fewer than two letters learned', () => {
    expect(dailyPage({}, TODAY, YESTERDAY)).toBeNull()
    expect(dailyPage(learned({ m: 90 }), TODAY, YESTERDAY)).toBeNull()
  })

  it('offers nothing today if today already had its page, or on the very first day', () => {
    const records = learned({ m: 60, n: 90 })
    expect(dailyPage(records, TODAY, TODAY)).toBeNull()
    expect(dailyPage(records, TODAY, '')).toBeNull()
    expect(dailyPage(records, TODAY, null)).toBeNull()
    expect(dailyPage(records, TODAY, undefined)).toBeNull()
    expect(dailyPage(records, TODAY, YESTERDAY)).not.toBeNull()
  })

  it('part a: the copy step of the letter whose memory step went worst', () => {
    expect(dailyPage(learned({ m: 90, n: 55, u: 80 }), TODAY, YESTERDAY)).toEqual(['n-copia'])
  })

  it('part a ties: most failures in a row, then most attempts, then the older letter', () => {
    const base = { bestAccuracy: 70 }
    expect(dailyPage(learned({ m: { ...base, streakFail: 1 }, n: { ...base, streakFail: 3 } }), TODAY, YESTERDAY)).toEqual(['n-copia'])
    expect(dailyPage(learned({ m: { ...base, attempts: 2 }, n: { ...base, attempts: 5 } }), TODAY, YESTERDAY)).toEqual(['n-copia'])
    expect(dailyPage(learned({ m: base, n: base }), TODAY, YESTERDAY)).toEqual(['m-copia'])
  })

  it('part b: a learned two-letter word whose letters are all learned, the weaker one first', () => {
    const letters = learned({ m: 90, n: 90, u: 90, o: 90 })
    const records: Records = { ...letters, 'palabra-un': rec(95), 'palabra-no': rec(60) }
    expect(dailyPage(records, TODAY, YESTERDAY)).toEqual(['m-memoria', 'palabra-no'])
    const only = dailyPage({ ...letters, 'palabra-un': rec(70) }, TODAY, YESTERDAY)
    expect(only).toEqual(['m-memoria', 'palabra-un'])
  })

  it('part b skips a word with a letter not learned yet, and a word not filed', () => {
    // `la` needs l and a: the child has m, n, u only.
    const letters = learned({ m: 90, n: 90, u: 90 })
    expect(dailyPage({ ...letters, 'palabra-la': rec(40) }, TODAY, YESTERDAY)).toEqual(['m-memoria'])
    expect(dailyPage({ ...letters, 'palabra-un': { ...EMPTY_RECORD, attempts: 4 } }, TODAY, YESTERDAY)).toEqual(['m-memoria'])
  })

  it('part c: a learned longer word, three levels in the full page', () => {
    const letters = learned({ m: 90, n: 90, u: 90, o: 90, a: 90, l: 90, e: 90 })
    const records: Records = {
      ...letters,
      'palabra-un': rec(90),
      'palabra-mano': rec(85),
      'palabra-ola': rec(60),
      'palabra-luna': rec(75),
    }
    expect(dailyPage(records, TODAY, YESTERDAY)).toEqual(['m-memoria', 'dictado-un', 'palabra-ola'])
  })

  it('every id it can return is an existing level, for every combination of what is learned', () => {
    const known = new Set([...LETTER_LEVELS.map((l) => l.id), ...WORDS.map((w) => w.id), ...DICTATION_LEVELS.map((l) => l.id)])
    const chars = LETTER_LEVELS.filter((l) => l.id.endsWith('-memoria')).map((l) => l.letters![0])
    const records: Record<string, LevelRecord> = {}
    for (const char of chars) records[letterLevelIds(char)[3]] = rec(70)
    for (const row of WORDS) records[row.id] = rec(70)
    const page = dailyPage(records, TODAY, YESTERDAY)
    expect(page).not.toBeNull()
    for (const id of page!) {
      expect(known.has(id)).toBe(true)
      expect(() => getLevel(id)).not.toThrow()
      expect(getLevel(id).id).toBe(id)
    }
    expect(page!.length).toBeLessThanOrEqual(3)
  })

  it('force offers the page on a day that already had one and on the first day', () => {
    const records = learned({ m: 60, n: 90 })
    expect(dailyPage(records, TODAY, TODAY, { force: true })).toEqual(['m-copia'])
    expect(dailyPage(records, TODAY, '', { force: true })).toEqual(['m-copia'])
    expect(dailyPage(learned({ m: 60 }), TODAY, TODAY, { force: true })).toBeNull()
  })
})

describe('the page over many days', () => {
  it('does not bring back the same letter every day: each one done gives its place to the next', () => {
    // `bestAccuracy` never drops, so without counting the practice `n` would come back forever.
    let records = learned({ m: 80, n: 78, u: 82, o: 79 })
    const seen: string[] = []
    for (let day = 0; day < 8; day++) {
      const [id] = dailyPage(records, TODAY, YESTERDAY)!
      seen.push(id)
      records = { ...records, [id]: { ...records[id]!, approvals: records[id]!.approvals + 1 } }
    }
    expect(seen[0]).toBe('n-memoria')
    expect(new Set(seen).size).toBe(4)
  })

  it('still insists on a letter that went much worse than the others', () => {
    let records = learned({ m: 95, n: 58 })
    for (let day = 0; day < 3; day++) {
      const [id] = dailyPage(records, TODAY, YESTERDAY)!
      expect(id).toBe('n-copia')
      records = { ...records, 'n-copia': rec(80, { approvals: day + 1 }) }
    }
  })

  it('asks for a known word from memory, and shows the model again while it is shaky', () => {
    const letters = learned({ m: 95, a: 95, n: 95, o: 95 })
    expect(dailyPage({ ...letters, 'palabra-mano': rec(READY_FOR_MEMORY) }, TODAY, YESTERDAY)).toContain('dictado-mano')
    expect(dailyPage({ ...letters, 'palabra-mano': rec(READY_FOR_MEMORY - 1) }, TODAY, YESTERDAY)).toContain('palabra-mano')
  })

  it('offers a word with an accent once its plain letters are learned', () => {
    expect(dailyPage(learned({ p: 95, a: 95 }, { 'palabra-papa': rec(60) }), TODAY, YESTERDAY)).toContain('palabra-papa')
  })
})

describe('the day stamp', () => {
  it('writes the local calendar day', () => {
    expect(localDay(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07')
    expect(localDay(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
  })

  it('reads nothing from a missing, corrupt or throwing storage', () => {
    expect(loadLastDay(null)).toBe('')
    expect(loadLastDay(memoryStorage('garbage'))).toBe('')
    expect(loadLastDay({ getItem: () => { throw new Error('no') }, setItem: () => undefined })).toBe('')
  })

  it('stamps, and never moves the stamp back', () => {
    const storage = memoryStorage()
    saveLastDay(storage, TODAY)
    expect(loadLastDay(storage)).toBe(TODAY)
    saveLastDay(storage, YESTERDAY)
    expect(loadLastDay(storage)).toBe(TODAY)
    expect(() => saveLastDay({ getItem: () => null, setItem: () => { throw new Error('full') } }, TODAY)).not.toThrow()
  })

  it('the page is computed before the stamp: a new day offers it, stamping afterwards ends it', () => {
    const storage = memoryStorage(YESTERDAY)
    const records = learned({ m: 60, n: 90 })
    const now = new Date(2026, 11, 17, 9, 0)
    expect(pageForToday(records, storage, now)).toEqual(['m-copia'])
    // Leaving halfway does not stamp: the next visit that day offers it again.
    expect(pageForToday(records, storage, now)).toEqual(['m-copia'])
    saveLastDay(storage, localDay(now))
    expect(pageForToday(records, storage, now)).toBeNull()
  })

  it('a child with no page today is stamped so tomorrow can have one', () => {
    const storage = memoryStorage()
    const records = learned({ m: 60 })
    const now = new Date(2026, 11, 17, 9, 0)
    expect(pageForToday(records, storage, now)).toBeNull()
    saveLastDay(storage, localDay(now))
    const tomorrow = new Date(2026, 11, 18, 9, 0)
    expect(pageForToday({ ...records, 'n-memoria': rec(90) }, storage, tomorrow)).toEqual(['m-copia'])
  })
})

describe('dailyPage with the letters of the box by the pond (tramo 1)', () => {
  it('counts t, i and p as learned once their memory step is filed, after the older letters', () => {
    const records = learned({ p: 80, t: 80, m: 80, i: 80 })
    expect(learnedLetterChars(records)).toEqual(['m', 't', 'i', 'p'])
  })

  it('offers the copy step of a new letter when it went worst, and its multi-stroke levels exist', () => {
    const page = dailyPage(learned({ m: 90, n: 90, t: 40, i: 85 }), TODAY, YESTERDAY)
    expect(page).toEqual(['t-copia'])
    expect(getLevel('t-copia').paths).toHaveLength(2)
    expect(dailyPage(learned({ m: 90, i: 30, p: 80 }), TODAY, YESTERDAY)).toEqual(['i-copia'])
  })

  it('offers the new words once they are filed and every letter in them is learned', () => {
    const letters = learned({ m: 90, n: 90, u: 90, o: 90, a: 90, t: 90, i: 90, p: 90 })
    const filedWords = { ...letters, 'palabra-tu': rec(70), 'palabra-ti': rec(95), 'palabra-tapa': rec(60), 'palabra-pino': rec(90) }
    const page = dailyPage(filedWords, TODAY, YESTERDAY)!
    // The weakest two-letter word and the weakest longer one, new words among them.
    expect(page).toContain('palabra-tu')
    expect(page).toContain('palabra-tapa')
    // A word with a letter not learned yet is never offered, even if filed.
    const missingP = { ...learned({ m: 90, n: 90, t: 90, a: 90, i: 90 }), 'palabra-tapa': rec(10), 'palabra-tu': rec(80) }
    expect(dailyPage(missingP, TODAY, YESTERDAY)).not.toContain('palabra-tapa')
    for (const id of page) expect(getLevel(id).id).toBe(id)
    expect(WORDS.map((w) => w.id)).toEqual(expect.arrayContaining(['palabra-tu', 'palabra-ti', 'palabra-pan', 'palabra-tapa', 'palabra-pino']))
  })
})

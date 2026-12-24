// The notebook pages between one letter and the next (`docs/32`). Node environment, no DOM.
import { describe, expect, it } from 'vitest'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { applyAttempt } from '../game/adaptiveTolerance'
import { TEACHING_ORDER, lettersNeeded } from '../levels/curriculum'
import { getLevel } from '../levels/catalog'
import { letterLevelIds } from '../levels/notebookLevels'
import { practiceLevelId } from '../levels/practice'
import type { LevelAttempt } from '../game/types'
import { adventureFor } from './adventures'
import { JOURNEY } from './journey'
import { isFiled } from './sectors'
import {
  GATES,
  NOTEBOOK_RECORD_ID,
  PRACTICE_TEXTS,
  STORY_PAGES,
  currentPage,
  lineDone,
  pageDue,
  pagesDone,
  pagesDueBefore,
  schedulePage,
  stepFor,
  storyJustFinished,
} from './practicePath'

const STORY = JOURNEY.flatMap((entry) => adventureFor(entry)?.levelIds ?? [entry])
const rec = (over: Partial<LevelRecord>): LevelRecord => ({ ...EMPTY_RECORD, attempts: 1, approvals: 1, bestAccuracy: 80, ...over })
const filed = (ids: readonly string[], accuracy = 80): Record<string, LevelRecord> =>
  Object.fromEntries(ids.map((id) => [id, rec({ bestAccuracy: accuracy })]))
const attempt = (accuracy: number): LevelAttempt => ({ approved: true, accuracy, fluency: 80, failedPillar: null }) as unknown as LevelAttempt

/** Plays whatever comes next, `turns` times, always approved at `accuracy`. */
function play(turns: number, accuracy: number, records: Record<string, LevelRecord> = {}) {
  const log: string[] = []
  for (let i = 0; i < turns; i++) {
    const page = pageDue(records)
    if (!page) {
      const id = STORY.find((level) => !isFiled(records, level))!
      records[id] = applyAttempt(records[id] ?? EMPTY_RECORD, attempt(accuracy))
      log.push(id)
      continue
    }
    page.levelIds.forEach((id, line) => {
      if (line < page.start) return
      records[id] = applyAttempt(records[id] ?? EMPTY_RECORD, attempt(accuracy))
      records[NOTEBOOK_RECORD_ID] = lineDone(records, page, line)
    })
    log.push(`página ${page.number}`)
  }
  return { records, log }
}

describe('the schedule', () => {
  it('never practises a letter before the story showed it', () => {
    const { log } = play(STORY.length + STORY_PAGES, 80)
    const met = new Set<string>()
    for (const step of log) {
      const page = /^página (\d+)$/.exec(step)
      if (!page) {
        met.add(step)
        continue
      }
      for (const text of schedulePage(Number(page[1]) - 1).lines) {
        if (text === null) continue
        const last = TEACHING_ORDER[lettersNeeded(text) - 1]
        expect(met.has(letterLevelIds(last)[2]), `${step}: ${text}`).toBe(true)
      }
    }
  })

  it('has something on every page, never the same line twice, for years', () => {
    for (let page = 0; page < 1500; page++) {
      const lines = schedulePage(page).lines.filter((line): line is string => line !== null)
      expect(lines.length, `page ${page + 1}`).toBeGreaterThanOrEqual(2)
      expect(new Set(lines).size, `page ${page + 1}`).toBe(lines.length)
      expect(schedulePage(page).lines.length).toBeLessThanOrEqual(6)
    }
  })

  it('brings everything there is, many times each', () => {
    const times = new Map<string, number>()
    for (let page = 0; page < 1000; page++) for (const text of schedulePage(page).lines) if (text) times.set(text, (times.get(text) ?? 0) + 1)
    for (const text of PRACTICE_TEXTS) expect(times.get(text) ?? 0, text).toBeGreaterThanOrEqual(1)
    for (const char of TEACHING_ORDER) expect(times.get(char)!, char).toBeGreaterThanOrEqual(12)
  })

  it('leaves a new letter alone with its pages before the next one', () => {
    let last = 0
    for (const gate of GATES) {
      expect(gate.pages).toBeGreaterThan(last)
      last = gate.pages
    }
    expect(STORY_PAGES).toBeGreaterThan(200)
  })
})

describe('the help', () => {
  const steps = (text: string) => (['calco', 'punteado', 'copia', 'memoria'] as const).map((step) => practiceLevelId(text, step))

  it('goes away one step at a time, only after going well', () => {
    const [trace, dotted, copy] = steps('ma')
    const traced = { [trace]: rec({ approvals: 2 }) }
    expect(stepFor('ma', {})).toBe('calco')
    expect(stepFor('ma', { [trace]: rec({}) })).toBe('calco')
    expect(stepFor('ma', traced)).toBe('punteado')
    expect(stepFor('ma', { ...traced, [dotted]: rec({}) })).toBe('punteado')
    expect(stepFor('ma', { ...traced, [dotted]: rec({ approvals: 2 }) })).toBe('copia')
    expect(stepFor('ma', { ...traced, [dotted]: rec({ approvals: 2 }), [copy]: rec({ approvals: 3 }) })).toBe('memoria')
  })

  it('goes away sooner for a child who already can, later for one who finds it hard, and never blocks', () => {
    const [trace, dotted] = steps('ma')
    const traced = { [trace]: rec({ bestAccuracy: 95 }) }
    expect(stepFor('ma', traced)).toBe('punteado')
    expect(stepFor('ma', { ...traced, [dotted]: rec({ approvals: 4, bestAccuracy: 50 }) })).toBe('punteado')
    expect(stepFor('ma', { ...traced, [dotted]: rec({ approvals: 5, bestAccuracy: 50 }) })).toBe('copia')
  })

  it('comes back when writing from memory did not go well', () => {
    const [trace, dotted, copy, memory] = steps('ma')
    const known = { [trace]: rec({ approvals: 2 }), [dotted]: rec({ approvals: 2 }), [copy]: rec({ approvals: 3 }) }
    expect(stepFor('ma', { ...known, [memory]: rec({ bestAccuracy: 40 }) })).toBe('copia')
    expect(stepFor('ma', { ...known, [copy]: rec({ approvals: 4 }), [memory]: rec({ bestAccuracy: 40 }) })).toBe('memoria')
    expect(stepFor('ma', { ...known, [memory]: rec({ bestAccuracy: 75 }) })).toBe('memoria')
  })

  it('counts a word traced in the story as traced', () => {
    expect(stepFor('mano', { 'palabra-mano': rec({ approvals: 2 }) })).toBe('punteado')
  })

  it('does not send back a child who wrote the letter from memory before the pages existed', () => {
    expect(stepFor('m', filed(letterLevelIds('m')))).toBe('memoria')
  })
})

describe('the road', () => {
  it('starts with the games: no page before the first letter', () => {
    expect(pageDue({})).toBeNull()
    expect(pageDue(filed(STORY.slice(0, STORY.indexOf('m-copia'))))).toBeNull()
    expect(pageDue(filed(STORY.slice(0, STORY.indexOf('m-copia') + 1)))?.number).toBe(1)
  })

  it('always has something next, from the first game to long after the story', () => {
    for (const accuracy of [45, 80, 96]) {
      const { records, log } = play(STORY.length + STORY_PAGES + 200, accuracy)
      for (const id of STORY) expect(isFiled(records, id), id).toBe(true)
      expect(pagesDone(records)).toBe(STORY_PAGES + 200)
      expect(log[log.length - 1]).toBe(`página ${STORY_PAGES + 200}`)
      expect(pageDue(records)?.levelIds.length).toBeGreaterThanOrEqual(5)
      for (const id of pageDue(records)!.levelIds) expect(() => getLevel(id)).not.toThrow()
    }
  })

  it('always has a new letter, word or animal a few pages ahead', () => {
    const { log } = play(STORY.length + STORY_PAGES, 80)
    let pages = 0
    let longest = 0
    for (const step of log) {
      pages = step.startsWith('página') ? pages + 1 : 0
      longest = Math.max(longest, pages)
    }
    expect(longest).toBeLessThanOrEqual(8)
  })

  it('ticks nothing off the story from inside a page', () => {
    for (const text of PRACTICE_TEXTS.filter((t) => t.length > 1)) {
      for (const step of ['calco', 'punteado', 'copia', 'memoria'] as const) expect(STORY).not.toContain(practiceLevelId(text, step))
    }
  })

  it('goes on from the line where the page was left', () => {
    const records = filed(STORY.slice(0, STORY.indexOf('m-copia') + 1))
    const page = pageDue(records)!
    expect(page.start).toBe(0)
    records[NOTEBOOK_RECORD_ID] = lineDone(records, page, 0)
    expect(currentPage(records)).toMatchObject({ number: 1, start: 1 })
    records[NOTEBOOK_RECORD_ID] = lineDone(records, page, page.levelIds.length - 1)
    expect(currentPage(records)).toMatchObject({ number: 2, start: 0 })
  })

  it('a child who was further on keeps their place and is not asked for the pages behind', () => {
    const upToE = filed(STORY.slice(0, STORY.indexOf('e-calco') + 1))
    expect(pagesDueBefore('e-punteado', upToE)).toBe(false)
    expect(pageDue(upToE)).toBeNull()
    const everything = filed(STORY)
    expect(pagesDone(everything)).toBe(STORY_PAGES)
    expect(storyJustFinished(everything)).toBe(true)
    const page = pageDue(everything)!
    expect(page.number).toBe(STORY_PAGES + 1)
    everything[NOTEBOOK_RECORD_ID] = lineDone(everything, page, 0)
    expect(storyJustFinished(everything)).toBe(false)
  })
})

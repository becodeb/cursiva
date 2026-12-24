// The dotted step joined the second letter of each sitting (`docs/32`): nobody goes back for it.
import { describe, expect, it } from 'vitest'
import { TEACHING_ORDER } from '../levels/curriculum'
import { letterLevelIds } from '../levels/notebookLevels'
import { adventureFor } from '../zoo/adventures'
import { JOURNEY, nextJourneyStep, partTwoStarted } from '../zoo/journey'
import { EMPTY_RECORD, type LevelRecord } from './types'
import { migrateDottedSteps } from './migrateDottedSteps'

const filed = (ids: readonly string[]): Record<string, LevelRecord> =>
  Object.fromEntries(ids.map((id) => [id, { ...EMPTY_RECORD, attempts: 2, approvals: 1, bestAccuracy: 80 }]))

/** What the story asked for before: no dotted step on these. */
const HAD_NO_DOTS = 'naeigrsfbjyzñkxw'

describe('migrateDottedSteps', () => {
  it('files the dotted step of a letter already copied, and only that', () => {
    expect(Object.keys(migrateDottedSteps(filed(['n-calco', 'n-copia', 'a-calco', 'e-memoria'])))).toEqual(['n-punteado', 'e-punteado'])
    expect(migrateDottedSteps({})).toEqual({})
  })

  it('leaves a child who finished the old story exactly where they were', () => {
    const dotted = new Set([...HAD_NO_DOTS].map((char) => letterLevelIds(char)[1]))
    const old = filed(JOURNEY.flatMap((entry) => adventureFor(entry)?.levelIds ?? [entry]).filter((id) => !dotted.has(id)))
    expect(partTwoStarted(old)).toBe(false)
    const now = { ...old, ...migrateDottedSteps(old) }
    expect(partTwoStarted(now)).toBe(true)
    expect(nextJourneyStep(now)).toBeNull()
    expect(migrateDottedSteps(now)).toEqual({})
  })

  it('covers every letter', () => {
    const copies = filed(TEACHING_ORDER.map((char) => letterLevelIds(char)[2]))
    expect(Object.keys(migrateDottedSteps(copies))).toHaveLength(TEACHING_ORDER.length)
  })
})

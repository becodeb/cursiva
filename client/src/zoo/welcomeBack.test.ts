// Welcome back (kids-ready T5). Node environment, no DOM.
import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { type Records } from './sectors'
import { hasProgress, takeWelcomeBack, forgetWelcomed, markWelcomed, welcomeBackLine } from './welcomeBack'
import { JOURNEY, nextJourneyStep } from './journey'
import { adventureFor } from './adventures'
import { STORY_PAGES, pageLine } from './practicePath'

function filed(...ids: readonly string[]): Records {
  const out: Record<string, LevelRecord> = {}
  for (const id of ids) out[id] = { ...EMPTY_RECORD, attempts: 1, approvals: 1 }
  return out
}

describe('welcome back', () => {
  beforeEach(() => forgetWelcomed())

  it('a first-time child has no progress and is not greeted', () => {
    expect(hasProgress({})).toBe(false)
    expect(takeWelcomeBack('a', {})).toBeNull()
    expect(takeWelcomeBack('a', { glass1: { ...EMPTY_RECORD, attempts: 2 } })).toBeNull()
  })

  it('greets once per session per child, in voseo, and names where the story goes next', () => {
    const records = filed('glass1')
    const first = takeWelcomeBack('a', records)
    expect(first).toMatch(/^¡Hola de nuevo!/)
    expect(first).toBe(welcomeBackLine(records))
    expect(takeWelcomeBack('a', records)).toBeNull()
    expect(takeWelcomeBack('b', records)).toBe(first)
  })

  it('a child who just watched the prologue is not greeted "de nuevo", but a later session is', () => {
    const records = filed('glass1')
    markWelcomed('a')
    expect(takeWelcomeBack('a', records)).toBeNull()
    // A new session starts with an empty memory.
    forgetWelcomed()
    expect(takeWelcomeBack('a', records)).toBe(welcomeBackLine(records))
  })

  it('a child who files a first adventure and comes back to the map in the same sitting is not greeted', () => {
    expect(takeWelcomeBack('a', {})).toBeNull()
    expect(takeWelcomeBack('a', filed('glass1'))).toBeNull()
    forgetWelcomed()
    expect(takeWelcomeBack('a', filed('glass1'))).toBe(welcomeBackLine(filed('glass1')))
  })

  it('the destination follows the story: it changes with the next journey step', () => {
    const lines = new Set<string>()
    let records: Records = {}
    for (const entry of JOURNEY) {
      const ids = adventureFor(entry)?.levelIds ?? [entry]
      records = { ...records, ...filed(...ids) }
      lines.add(welcomeBackLine(records))
    }
    expect(lines.size).toBeGreaterThan(3)
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(45)
  })

  it('a finished story still has a page of the notebook to offer', () => {
    let records: Records = {}
    for (const entry of JOURNEY) records = { ...records, ...filed(...(adventureFor(entry)?.levelIds ?? [entry])) }
    expect(nextJourneyStep(records)).toBeNull()
    expect(welcomeBackLine(records)).toBe(`¡Hola de nuevo! ${pageLine(STORY_PAGES + 1)}`)
  })
})

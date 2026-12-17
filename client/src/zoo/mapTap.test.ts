import { describe, expect, it } from 'vitest'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { adventureFor } from './adventures'
import { JOURNEY, nextJourneyStep } from './journey'
import { levelForAnimalTap, sectorTapAction } from './mapTap'
import { nextAdventure, SECTORS, type Records } from './sectors'

const filed = (ids: readonly string[]): Records => Object.fromEntries(ids.map((id): [string, LevelRecord] => [id, { ...EMPTY_RECORD, attempts: 1, approvals: 1 }]))

/** Records with the whole journey done up to (not including) stop `n`. */
function upTo(n: number): Records {
  return filed(JOURNEY.slice(0, n).flatMap((entry) => adventureFor(entry)?.levelIds ?? [entry]))
}

describe('levelForAnimalTap', () => {
  it('an animal standing in the highlighted sector enters the same level as the green button', () => {
    let checked = 0
    for (let n = 1; n < JOURNEY.length; n++) {
      const records = upTo(n)
      const step = nextJourneyStep(records)
      if (!step) continue
      const standing = step.sector.animals.filter((a) => a.appearsWhen.every((id) => (records[id]?.approvals ?? 0) >= 1))
      for (const animal of standing) {
        expect(levelForAnimalTap(animal.id, step.sector, records)).toBe(nextAdventure(step.sector, records))
        expect(levelForAnimalTap(animal.id, step.sector, records)).not.toBeNull()
        checked++
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('an animal in another sector only reacts', () => {
    const records = upTo(8)
    const step = nextJourneyStep(records)!
    const other = SECTORS.find((s) => s.id !== step.sector.id && s.animals.length > 0)!
    expect(levelForAnimalTap(other.animals[0].id, step.sector, records)).toBeNull()
  })

  it('nothing is highlighted, nothing enters', () => {
    const sector = SECTORS.find((s) => s.animals.length > 0)!
    expect(levelForAnimalTap(sector.animals[0].id, null, upTo(3))).toBeNull()
  })

  it('a locked sector stays inert even if it were highlighted', () => {
    const locked = SECTORS.find((s) => s.hit && s.animals.length > 0 && !s.unlockedWhen({}))!
    expect(levelForAnimalTap(locked.animals[0].id, locked, {})).toBeNull()
  })
})

describe('sectorTapAction', () => {
  const records = upTo(8)
  const step = nextJourneyStep(records)!
  const other = SECTORS.find((s) => s.hit && s.id !== step.sector.id)!

  it('only the next stop enters', () => {
    expect(sectorTapAction(step.sector, step.sector, false)).toBe('enter')
    expect(sectorTapAction(other, step.sector, false)).toBe('point')
  })

  it('teacher/dev mode keeps every sector open', () => {
    expect(sectorTapAction(other, step.sector, true)).toBe('enter')
  })

  it('with no next stop (finale) every sector enters as before', () => {
    expect(sectorTapAction(other, null, false)).toBe('enter')
  })
})

// The enclosure signs of part 2 (`zoo/signs.ts`): when they stand, what they show, and
// that every board sits inside its own sector and clear of every animal. Node, no DOM.
import { describe, expect, it } from 'vitest'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { getLevel } from '../levels/catalog'
import { SIGNS } from '../levels/notebookLevels'
import { JOURNEY, PART_TWO_START, partTwoStarted } from './journey'
import { adventureFor } from './adventures'
import { forgetCelebratedSigns, isSignStop, mapSigns, SIGN_SPOTS, takeNewlyWritten } from './signs'
import { animalPlacements, SECTORS, sectorOf, type Records } from './sectors'
import type { Writing } from './notebookWriting'

function filed(...ids: readonly string[]): Records {
  const out: Record<string, LevelRecord> = {}
  for (const id of ids) out[id] = { ...EMPTY_RECORD, attempts: 1, approvals: 1 }
  return out
}

const partOne = (): string[] =>
  JOURNEY.slice(0, JOURNEY.indexOf(PART_TWO_START)).flatMap((entry) => [...(adventureFor(entry)?.levelIds ?? [entry])])

const everything: Records = filed(...SECTORS.flatMap((s) => [...s.animals.flatMap((a) => a.appearsWhen)]), ...partOne())
const ink = (key: string): Writing => ({ key, strokes: [[[0, 0], [10, 5], [20, 0]]] })
const standing = SECTORS.flatMap((s) => animalPlacements(s, everything)).map((p) => p.id)

describe('part 2 and its signs', () => {
  it('starts once every stop of part 1 is filed, and not before', () => {
    expect(partTwoStarted({})).toBe(false)
    expect(partTwoStarted(filed(...partOne().slice(1)))).toBe(false)
    expect(partTwoStarted(everything)).toBe(true)
    expect(JOURNEY.indexOf(PART_TWO_START)).toBe(JOURNEY.indexOf('monkey-puente') + 1)
  })

  it('draws no sign before part 2, then one blank board per animal that has one', () => {
    expect(mapSigns({}, {}, standing)).toEqual([])
    const signs = mapSigns(everything, {}, standing)
    expect(signs.map((s) => s.animal).sort()).toEqual(['llama', 'mono', 'pato'])
    for (const sign of signs) expect(sign.state).toBe('blank')
  })

  it('shows the child ink only once the level is filed and the writing is kept', () => {
    const writings = { llama: ink('llama') }
    expect(mapSigns(everything, writings, standing).find((s) => s.animal === 'llama')?.state).toBe('blank')
    const llama = mapSigns({ ...everything, ...filed('cartel-llama') }, writings, standing).find((s) => s.animal === 'llama')
    expect(llama?.state).toBe('written')
    expect(llama?.writing?.key).toBe('llama')
    // Filed with no ink kept: the board stays blank.
    expect(mapSigns({ ...everything, ...filed('cartel-llama') }, {}, standing).find((s) => s.animal === 'llama')?.state).toBe('blank')
  })

  it('has no sign for an animal that is not standing yet', () => {
    expect(mapSigns(everything, {}, ['llama']).map((s) => s.animal)).toEqual(['llama'])
  })

  it('celebrates a written sign once per session', () => {
    forgetCelebratedSigns()
    const signs = mapSigns({ ...everything, ...filed('cartel-llama') }, { llama: ink('llama') }, standing)
    expect(takeNewlyWritten(signs)).toEqual(['llama'])
    expect(takeNewlyWritten(signs)).toEqual([])
    forgetCelebratedSigns()
  })

  it('every sign table row is a real sign level, a journey stop and in its animal sector', () => {
    for (const [animal, spot] of Object.entries(SIGN_SPOTS)) {
      const level = getLevel(spot.levelId)
      expect(level.notebook?.surface, spot.levelId).toBe('sign')
      expect(level.keepWriting, spot.levelId).toBe(spot.word)
      expect(JOURNEY, spot.levelId).toContain(spot.levelId)
      expect(isSignStop(spot.levelId)).toBe(true)
      const sector = SECTORS.find((s) => s.animals.some((a) => a.id === animal))!
      expect(sectorOf(spot.levelId)?.id, spot.levelId).toBe(sector.id)
    }
    expect(SIGNS.map((s) => s.id).sort()).toEqual(Object.values(SIGN_SPOTS).map((s) => s.levelId).sort())
  })

  it('keeps every board inside its sector and off every animal', () => {
    const boxes = SECTORS.flatMap((s) => animalPlacements(s, everything)).map((p) => ({ id: p.id, ...p.box }))
    for (const [animal, spot] of Object.entries(SIGN_SPOTS)) {
      const sector = SECTORS.find((s) => s.animals.some((a) => a.id === animal))!
      const { x, y, w, h } = spot.box
      const hit = sector.hit!
      expect(x, animal).toBeGreaterThanOrEqual(hit.x)
      expect(x + w, animal).toBeLessThanOrEqual(hit.x + hit.w)
      expect(y, animal).toBeGreaterThanOrEqual(hit.y)
      expect(y + h, animal).toBeLessThanOrEqual(hit.y + hit.h)
      for (const b of boxes) {
        const apart = x + w <= b.x || b.x + b.width <= x || y + h <= b.y || b.y + b.height <= y
        expect(apart, `${animal} sign vs ${b.id}`).toBe(true)
      }
    }
  })
})

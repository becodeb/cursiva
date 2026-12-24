// JOURNEY / nextJourneyStep tests (adventure-flow-and-map-guidance T4).
// Node environment, no DOM — every function under test is pure over plain
// data, the same convention `sectors.test.ts`/`adventures.test.ts` use.
import { RESTING_LEVEL_IDS } from '../levels/notebookLevels'
import { describe, expect, it } from 'vitest'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { ADVENTURES, adventureFor } from './adventures'
import { DETECTIVE_CASES } from '../detective/cases'
import { JOURNEY, nextJourneyStep } from './journey'
import { SECTORS, type Records } from './sectors'

function filed(...ids: readonly string[]): Records {
  const out: Record<string, LevelRecord> = {}
  for (const id of ids) out[id] = { ...EMPTY_RECORD, attempts: 1, approvals: 1 }
  return out
}

/** Test-local mirror of `journey.ts`'s own (unexported) `stepLevelIds`,
 *  written independently rather than imported — importing it would make the
 *  walking test below tautological against the very function it exercises.
 *  Every JOURNEY stop today resolves through `adventureFor` (the `fish` row
 *  claims `f2-guirnalda` since `promised-animals` P2 — `stepLevelIds`'s own
 *  header has the full history), so the no-row fallback branch this mirror
 *  used to need for that one stop is gone; a future no-row stop would need
 *  it added back here too. */
function idsFor(entryLevel: string): readonly string[] {
  const adventure = adventureFor(entryLevel)
  if (adventure) return adventure.levelIds
  throw new Error(`test fixture missing ids for ${entryLevel}`)
}

describe('JOURNEY (guard: every ADVENTURES row start and every no-row block start appears exactly once)', () => {
  it('matches exactly the set independently derived from ADVENTURES and SECTORS', () => {
    const expected = new Set<string>()
    for (const adventure of ADVENTURES) expected.add(adventure.levelIds[0])
    for (const sector of SECTORS) {
      // A "no-row block start" is the first id, in a sector's own
      // `adventureIds`, of a maximal run of ids no `ADVENTURES` row claims —
      // none today: the estanque's own `f2-guirnalda` was the last live
      // example until the `fish` row claimed it (`promised-animals` P2).
      // This loop still runs the general derivation, so a future no-row
      // block would still be picked up here with no change to this test.
      let previousClaimed = true
      for (const id of sector.adventureIds) {
        const claimed = adventureFor(id) !== undefined
        if (!claimed && previousClaimed) expected.add(id)
        previousClaimed = claimed
      }
    }
    expect(new Set(JOURNEY)).toEqual(expected)
  })

  it('carries no duplicate stop', () => {
    expect(JOURNEY.length).toBe(new Set(JOURNEY).size)
  })

  it("every stop's sector, read off zoo/sectors.ts's own adventureIds, agrees with the ADVENTURES row that claims it (when one does)", () => {
    for (const entryLevel of JOURNEY) {
      const sector = SECTORS.find((s) => s.adventureIds.includes(entryLevel))
      expect(sector, entryLevel).toBeDefined()
      const claimedSector = adventureFor(entryLevel)?.sector
      if (claimedSector) expect(sector!.id, entryLevel).toBe(claimedSector)
    }
  })

  it('is exactly the documented stops, in narrative order, each chapter of letters after its family', () => {
    expect(JOURNEY).toEqual([
      'glass1',
      'sand1',
      'glass3',
      'sand3',
      'duck-trail1',
      'duck-puente',
      'sheep-lana',
      'llama-peak1',
      'night1',
      'hedgehog1',
      'snake1',
      'bee1',
      'f2-guirnalda',
      'fish-puente',
      'dolphin1',
      'turtle-huellas',
      'turtle-puente',
      'monkey1',
      'monkey-puente',
      // Part 2: the rain erased the enclosure signs.
      'cartel-llama',
      'cartel-mono',
      // Tramo 1: the box of letters by the pond, then the duck's sign.
      'tip-puente',
      'cartel-pato',
      // Tramos 2 to 6, each followed by the signs its letters allow; the gate comes last.
      'd-calco',
      'cartel-tortuga',
      'c-calco',
      'cartel-delfin',
      'v-calco',
      'cartel-oveja',
      'cartel-abeja',
      'cartel-vibora',
      'h-calco',
      'cartel-erizo',
      'cartel-pez',
      'enie-calco',
      'q-calco',
      'cartel-zoo',
    ])
  })
})

// [T45] `docs/19` §2.3 as the author changed it on 2026-10-02 (`docs/21` §6
// decision 1, and her follow-up of the same day): "nunca la misma forma de
// deducir dos veces seguidas" — two CONSECUTIVE DEDUCTIONS of the journey,
// ignoring the stops in between that ask none, never share a form.
describe('two consecutive deductions of the journey never share a form (docs/19 §2.3)', () => {
  const formAt = (entryLevel: string) => {
    const deduction = adventureFor(entryLevel)?.deduction
    return deduction ? DETECTIVE_CASES.find((k) => k.id === deduction.caseId)!.form : undefined
  }
  const forms = JOURNEY.map(formAt).filter((f): f is NonNullable<typeof f> => f !== undefined)

  it('holds along the whole journey', () => {
    for (let i = 1; i < forms.length; i++) {
      expect(forms[i], `deduction ${i} after deduction ${i - 1}`).not.toBe(forms[i - 1])
    }
  })

  it('asks the forms in the documented order', () => {
    expect(forms).toEqual([
      'new-silhouettes', // duck
      'comparison', // sheep: wool against a feather and cat fur
      'rescued-silhouettes', // night
      'signs', // fish
      'comparison', // turtles: three prints
      'rescued-silhouettes', // monkeys
    ])
  })
})

describe('nextJourneyStep', () => {
  it('walks the whole JOURNEY, in order, as each stop is filed in turn — ending at null', () => {
    let records: Records = {}
    for (const entryLevel of JOURNEY) {
      const step = nextJourneyStep(records)
      expect(step?.entryLevel, entryLevel).toBe(entryLevel)
      records = { ...records, ...filed(...idsFor(entryLevel)) }
    }
    expect(nextJourneyStep(records)).toBeNull()
  })

  it('a fresh install points at the entrance (glass1)', () => {
    const step = nextJourneyStep({})
    expect(step?.entryLevel).toBe('glass1')
    expect(step?.sector.id).toBe('entrada')
  })

  // The documented defect (`odd/tasks/adventure-flow-and-map-guidance.md`,
  // "2026-09-23"): `recentlyDiscovered`'s own fallback (first open sector
  // with unfinished work, in REGISTRY order) re-elects the estanque here,
  // because its medusa/dolphin blocks are still unfiled — even though the
  // story has already moved on to the mountains. `nextJourneyStep` must
  // not repeat that: the llama, not the pond.
  it('after the sheep is done, the step is the llama in montañas — never back to the estanque', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const records: Records = filed(
      ...entrada.adventureIds,
      'duck-trail1',
      'duck-trail5',
      'duck-trail2',
      'duck-trail6',
      'duck-trail3',
      'duck-trail4',
      ...ADVENTURES.find((a) => a.id === 'letters-mn')!.levelIds,
      'sheep-lana',
      'sheep-hill1',
      'sheep-hill2',
      'sheep-hill3',
      'sheep-hill4',
    )
    const step = nextJourneyStep(records)
    expect(step?.entryLevel).toBe('llama-peak1')
    expect(step?.sector.id).toBe('montanas')
  })

  // `promised-animals` P2's own guard: `f2-guirnalda` (JOURNEY's stop right
  // after `bee1`) resolves through the `fish` row now, not through the
  // no-row `stepLevelIds` fallback — the same journey position, a genuinely
  // different mechanism underneath.
  it("the journey step right after the bee is the fish, in the estanque (promised-animals P2: f2-guirnalda now belongs to the fish row)", () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const duck = ADVENTURES.find((a) => a.id === 'duck')!
    const sheep = ADVENTURES.find((a) => a.id === 'sheep')!
    const llama = ADVENTURES.find((a) => a.id === 'llama')!
    const night = ADVENTURES.find((a) => a.id === 'night')!
    const hedgehog = ADVENTURES.find((a) => a.id === 'hedgehog')!
    const snake = ADVENTURES.find((a) => a.id === 'snake')!
    const bee = ADVENTURES.find((a) => a.id === 'bee')!
    const records = filed(
      ...entrada.adventureIds,
      ...duck.levelIds,
      ...ADVENTURES.find((a) => a.id === 'letters-mn')!.levelIds,
      ...sheep.levelIds,
      ...llama.levelIds,
      ...night.levelIds,
      ...hedgehog.levelIds,
      ...snake.levelIds,
      ...bee.levelIds,
    )
    const step = nextJourneyStep(records)
    expect(step?.entryLevel).toBe('f2-guirnalda')
    expect(step?.sector.id).toBe('estanque')
  })

  // `promised-animals` P3/P4: the final two stops, both a SECOND rescue for
  // an already-visited sector (see `JOURNEY`'s own comment for why they
  // sit last — the bridge to the letters, not one more animal among the
  // earlier ones).
  it('the journey steps after the fish/dolphin block are turtle-huellas in the arena, then monkey1 in the forest', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const estanque = SECTORS.find((s) => s.id === 'estanque')!
    const montanas = SECTORS.find((s) => s.id === 'montanas')!
    const nocturna = SECTORS.find((s) => s.id === 'nocturna')!
    const snake = ADVENTURES.find((a) => a.id === 'snake')!
    const bee = ADVENTURES.find((a) => a.id === 'bee')!
    const baseline = filed(
      ...entrada.adventureIds,
      ...estanque.adventureIds,
      ...montanas.adventureIds,
      ...nocturna.adventureIds,
      ...snake.levelIds,
      ...bee.levelIds,
    )
    // [T45] The turtles open on their pistas level now (`docs/21` N6).
    expect(nextJourneyStep(baseline)?.entryLevel).toBe('turtle-huellas')
    expect(nextJourneyStep(baseline)?.sector.id).toBe('arena')

    const turtles = ADVENTURES.find((a) => a.id === 'turtles')!
    const lettersOA = ADVENTURES.find((a) => a.id === 'letters-oa')!
    const afterTurtles = { ...baseline, ...filed(...turtles.levelIds) }
    // [`docs/25` 4.6] The turtles' letters first, and only then the monkeys.
    expect(nextJourneyStep(afterTurtles)?.entryLevel).toBe('turtle-puente')
    const afterLetters = { ...afterTurtles, ...filed(...lettersOA.levelIds) }
    expect(nextJourneyStep(afterLetters)?.entryLevel).toBe('monkey1')
    expect(nextJourneyStep(afterLetters)?.sector.id).toBe('bosque')
  })

  it('returns null once every sector the ladder reaches is fully filed', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    const estanque = SECTORS.find((s) => s.id === 'estanque')!
    const montanas = SECTORS.find((s) => s.id === 'montanas')!
    const nocturna = SECTORS.find((s) => s.id === 'nocturna')!
    const arena = SECTORS.find((s) => s.id === 'arena')!
    const bosque = SECTORS.find((s) => s.id === 'bosque')!
    const records = filed(
      ...entrada.adventureIds,
      ...estanque.adventureIds,
      ...montanas.adventureIds,
      ...nocturna.adventureIds,
      ...arena.adventureIds,
      ...bosque.adventureIds,
    )
    expect(nextJourneyStep(records)).toBeNull()
  })
})

describe('the letters on the journey (`docs/25` P1-2: no child ever reached one)', () => {
  it('reaches a letter chapter right after each family, with no dev link', () => {
    for (const [family, chapter] of [
      ['duck-trail1', 'duck-puente'],
      ['f2-guirnalda', 'fish-puente'],
      ['turtle-huellas', 'turtle-puente'],
      ['monkey1', 'monkey-puente'],
    ] as const) {
      expect(JOURNEY.indexOf(chapter), chapter).toBe(JOURNEY.indexOf(family) + 1)
    }
  })

  it('walks a child who plays the whole story through every letter', () => {
    const seen = new Set<string>()
    let records: Records = {}
    for (const entryLevel of JOURNEY) {
      expect(nextJourneyStep(records)?.entryLevel).toBe(entryLevel)
      for (const id of idsFor(entryLevel)) seen.add(id)
      records = { ...records, ...filed(...idsFor(entryLevel)) }
    }
    for (const char of 'mnuoale') {
      for (const step of ['calco', 'copia', 'memoria']) expect(seen).toContain(`${char}-${step}`)
    }
    // The dotted step is every first letter's; a second one already knows the routine.
    for (const char of 'muol') expect(seen).toContain(`${char}-punteado`)
    for (const id of RESTING_LEVEL_IDS) expect(seen).not.toContain(id)
  })
})

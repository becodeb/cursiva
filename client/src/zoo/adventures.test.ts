// Adventure registry tests (duck-undulations-and-sector-backdrop specs:
// main-screen "resolveEnterAction...", zoo-map "Octopus Phrase Reads as a
// Closing..."; this change's zoo-map delta: "Adventure Backdrop Registry
// Re-Keyed to the Adventure", "Octopus Phrase Reads as a Closing Once the
// Sector's Animal Is Recovered"). Node environment, no DOM — every function
// under test is pure over plain data.
import { describe, expect, it } from 'vitest'
import { getLevel } from '../levels/catalog'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import {
  CART_ART,
  HEDGEHOG_ART,
  SECTOR_ADVENTURE_ART,
  SIGN_ART,
  ZOO_ANIMAL_ART,
  ZOO_OCTOPUS_PRINT_ART,
} from '../detective/assets'
import { animalPlacements, PLAZA_CENTRE, SECTORS, type Records } from './sectors'
import {
  ADVENTURES,
  adventureFor,
  adventureIcon,
  bubblePlacement,
  closingLevel,
  everyAdventureFiled,
  finaleBubblePlacement,
  finishedZooBubble,
  introLevel,
  isRescued,
  mapBubble,
} from './adventures'

function filed(...ids: readonly string[]): Records {
  const out: Record<string, LevelRecord> = {}
  for (const id of ids) out[id] = { ...EMPTY_RECORD, approvals: 1 }
  return out
}

const estanque = SECTORS.find((s) => s.id === 'estanque')!
const montanas = SECTORS.find((s) => s.id === 'montanas')!

/** A test-local mirror of `mapBubble`'s own private `ONWARD` constant —
 *  kept private in the module (no other caller needs it) and repeated here
 *  literally, the same way every other `mapBubble` scenario in this file
 *  already spells it out rather than importing a shared fixture. */
const ONWARD_FOR_TEST = {
  art: ZOO_OCTOPUS_PRINT_ART,
  label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
} as const

describe('ADVENTURES', () => {
  // Renamed from ten rows to twelve (add-caretaker-prologue design.md D7):
  // the old two-row `glass`/`sand` split regroups into four entrance
  // enclosures — `peces`, `tortugas`, `monos`, `sendero` — each carrying TWO
  // of the same eight level ids, never renumbered (`zoo-map` delta
  // "Adventure Identifiers Regroup the Entrance Into Four Enclosures").
  it("declares fifteen rows: duck/sheep/llama, the entrance's four enclosures (peces/tortugas/monos/sendero), the night sector, the arena's snake and turtles, the forest's bee and monkeys, the pond's fish and dolphin, and the night sector's second adventure — the hedgehog (design.md §5, §6.1; free-trail-waypoints design.md §9; this change's §8; radial-spines design.md §8.2; add-caretaker-prologue design.md D7; promised-animals P2-P4 add `fish`/`turtles`/`monkeys`)", () => {
    // [`docs/25` 4.6] Four chapters of letters since then, one after each family, part 2's three signs and the box of letters.
    expect(ADVENTURES).toHaveLength(37)
    expect(ADVENTURES.map((a) => a.id)).toEqual([
      'duck',
      'sheep',
      'llama',
      'peces',
      'tortugas',
      'monos',
      'sendero',
      'night',
      'snake',
      // `turtles` sits HERE, right after `snake`, matching the arena's real
      // play order for readability — see the `turtles` row's own comment
      // in `adventures.ts` for why `mapBubble` is unaffected either way.
      'turtles',
      'bee',
      // `monkeys`, same reasoning, right after `bee`.
      'monkeys',
      // `fish` sits HERE, right before `dolphin`, matching the estanque's
      // real play order (duck → fish → dolphin) for readability — see the
      // `fish` row's own comment in `adventures.ts` for why `mapBubble`
      // itself is unaffected by this row's exact position.
      'fish',
      'dolphin',
      'hedgehog',
      'letters-mn',
      'letters-u',
      'letters-oa',
      'letters-le',
      // Part 2: one stop per enclosure sign.
      'signs-llama',
      'signs-mono',
      // Tramo 1: the box of letters by the pond, then the duck's sign.
      'letters-tip',
      'signs-pato',
      // Tramos 2 to 6: the rest of the alphabet and its signs.
      'letters-dgr',
      'signs-tortuga',
      'letters-csf',
      'signs-delfin',
      'letters-vbj',
      'signs-oveja',
      'signs-abeja',
      'signs-vibora',
      'letters-hyz',
      'signs-erizo',
      'signs-pez',
      'letters-enie',
      'letters-qkxw',
      'signs-zoo',
    ])

    const duck = ADVENTURES[0]
    expect(duck.levelIds).toEqual([
      'duck-trail1',
      'duck-trail5',
      'duck-trail2',
      'duck-trail6',
      'duck-trail3',
      'duck-trail4',
    ])
    expect(duck.sector).toBe('estanque')
    expect(duck.animal).toBe('pato')

    const sheep = ADVENTURES[1]
    // [T45] `sheep-lana` (the wool, `docs/21` N5) plays first.
    expect(sheep.levelIds).toEqual(['sheep-lana', 'sheep-hill1', 'sheep-hill2', 'sheep-hill3', 'sheep-hill4'])
    expect(sheep.deduction).toEqual({ after: 'sheep-lana', caseId: 'sheep' })
    expect(sheep.sector).toBe('montanas')
    expect(sheep.animal).toBe('oveja')

    const llama = ADVENTURES[2]
    expect(llama.levelIds).toEqual(['llama-peak1', 'llama-peak2', 'llama-peak3', 'llama-peak4'])
    expect(llama.sector).toBe('montanas')
    expect(llama.animal).toBe('llama')
  })

  // `docs/16` §9 is a TABLE OF EXACT SENTENCES, and the `zoo-map` delta's
  // "Four Entrance Rows Carry the docs/16 §9 Script Verbatim" requirement
  // pins it character for character. Without this, the script is prose in a
  // document that the code merely resembles: a typo, a dropped ellipsis or a
  // helpfully "improved" line would ship silently. The ellipses below are
  // single U+2026 characters, not three dots — that is exactly the kind of
  // drift this guard exists to catch.
  it('the four entrance rows carry the docs/16 §9 script verbatim, sign art included', () => {
    const peces = ADVENTURES.find((a) => a.id === 'peces')!
    const tortugas = ADVENTURES.find((a) => a.id === 'tortugas')!
    const monos = ADVENTURES.find((a) => a.id === 'monos')!
    const sendero = ADVENTURES.find((a) => a.id === 'sendero')!

    expect(peces.intro).toBe('El vidrio de la pecera está todo empañado. ¿Lo limpiamos?')
    expect(tortugas.intro).toBe('La arena tapó todo el recinto. Barrámosla.')
    expect(monos.intro).toBe('Cayeron un montón de hojas. ¿Las sacamos?')
    expect(sendero.intro).toBe('El sendero quedó lleno de barro.')

    expect(peces.closingBeat![0].line).toBe('¡Las algas, el cofre, las piedras… pero no hay ni un pez!')
    expect(tortugas.closingBeat![0].line).toBe('Las piedras, el tronco… ¡y tampoco hay ni una tortuga!')
    expect(monos.closingBeat![0].line).toBe('Las sogas, las frutas… ¡y nadie! Algo raro hay en el sendero.')
    expect(sendero.closingBeat![0].line).toBe('¡Mirá! ¿Y esto? ¡Son huellas!')

    // The uppercase word (PECES/TORTUGAS/MONOS) lives IN the sign artwork,
    // not in a second DOM label — `AdventureClosing` renders exactly one
    // `CaptionedArt`, and its caption is the sentence above. So the testable
    // invariant for the sign is WHICH ART the beat points at.
    expect(peces.closingBeat![0].art).toBe(SIGN_ART.fish)
    expect(tortugas.closingBeat![0].art).toBe(SIGN_ART.turtles)
    expect(monos.closingBeat![0].art).toBe(SIGN_ART.monkeys)
  })

  it('the four entrance rows and the night row declare no animal, each an icon of its own, in the entrance/night sectors', () => {
    const peces = ADVENTURES.find((a) => a.id === 'peces')!
    const tortugas = ADVENTURES.find((a) => a.id === 'tortugas')!
    const monos = ADVENTURES.find((a) => a.id === 'monos')!
    const sendero = ADVENTURES.find((a) => a.id === 'sendero')!
    const night = ADVENTURES.find((a) => a.id === 'night')!

    // Narrowed to one level per enclosure by adventure-flow-and-map-guidance
    // T1 ("levels that must be done twice") — each row below used to carry
    // two ids (the same erase gesture on the same picture); the harder twin
    // of each pair (`glass2`/`sand2`/`glass4`/`sand4`) is dropped from every
    // row, never from the catalog (see the dedicated describe block below).
    expect(peces.levelIds).toEqual(['glass1'])
    expect(peces.sector).toBe('entrada')
    expect(peces.animal).toBeUndefined()
    expect(peces.icon).toBe(SECTOR_ADVENTURE_ART.chest)

    expect(tortugas.levelIds).toEqual(['sand1'])
    expect(tortugas.sector).toBe('entrada')
    expect(tortugas.animal).toBeUndefined()
    expect(tortugas.icon).toBe(SECTOR_ADVENTURE_ART.stone)

    expect(monos.levelIds).toEqual(['glass3'])
    expect(monos.sector).toBe('entrada')
    expect(monos.animal).toBeUndefined()
    expect(monos.icon).toBe(SECTOR_ADVENTURE_ART.leaf)

    expect(sendero.levelIds).toEqual(['sand3'])
    expect(sendero.sector).toBe('entrada')
    expect(sendero.animal).toBeUndefined()
    expect(sendero.icon).toBe(CART_ART)

    expect(night.levelIds).toEqual(['night1', 'night2', 'night3', 'night-rastro', 'night4'])
    expect(night.sector).toBe('nocturna')
    expect(night.animal).toBeUndefined()
    expect(night.icon).toBe(SECTOR_ADVENTURE_ART.flashlight)
  })

  it("the bee row declares animal:'abeja' (free-trail-waypoints design.md §9) and its own one-beat rescue closing (adventure-flow-and-map-guidance T8)", () => {
    const bee = ADVENTURES.find((a) => a.id === 'bee')!
    expect(bee.levelIds).toEqual(['bee1', 'bee2', 'bee3', 'bee4'])
    expect(bee.sector).toBe('bosque')
    expect(bee.animal).toBe('abeja')
    expect(bee.closingBeat).toEqual([{ line: bee.closing, art: ZOO_ANIMAL_ART.abeja }])
  })

  // The prologue's promise, kept (P2, `odd/tasks/promised-animals.md`): the
  // medusa's own four garland levels (`f2-guirnalda`..`f2-agua4`) finally
  // get an `ADVENTURES` row, rather than running as a no-row block inside
  // `estanque.adventureIds` (see `journey.ts`'s and `GameScreen.ts`'s own
  // updated comments for what that change means for the rest of the app).
  it("the fish row claims the medusa's own four garland levels, recovers `pez`, and carries the approved intro/closing copy verbatim", () => {
    const fish = ADVENTURES.find((a) => a.id === 'fish')!
    // [T44] + `f2-buceo`, the case's last clue.
    expect(fish.levelIds).toEqual(['f2-guirnalda', 'f2-agua2', 'f2-buceo', 'f2-agua3', 'f2-agua4'])
    expect(fish.sector).toBe('estanque')
    expect(fish.animal).toBe('pez')
    expect(fish.intro).toBe(
      'Alguien se escondió en la laguna y dejó burbujas. ¿Las seguimos?',
    )
    expect(fish.closing).toBe('¡Encontramos a los peces! Ya volvieron a su pecera.')
    expect(fish.closingBeat).toEqual([{ line: fish.closing, art: ZOO_ANIMAL_ART.pez }])
  })

  it("carries its own deduction gate, closed by f2-buceo (T26, docs/19 §2.3; T44 moved it from f2-agua2)", () => {
    const fish = ADVENTURES.find((a) => a.id === 'fish')!
    expect(fish.deduction).toEqual({ after: 'f2-buceo', caseId: 'fish' })
  })

  // The Ola letter family's own rescue (P3, `odd/tasks/promised-animals.md`).
  // T28 (`docs/19` §3, recipe B) replaced this row's intro/closing copy with
  // the approved story line ("se escondieron en su caparazón…") that primes
  // the loop-collect mechanic (`levels/catalog.ts`'s `turtle1..4`, `collect:
  // { items: 'loops' }`).
  // [T45, `docs/21` N6] The prints come first now (`turtle-huellas`), then
  // the deduction, then the four rings; the entry speaks of the prints.
  it("the turtles row claims turtle-huellas then turtle1..4, recovers `tortuga`, and opens on the prints", () => {
    const turtles = ADVENTURES.find((a) => a.id === 'turtles')!
    expect(turtles.levelIds).toEqual(['turtle-huellas', 'turtle1', 'turtle2', 'turtle3', 'turtle4'])
    expect(turtles.deduction).toEqual({ after: 'turtle-huellas', caseId: 'turtles' })
    expect(turtles.sector).toBe('arena')
    expect(turtles.animal).toBe('tortuga')
    expect(turtles.intro).toBe('Alguien dejó huellas y un surco en la arena. ¿Las seguimos?')
    expect(turtles.closing).toBe('¡Asomaron la cabeza! Ya volvieron a su recinto.')
    expect(turtles.closingBeat).toEqual([{ line: turtles.closing, art: ZOO_ANIMAL_ART.tortuga }])
  })

  // The Rulo letter family's own rescue (P4, `odd/tasks/promised-animals.md`).
  it("the monkeys row claims monkey1..4, recovers `mono`, and carries the approved intro/closing copy verbatim", () => {
    const monkeys = ADVENTURES.find((a) => a.id === 'monkeys')!
    // [T44] + `monkey-lianas`, the case's last clue.
    expect(monkeys.levelIds).toEqual(['monkey1', 'monkey2', 'monkey-lianas', 'monkey3', 'monkey4'])
    expect(monkeys.sector).toBe('bosque')
    expect(monkeys.animal).toBe('mono')
    expect(monkeys.intro).toBe(
      'Alguien se fue colgado de las lianas. ¿Seguimos sus vueltas?',
    )
    expect(monkeys.closing).toBe('¡Encontramos a los monos! Ya volvieron a sus sogas.')
    expect(monkeys.closingBeat).toEqual([{ line: monkeys.closing, art: ZOO_ANIMAL_ART.mono }])
  })
})

// [adventure-flow-and-map-guidance T1, "levels that must be done twice"]
// Narrowed from eight ids (two per enclosure, asserted per-family so the
// interleaving in `zoo/sectors.ts`'s `entrada.adventureIds` was never
// mistaken for a flat-order bug) down to four (one per enclosure — the
// EASIER of each original pair). The dropped twins never appear in any row
// any more, so the union below is now simply the four kept ids, already in
// narrative order.
describe("the four entrance rows' levelIds union (T1)", () => {
  const ENTRANCE_IDS = ['peces', 'tortugas', 'monos', 'sendero']
  const union = ADVENTURES.filter((a) => ENTRANCE_IDS.includes(a.id)).flatMap((a) => a.levelIds)

  it('the union is exactly the four kept ids, in narrative order — none of the four dropped ids (glass2, sand2, glass4, sand4) appears in any row', () => {
    expect(union).toEqual(['glass1', 'sand1', 'glass3', 'sand3'])
  })
})

describe('the four dropped enclosure ids (T1)', () => {
  // `glass2`/`sand2`/`glass4`/`sand4` are never deleted or renamed from the
  // catalog — level ids are persisted keys — only removed from every
  // `ADVENTURES` row and every sector's `adventureIds`. Still resolvable
  // through `getLevel` (the dev `?nivel=` deep link), but an orphan as far
  // as the adventure/sector registries are concerned.
  it('still resolve through getLevel, and belong to no adventure', () => {
    for (const id of ['glass2', 'sand2', 'glass4', 'sand4']) {
      expect(getLevel(id).id, id).toBe(id)
      expect(adventureFor(id), id).toBeUndefined()
    }
  })
})

describe('adventureFor', () => {
  it('resolves every duck id to the same row', () => {
    for (const id of ['duck-trail1', 'duck-trail5', 'duck-trail2', 'duck-trail6', 'duck-trail3', 'duck-trail4']) {
      expect(adventureFor(id)).toBe(ADVENTURES[0])
    }
  })

  it('resolves every sheep/llama id to its own row', () => {
    for (const id of ['sheep-hill1', 'sheep-hill2', 'sheep-hill3', 'sheep-hill4']) {
      expect(adventureFor(id)?.id).toBe('sheep')
    }
    for (const id of ['llama-peak1', 'llama-peak2', 'llama-peak3', 'llama-peak4']) {
      expect(adventureFor(id)?.id).toBe('llama')
    }
  })

  it('resolves undefined for a level that belongs to no adventure', () => {
    expect(adventureFor('trail1')).toBeUndefined()
    expect(adventureFor('not-a-real-id')).toBeUndefined()
  })

  // `f2-agua2` used to be this test's own third example (no row claimed any
  // of the medusa's four garland levels); `promised-animals` P2 gives them
  // the `fish` row, so it now resolves like any other claimed level.
  it('resolves f2-guirnalda/f2-agua2/f2-agua3/f2-agua4 to the fish adventure (promised-animals P2)', () => {
    for (const id of ['f2-guirnalda', 'f2-agua2', 'f2-agua3', 'f2-agua4']) {
      expect(adventureFor(id)?.id, id).toBe('fish')
    }
  })
})

describe('introLevel', () => {
  it('resolves the adventure only for its first level', () => {
    expect(introLevel('duck-trail1')).toBe(ADVENTURES[0])
    expect(introLevel('sheep-lana')?.id).toBe('sheep')
    expect(introLevel('llama-peak1')?.id).toBe('llama')
  })

  it('resolves undefined for every other duck level and every non-adventure level', () => {
    for (const id of ['duck-trail2', 'duck-trail3', 'duck-trail4', 'trail1', 'f2-agua2']) {
      expect(introLevel(id)).toBeUndefined()
    }
  })

  it('resolves undefined for every sheep/llama level after each adventure\'s first', () => {
    for (const id of ['sheep-hill1', 'sheep-hill2', 'sheep-hill3', 'sheep-hill4']) {
      expect(introLevel(id)).toBeUndefined()
    }
    for (const id of ['llama-peak2', 'llama-peak3', 'llama-peak4']) {
      expect(introLevel(id)).toBeUndefined()
    }
  })

  it('resolves glass1/sand1/night1 to their own adventure', () => {
    expect(introLevel('glass1')?.id).toBe('peces')
    expect(introLevel('sand1')?.id).toBe('tortugas')
    expect(introLevel('night1')?.id).toBe('night')
  })

  // [add-caretaker-prologue, zoo-map delta "Adventure Identifiers Regroup
  // the Entrance Into Four Enclosures", scenario "introLevel resolves
  // glass3 and sand3 as new adventure starts"] Regrouping the entrance's
  // eight levels two-per-enclosure means `glass3`/`sand3` are now each an
  // adventure's OWN first level (`monos`/`sendero` respectively) — unlike
  // before this change, when both were `undefined` under the old four-level
  // `glass`/`sand` rows.
  it('resolves glass3/sand3 as new adventure starts (monos, sendero) — unlike before the regrouping', () => {
    expect(introLevel('glass3')?.id).toBe('monos')
    expect(introLevel('sand3')?.id).toBe('sendero')
  })

  it('resolves undefined for night2/night3/night4 — after night\'s own first level', () => {
    for (const id of ['night2', 'night3', 'night4']) expect(introLevel(id)).toBeUndefined()
  })

  // (Previously: `glass2`/`sand2`/`glass4`/`sand4` were each the SECOND
  // level of a two-level enclosure, so `introLevel` resolved `undefined` for
  // being past the adventure's own first. Adventure-flow-and-map-guidance T1
  // dropped them from every row entirely — the reason is now "belongs to no
  // adventure at all," not merely "not first," though the resolved value is
  // the same `undefined` either way.)
  it('resolves undefined for the four dropped enclosure ids — they belong to no adventure at all after T1', () => {
    for (const id of ['glass2', 'sand2', 'glass4', 'sand4']) expect(introLevel(id), id).toBeUndefined()
  })
})

describe('adventureIcon (design.md §6.1)', () => {
  it('returns the registered animal art for an animal-bearing row', () => {
    expect(adventureIcon(ADVENTURES[0])).toBe(ZOO_ANIMAL_ART.pato)
    expect(adventureIcon(ADVENTURES[1])).toBe(ZOO_ANIMAL_ART.oveja)
    expect(adventureIcon(ADVENTURES[2])).toBe(ZOO_ANIMAL_ART.llama)
  })

  // The four entrance rows deliberately do NOT carry their own sign or the
  // footprints as their intro icon. An intro that shows `SIGN_ART.fish`
  // announces PECES before the child has cleaned anything, and one that
  // shows the footprints gives away beat 4's surprise — and the prologue
  // exists so the child DISCOVERS the absence rather than being told
  // (`docs/16` §1, §2). Each icon names something already in the scene, or
  // the caretaker's own cart; the sign is spent on the CLOSING, where it is
  // the reveal. This assertion is what keeps that from drifting back.
  it('returns the row\'s own icon for an animal-less row', () => {
    const peces = ADVENTURES.find((a) => a.id === 'peces')!
    const tortugas = ADVENTURES.find((a) => a.id === 'tortugas')!
    const monos = ADVENTURES.find((a) => a.id === 'monos')!
    const sendero = ADVENTURES.find((a) => a.id === 'sendero')!
    const night = ADVENTURES.find((a) => a.id === 'night')!
    expect(adventureIcon(peces)).toBe(SECTOR_ADVENTURE_ART.chest)
    expect(adventureIcon(tortugas)).toBe(SECTOR_ADVENTURE_ART.stone)
    expect(adventureIcon(monos)).toBe(SECTOR_ADVENTURE_ART.leaf)
    expect(adventureIcon(sendero)).toBe(CART_ART)
    expect(adventureIcon(night)).toBe(SECTOR_ADVENTURE_ART.flashlight)
  })
})

describe('closingLevel (design.md §6.3, D3, corrected against main-screen spec — see apply-progress.md)', () => {
  // (Previously: each entrance enclosure carried TWO levels, and its second
  // one — `glass2`/`sand2`/`glass4`/`sand4` — was the row's own last level,
  // the one that resolved to its closing beat; `glass1`/`sand1`/`glass3`/
  // `sand3` were each the FIRST of a pair and resolved `undefined`.
  // Adventure-flow-and-map-guidance T1 narrows every enclosure to its
  // easier level alone, so that single id is now BOTH first and last: the
  // closing-eligible ids invert to `glass1`/`sand1`/`glass3`/`sand3`, and
  // their old, harder twins belong to no adventure at all any more — see
  // the dedicated dropped-ids describe block in `adventures.test.ts`.)
  it("resolves each entrance enclosure's own single level (its own first AND last) to its own adventure", () => {
    expect(closingLevel('glass1')?.id).toBe('peces')
    expect(closingLevel('sand1')?.id).toBe('tortugas')
    expect(closingLevel('glass3')?.id).toBe('monos')
    expect(closingLevel('sand3')?.id).toBe('sendero')
  })

  it('resolves undefined for the four dropped enclosure ids — they belong to no adventure at all after T1', () => {
    for (const id of ['glass2', 'sand2', 'glass4', 'sand4']) expect(closingLevel(id), id).toBeUndefined()
  })

  it("resolves night4 to the night adventure (adventure-flow-and-map-guidance T8, docs/18 §4.7 item 1: 'recuperar un animal se tiene que ver' extends to night's own animal-less closing)", () => {
    // [Superseded history] design.md §6.2's own literal once assigned
    // `night` a `closingBeat`, which the then-current `main-screen` spec
    // delta explicitly contradicted (`night` named BY NAME among the
    // adventures that must resolve to the ordinary exit outcome) — see
    // `apply-progress.md`'s Phase 6 section for that finding. T8 asks for
    // this row to carry a closing after all (its own `closingBeat` is now
    // the linterna's flashlight art plus `night.closing` verbatim), so that
    // older exclusion is superseded, not silently reintroduced.
    expect(closingLevel('night4')?.id).toBe('night')
  })

  it("resolves every animal-recovering adventure's own last level to itself — every shipped row carries a closingBeat as of T8", () => {
    for (const id of [
      'duck-trail4',
      'sheep-hill4',
      'llama-peak4',
      'snake4',
      'turtle4',
      'bee4',
      'monkey4',
      'f2-agua4',
      'dolphin4',
      'hedgehog4',
    ]) {
      const adventure = adventureFor(id)!
      expect(closingLevel(id), id).toBe(adventure)
    }
  })

  it('resolves undefined for a level that is not an adventure\'s own last level', () => {
    // `glass3`/`sand3` are deliberately EXCLUDED from this list — T1's
    // narrowing makes each its own enclosure's only (and therefore last)
    // level, asserted above, not a mid-adventure one.
    for (const id of ['night1', 'night2', 'night3']) {
      expect(closingLevel(id)).toBeUndefined()
    }
  })
})

// T8 (adventure-flow-and-map-guidance, docs/18 §4.7 item 1: "Recuperar un
// animal se tiene que ver") — the registry-level guarantee every other test
// in this file assumes: an animal row's own rescue closing repeats its
// `closing` line verbatim (approved copy, never paraphrased) with the
// animal's own art, and carries no `figure` override (the default standing
// octopus already reads as "the caretaker presenting what was found").
describe('rescue closings (T8): every animal-recovering row', () => {
  const animalAdventures = ADVENTURES.filter((a) => a.animal !== undefined)

  it('covers all ten animal-recovering rows (promised-animals P2-P4 add fish/turtles/monkeys)', () => {
    expect(animalAdventures.map((a) => a.id).sort()).toEqual(
      ['bee', 'dolphin', 'duck', 'fish', 'hedgehog', 'llama', 'monkeys', 'sheep', 'snake', 'turtles'].sort(),
    )
  })

  it("each one's closingBeat is a single beat whose art is its own animal and whose line is its own closing, verbatim, with no figure override", () => {
    for (const adventure of animalAdventures) {
      expect(adventure.closingBeat, adventure.id).toHaveLength(1)
      const [beat] = adventure.closingBeat!
      expect(beat.line, adventure.id).toBe(adventure.closing)
      expect(beat.art, adventure.id).toBe(ZOO_ANIMAL_ART[adventure.animal!])
      expect(beat.figure, adventure.id).toBeUndefined()
    }
  })
})

// T8's other closing (docs/18 §4.7 item 1): `night` recovers no animal, so
// its own beat repeats `closing`. [T25, `docs/19` §3.2] The beat's own art
// moved from the generic flashlight (`night.icon`) to the curled erizo
// (`HEDGEHOG_ART.curled`, `night4`'s own reveal-grid find) — the closing now
// names what was actually found, so it and `hedgehog`'s own intro read as
// ONE story instead of two unrelated beats.
describe("night's own animal-less closing (T8; T25 re-points its art at the erizo)", () => {
  const night = ADVENTURES.find((a) => a.id === 'night')!

  it('is a single beat: closing verbatim, the curled erizo, no figure override', () => {
    expect(night.closingBeat).toHaveLength(1)
    const [beat] = night.closingBeat!
    expect(beat.line).toBe(night.closing)
    expect(beat.art).toBe(HEDGEHOG_ART.curled)
    expect(beat.figure).toBeUndefined()
  })

  it('no longer shares its art with the flashlight icon (T25 supersedes the old shared-art assertion)', () => {
    const [beat] = night.closingBeat!
    expect(beat.art).not.toBe(night.icon)
    expect(beat.art).not.toBe(SECTOR_ADVENTURE_ART.flashlight)
  })

  it("carries its own deduction gate, closed by night-rastro (T25, docs/19 §2.3; T44 moved it from night3)", () => {
    expect(night.deduction).toEqual({ after: 'night-rastro', caseId: 'night' })
  })
})

describe('mapBubble', () => {
  it('reads as the onward phrase when no records are filed', () => {
    expect(mapBubble(estanque, {})).toEqual({
      art: ZOO_OCTOPUS_PRINT_ART,
      label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
    })
  })

  it('closes with the duck art and line once duck-trail4 is filed', () => {
    expect(mapBubble(estanque, filed('duck-trail4'))).toEqual({
      art: ZOO_ANIMAL_ART.pato,
      label: '¡Encontramos al pato! Ya está en su laguna.',
    })
  })

  it('stays onward for a sector with no adventure row', () => {
    const bosque = SECTORS.find((s) => s.id === 'bosque')!
    expect(mapBubble(bosque, filed('duck-trail4'))).toEqual({
      art: ZOO_OCTOPUS_PRINT_ART,
      label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
    })
  })

  // The defect fix (design.md §4.2): `montañas` carries TWO adventures, so
  // the phrase must track the MOST RECENTLY recovered one, not the first
  // match `ADVENTURES.find` would have kept returning forever.
  it('reads as the onward phrase for montañas while neither adventure is recovered', () => {
    expect(mapBubble(montanas, {})).toEqual({
      art: ZOO_OCTOPUS_PRINT_ART,
      label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
    })
  })

  it("closes with the sheep's own line once sheep-hill4 is filed and llama-peak4 is not", () => {
    expect(mapBubble(montanas, filed('sheep-hill4'))).toEqual({
      art: ZOO_ANIMAL_ART.oveja,
      label: '¡Juntamos las ovejas! Ya están en su ladera.',
    })
  })

  it("closes with the LLAMA's own line, not the sheep's, once both are filed", () => {
    expect(mapBubble(montanas, filed('sheep-hill4', 'llama-peak4'))).toEqual({
      art: ZOO_ANIMAL_ART.llama,
      label: '¡Encontramos a la llama! Ya está en la cumbre.',
    })
  })

  // zoo-map spec "Animal-less Adventures Are Excluded From the Animal-Keyed
  // Closing Phrase": `entrada`/`nocturna` carry no `ZooAnimal` entries at
  // all, so filing their own last level must never resolve the animal-
  // placement branch — the onward phrase stays exactly what it was.
  it('filing sand4 does not change entrada\'s bubble phrase', () => {
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    expect(mapBubble(entrada, filed('sand4'))).toEqual({
      art: ZOO_OCTOPUS_PRINT_ART,
      label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
    })
  })

  it('filing night4 does not change nocturna\'s bubble phrase', () => {
    const nocturna = SECTORS.find((s) => s.id === 'nocturna')!
    expect(mapBubble(nocturna, filed('night4'))).toEqual({
      art: ZOO_OCTOPUS_PRINT_ART,
      label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
    })
  })

  it("closes with the DOLPHIN's own line, not the duck's, once dolphin4 (and duck-trail4) are filed (this change's §8)", () => {
    expect(mapBubble(estanque, filed('duck-trail4', 'dolphin4'))).toEqual({
      art: ZOO_ANIMAL_ART.delfin,
      label: '¡Pasamos entre los delfines! Ya están tranquilos en el estanque.',
    })
  })

  // The fish's own accepted gap (see the `fish` row's own comment,
  // `adventures.ts`): its animal stands in `entrada`, not `estanque` where
  // its four garland levels actually play, so neither sector's fallback
  // bubble can ever announce it — filing every one of its levels changes
  // NEITHER bubble, unlike every other animal this describe block covers.
  it("filing the whole fish adventure changes neither estanque's nor entrada's fallback bubble (promised-animals P2)", () => {
    expect(
      mapBubble(estanque, filed('duck-trail4', 'f2-guirnalda', 'f2-agua2', 'f2-agua3', 'f2-agua4')),
    ).toEqual({
      art: ZOO_ANIMAL_ART.pato,
      label: '¡Encontramos al pato! Ya está en su laguna.',
    })
    const entrada = SECTORS.find((s) => s.id === 'entrada')!
    expect(mapBubble(entrada, filed('f2-agua4'))).toEqual({
      art: ZOO_OCTOPUS_PRINT_ART,
      label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
    })
  })

  // T8 (docs/18 §4.7 item 1, D27/D28): once a journey step exists
  // (`isSpotlightTarget` true), the bubble is ALWAYS onward — the rescue
  // itself is now told by the closing screen, so repeating it here would be
  // "stale news" (the exact defect T4's own browser QA found: after the
  // bee, with the spotlight back on the estanque for its medusa block, the
  // bubble still announced the long-ago duck).
  describe('isSpotlightTarget (T8): always onward while there is a journey step ahead', () => {
    it('records after the bee → onward for the estanque, not the duck rescue from long ago', () => {
      expect(mapBubble(estanque, filed('duck-trail4'), true)).toEqual(ONWARD_FOR_TEST)
    })

    it("records after the sheep → onward for montañas — the sheep's own rescue was already told by its closing", () => {
      expect(mapBubble(montanas, filed('sheep-hill4'), true)).toEqual(ONWARD_FOR_TEST)
    })

    it("even the LLAMA's own just-recovered line stays onward while isSpotlightTarget is true", () => {
      expect(mapBubble(montanas, filed('sheep-hill4', 'llama-peak4'), true)).toEqual(ONWARD_FOR_TEST)
    })

    it('omitting the third argument keeps the pre-T8 fallback behaviour (default false)', () => {
      expect(mapBubble(estanque, filed('duck-trail4'))).toEqual({
        art: ZOO_ANIMAL_ART.pato,
        label: '¡Encontramos al pato! Ya está en su laguna.',
      })
    })
  })
})

describe('the dolphin adventure (this change, design.md §8)', () => {
  const dolphin = ADVENTURES.find((a) => a.id === 'dolphin')!

  it('declares animal:"delfin" and its own one-beat rescue closing (T8)', () => {
    expect(dolphin.animal).toBe('delfin')
    expect(dolphin.closingBeat).toEqual([{ line: dolphin.closing, art: ZOO_ANIMAL_ART.delfin }])
  })

  // [T26, `docs/19` §2.3 recipe B: "el lugar ya dice quién es"] Unlike the
  // duck/night/fish rows, the dolphin never detours into a deduction — the
  // whole family is a straight collect-along-the-path, `docs/19` §3's own
  // "cada delfín que pasás se suma".
  it('carries no deduction gate (recipe B)', () => {
    expect(dolphin.deduction).toBeUndefined()
  })

  it('carries the four dolphin levels, in order, in the estanque sector', () => {
    expect(dolphin.levelIds).toEqual(['dolphin1', 'dolphin2', 'dolphin3', 'dolphin4'])
    expect(dolphin.sector).toBe('estanque')
  })
})

describe('the hedgehog adventure (radial-spines, design.md §8.2)', () => {
  const hedgehog = ADVENTURES.find((a) => a.id === 'hedgehog')!

  it('declares animal:"erizo" and its own one-beat rescue closing (T8)', () => {
    expect(hedgehog.animal).toBe('erizo')
    expect(hedgehog.closingBeat).toEqual([{ line: hedgehog.closing, art: ZOO_ANIMAL_ART.erizo }])
  })

  it('carries the four hedgehog levels, in order, in the nocturna sector', () => {
    expect(hedgehog.levelIds).toEqual(['hedgehog1', 'hedgehog2', 'hedgehog3', 'hedgehog4'])
    expect(hedgehog.sector).toBe('nocturna')
  })

  it('closes with the HEDGEHOG\'s own line, not night\'s, once hedgehog4 is filed', () => {
    const nocturna = SECTORS.find((s) => s.id === 'nocturna')!
    expect(mapBubble(nocturna, filed('hedgehog4'))).toEqual({
      art: ZOO_ANIMAL_ART.erizo,
      label: '¡El erizo tiene todas sus espinas!',
    })
  })
})

describe('bubblePlacement (adventure-flow-and-map-guidance T4, D4/D7: never over the target, always on-screen)', () => {
  const hits = SECTORS.filter((s) => s.hit).map((s) => s.hit!)

  it('for every sector hit, the chosen box is fully inside the 1000x600 stage and does not intersect that hit', () => {
    for (const hit of hits) {
      const { anchor, ...box } = bubblePlacement(hit)
      expect(box.x, JSON.stringify(hit)).toBeGreaterThanOrEqual(0)
      expect(box.y, JSON.stringify(hit)).toBeGreaterThanOrEqual(0)
      expect(box.x + box.w, JSON.stringify(hit)).toBeLessThanOrEqual(1000)
      expect(box.y + box.h, JSON.stringify(hit)).toBeLessThanOrEqual(600)
      const overlapX = Math.min(box.x + box.w, hit.x + hit.w) - Math.max(box.x, hit.x)
      const overlapY = Math.min(box.y + box.h, hit.y + hit.h) - Math.max(box.y, hit.y)
      expect(Math.max(0, overlapX) * Math.max(0, overlapY), anchor).toBe(0)
    }
  })

  it('picks one of the four documented anchors, never a fifth', () => {
    for (const hit of hits) {
      expect(['above-left', 'above-right', 'below-left', 'below-right']).toContain(
        bubblePlacement(hit).anchor,
      )
    }
  })

  it('different targets can resolve to different anchors — the placement genuinely reacts to the target', () => {
    const anchors = new Set(hits.map((hit) => bubblePlacement(hit).anchor))
    expect(anchors.size).toBeGreaterThan(1)
  })

  it('a target reaching every quadrant still resolves to a real box (smallest-overlap fallback, never undefined)', () => {
    // A hit spanning the whole stage — the pathological case where all four
    // anchors intersect it, which `bubblePlacement`'s own `reduce` fallback
    // exists for.
    const wholeStage = { x: 0, y: 0, w: 1000, h: 600 }
    const placed = bubblePlacement(wholeStage)
    expect(['above-left', 'above-right', 'below-left', 'below-right']).toContain(placed.anchor)
    expect(placed.w).toBeGreaterThan(0)
    expect(placed.h).toBeGreaterThan(0)
  })

  it('the box is sized from ZOO_SPEECH_BUBBLE_ART\'s own aspect ratio at ~24% of the stage width', () => {
    const placed = bubblePlacement(hits[0])
    expect(placed.w).toBe(240)
    expect(placed.h).toBeCloseTo((240 * 372) / 488, 6)
  })

  it('T32 (N1): a zero-length avoid list is byte-identical to the pre-T32 signature', () => {
    for (const hit of hits) {
      expect(bubblePlacement(hit, [])).toEqual(bubblePlacement(hit))
    }
  })

  it('T32 (N1): also dodges an `avoid` box even when it does not intersect `targetHit` — a rescued animal from ANOTHER sector, e.g. the duck while the spotlight is on the bosque', () => {
    const bosque = hits.find((h) => h === SECTORS.find((s) => s.id === 'bosque')!.hit)!
    // The above-left anchor (bosque's own first clear pick with no avoid list)
    // would land right on this animal box — chosen so the test actually
    // exercises the new branch rather than passing by coincidence.
    const withoutAvoid = bubblePlacement(bosque)
    const duckLikeBox = { x: withoutAvoid.x + 5, y: withoutAvoid.y + 5, w: 10, h: 10 }
    const placed = bubblePlacement(bosque, [duckLikeBox])
    const overlapX = Math.min(placed.x + placed.w, duckLikeBox.x + duckLikeBox.w) - Math.max(placed.x, duckLikeBox.x)
    const overlapY = Math.min(placed.y + placed.h, duckLikeBox.y + duckLikeBox.h) - Math.max(placed.y, duckLikeBox.y)
    expect(Math.max(0, overlapX) * Math.max(0, overlapY)).toBe(0)
    expect(placed.anchor).not.toBe(withoutAvoid.anchor)
  })

  it('T32 (N1): still resolves to a real box when every anchor overlaps either the target or an avoid box (smallest-total-overlap fallback)', () => {
    const wholeStage = { x: 0, y: 0, w: 1000, h: 600 }
    const placed = bubblePlacement(wholeStage, [{ x: 0, y: 0, w: 1000, h: 600 }])
    expect(['above-left', 'above-right', 'below-left', 'below-right']).toContain(placed.anchor)
    expect(placed.w).toBeGreaterThan(0)
    expect(placed.h).toBeGreaterThan(0)
  })
})

// The story's own ending condition (promised-animals task B, docs/18 §4
// "cumplir la promesa del prólogo"). `allLevelIds` is derived from
// `ADVENTURES` itself, never a second hardcoded id list — the exact
// discipline `everyAdventureFiled`'s own header requires of ITSELF, restated
// here so this suite cannot silently drift from the registry either.
describe('everyAdventureFiled (promised-animals task B: the story\'s ending)', () => {
  const allLevelIds = ADVENTURES.flatMap((a) => a.levelIds)

  it('is false with no records at all', () => {
    expect(everyAdventureFiled({})).toBe(false)
  })

  it('is true once every adventure\'s every level is filed — the entrance cleanups and `night` included, not just the animal rescues', () => {
    expect(everyAdventureFiled(filed(...allLevelIds))).toBe(true)
  })

  it('is false when a single level anywhere is still missing, however deep in the registry', () => {
    // The LAST level of the LAST row: the hardest single omission to notice
    // by accident, since every earlier row is already complete.
    const lastLevel = ADVENTURES[ADVENTURES.length - 1].levelIds.at(-1)!
    const almostEverything = allLevelIds.filter((id) => id !== lastLevel)
    expect(everyAdventureFiled(filed(...almostEverything))).toBe(false)
  })

  it('is false when only the FIRST level of one row is missing, even with every other row (including the rest of that same row) filed', () => {
    const firstAdventure = ADVENTURES[0]
    const withoutItsIntro = allLevelIds.filter((id) => id !== firstAdventure.levelIds[0])
    expect(everyAdventureFiled(filed(...withoutItsIntro))).toBe(false)
  })
})

// [T25, `odd/tasks/prewriting-stage-completion.md`] `isRescued` generalises
// `everyAdventureFiled`'s own per-row test to one animal — what
// `detective/cases.ts`'s night case uses (via `screen/GameScreen.tsx`) to
// discard an option only once the child has genuinely met it.
describe('isRescued (docs/19 §2.3/§3.2: the night case discards only what the child has really met)', () => {
  const duckLevels = ADVENTURES.find((a) => a.animal === 'pato')!.levelIds
  const sheepLevels = ADVENTURES.find((a) => a.animal === 'oveja')!.levelIds

  it('is false for an animal no ADVENTURES row recovers', () => {
    expect(isRescued({}, 'vaca')).toBe(false)
    expect(isRescued(filed(...duckLevels, ...sheepLevels), 'gato')).toBe(false)
  })

  it('is false with no records at all', () => {
    expect(isRescued({}, 'pato')).toBe(false)
  })

  it('is false until EVERY level of that animal\'s own row is filed', () => {
    expect(isRescued(filed(...duckLevels.slice(0, -1)), 'pato')).toBe(false)
  })

  it('is true once every level of that animal\'s own row is filed', () => {
    expect(isRescued(filed(...duckLevels), 'pato')).toBe(true)
  })

  it('is unaffected by an UNRELATED row being filed or not', () => {
    expect(isRescued(filed(...duckLevels), 'oveja')).toBe(false)
    expect(isRescued(filed(...duckLevels, ...sheepLevels), 'oveja')).toBe(true)
  })
})

describe('finaleBubblePlacement (promised-animals task B: "covers least" with no spotlight target)', () => {
  it('resolves to a real, fully on-stage box — the four-anchor algorithm never left undefined merely because there is nothing to avoid', () => {
    const { anchor, ...box } = finaleBubblePlacement()
    expect(['above-left', 'above-right', 'below-left', 'below-right']).toContain(anchor)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.w).toBeLessThanOrEqual(1000)
    expect(box.y + box.h).toBeLessThanOrEqual(600)
  })

  it('picks the same anchor `bubblePlacement` already prefers when nothing needs avoiding — the pre-spotlight default, above-left', () => {
    // A zero-area target overlaps nothing anywhere on the stage (by
    // definition), so `bubblePlacement`'s own `clear` branch is what
    // resolves this — the FIRST anchor tried that still fits, never a
    // hand-picked one. Asserted here by reproducing that exact call, so a
    // future reordering of `BUBBLE_ANCHORS` changes this expectation too
    // instead of silently drifting from it.
    expect(finaleBubblePlacement()).toEqual(
      bubblePlacement({ x: PLAZA_CENTRE.x, y: PLAZA_CENTRE.y, w: 0, h: 0 }),
    )
    expect(finaleBubblePlacement().anchor).toBe('above-left')
  })

  it('is sized exactly like every other bubble box — the finale is not a special size', () => {
    const placed = finaleBubblePlacement()
    expect(placed.w).toBe(240)
    expect(placed.h).toBeCloseTo((240 * 372) / 488, 6)
  })
})

describe('finaleBubblePlacement with the animals standing (docs/18 §7 N1)', () => {
  it('takes the corner that covers the least of them', () => {
    const animals = [
      { x: 175, y: 360, w: 50, h: 48 },
      { x: 180, y: 90, w: 50, h: 48 },
    ]
    const overlap = (box: { x: number; y: number; w: number; h: number }) =>
      animals.reduce((sum, o) => sum + Math.max(0, Math.min(box.x + box.w, o.x + o.w) - Math.max(box.x, o.x)) * Math.max(0, Math.min(box.y + box.h, o.y + o.h) - Math.max(box.y, o.y)), 0)
    const placed = finaleBubblePlacement(animals)
    expect(overlap(placed)).toBeLessThanOrEqual(overlap(finaleBubblePlacement()))
    expect(overlap(placed)).toBe(0)
  })
})

describe('finishedZooBubble: the last line, on the finished zoo', () => {
  const everything = filed(...ADVENTURES.flatMap((a) => a.levelIds))
  const animals = SECTORS.flatMap((s) => animalPlacements(s, everything)).map((p) => ({ x: p.box.x, y: p.box.y, w: p.box.width, h: p.box.height }))
  const entrance = SECTORS.find((s) => s.id === 'entrada')!.hit!

  it('covers no animal and stays on the stage', () => {
    expect(animals.length).toBe(10)
    const box = finishedZooBubble(animals)
    for (const animal of animals) {
      expect(Math.max(0, Math.min(box.x + box.w, animal.x + animal.w) - Math.max(box.x, animal.x)) * Math.max(0, Math.min(box.y + box.h, animal.y + animal.h) - Math.max(box.y, animal.y))).toBe(0)
    }
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y + box.h).toBeLessThanOrEqual(600)
  })

  it('stays off the entrance pens at any screen shape: it is authored in stage units', () => {
    const box = finishedZooBubble(animals)
    expect(box.y + box.h).toBeLessThanOrEqual(entrance.y)
  })

  it('gives way to the old corners if someone ever stands there', () => {
    expect(finishedZooBubble([{ x: 300, y: 300, w: 40, h: 40 }]).anchor).not.toBe('below-left')
  })
})

describe('the three empty rooms before the footprints (video findings T6)', () => {
  const rooms = ['peces', 'tortugas', 'monos'].map((id) => ADVENTURES.find((a) => a.id === id)!)

  it('close with exactly one short screen each, none repeating another', () => {
    for (const room of rooms) expect(room.closingBeat, room.id).toHaveLength(1)
    const lines = rooms.map((room) => room.closingBeat![0].line)
    expect(new Set(lines).size).toBe(3)
    for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(65)
  })

  it('build up: the last one points at the odd thing on the sendero, which is where the footprints are', () => {
    expect(rooms[2].closingBeat![0].line).toMatch(/sendero/)
    expect(rooms[2].closingBeat![0].line).toMatch(/raro/)
    expect(rooms[0].closingBeat![0].line).not.toMatch(/sendero|raro/)
    expect(rooms[1].closingBeat![0].line).toMatch(/tampoco/)
  })
})

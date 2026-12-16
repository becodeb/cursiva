// The case registry's own structural guarantees (design.md §9 "Structural
// tests the registry replaces"; detective-mode spec "Case Registry Data
// Shape"). Pure data assertions, no DOM — iterating `DETECTIVE_CASES` rather
// than hand-picking one case, so a future third case is checked for free.
import { describe, expect, it } from 'vitest'
import { ANIMAL_SILHOUETTE_ART, CAT_FUR_SAMPLE_ART, CLUE_ART, SIGN_ART } from './assets'
import { deductionHint, initialDeductionState, pickAnimal, solvesCase } from '../screen/Deduction'
import { getLevel } from '../levels/catalog'
import {
  DETECTIVE_CASES,
  lineupOrder,
  clueKindsOf,
  nightCaseOptions,
  resolveCase,
  resolveMonkeysCase,
  resolveNightDiscards,
} from './cases'

describe("every case's culprit is among its own options and is ruled out by nothing", () => {
  for (const kase of DETECTIVE_CASES) {
    it(`${kase.id}: culprit is the only option absent from ruledOutBy or rescuedDistractors`, () => {
      expect(kase.options).toContain(kase.culprit)
      // [T25] `rescuedDistractors` exempts a distractor ruled out by
      // already being rescued (no clue behind that dismissal) from needing
      // a `ruledOutBy` verdict too — see that field's own header.
      // [T45] A `comparison` case rules its distractors out by the sample
      // picture itself, never by a second clue kind.
      const rescued = new Set([...(kase.rescuedDistractors ?? []), ...(kase.form === 'comparison' ? kase.options.filter((a) => a !== kase.culprit) : [])])
      const unruled = kase.options.filter(
        (animal) => !(animal in kase.ruledOutBy) && !rescued.has(animal),
      )
      expect(unruled).toEqual([kase.culprit])
    })
  }
})

describe('every case rules out every non-culprit, non-rescued option, by pairwise DISTINCT clue kinds', () => {
  for (const kase of DETECTIVE_CASES) {
    it(`${kase.id}: distractors are ruled out by distinct kinds`, () => {
      const rescued = new Set([...(kase.rescuedDistractors ?? []), ...(kase.form === 'comparison' ? kase.options : [])])
      const distractors = kase.options.filter(
        (animal) => animal !== kase.culprit && !rescued.has(animal),
      )
      for (const animal of distractors) {
        expect(kase.ruledOutBy[animal], `${animal} has no verdict in ${kase.id}`).toBeDefined()
      }
      const verdicts = distractors.map((animal) => kase.ruledOutBy[animal])
      expect(new Set(verdicts).size, `${kase.id}: two distractors share a verdict`).toBe(
        verdicts.length,
      )
    })
  }
})

describe('no clue kind rules out more than one animal within a case', () => {
  for (const kase of DETECTIVE_CASES) {
    it(`${kase.id}: ruledOutBy values are pairwise distinct`, () => {
      const values = Object.values(kase.ruledOutBy)
      expect(new Set(values).size).toBe(values.length)
    })
  }
})

describe("every clue kind a case rules out is one its own trails actually carry", () => {
  for (const kase of DETECTIVE_CASES) {
    it(`${kase.id}: ruledOutBy values ⊆ clueKindsOf(kase)`, () => {
      const carried = new Set(clueKindsOf(kase))
      for (const kind of Object.values(kase.ruledOutBy)) {
        expect(carried.has(kind!), `${kind} is not among ${kase.id}'s own clues`).toBe(true)
      }
    })
  }
})

describe('webfoot and breadcrumb rule nobody out', () => {
  it('neither kind appears as a value in any case\'s ruledOutBy', () => {
    for (const kase of DETECTIVE_CASES) {
      const values = Object.values(kase.ruledOutBy)
      expect(values).not.toContain('webfoot')
      expect(values).not.toContain('breadcrumb')
    }
  })
})

// [T25, `odd/tasks/prewriting-stage-completion.md`] The night case's own
// discard slots, computed from progress rather than hardcoded (`docs/19`
// §2.3/§3.2: "¿El pato? No: el pato ya está en su laguna" — but only once
// the child has genuinely met the pato). `isRescued` here is a bare fake
// predicate, never `zoo/adventures.ts`'s real one: `resolveNightDiscards`
// is deliberately zoo-independent (its own header), so it is exercised the
// same way here.
const rescuedOnly = (rescued: readonly string[]) => (animal: string) => rescued.includes(animal)
const nightCase = DETECTIVE_CASES.find((k) => k.id === 'night')!

describe('resolveNightDiscards (docs/19 §2.3/§3.2: progress-computed, never a fixed guess)', () => {
  it('the ordinary path: both pato and oveja rescued picks exactly them, in priority order', () => {
    expect(resolveNightDiscards(rescuedOnly(['pato', 'oveja', 'llama']))).toEqual(['pato', 'oveja'])
  })

  it('skips an unrescued preferred candidate for the next one in priority order', () => {
    expect(resolveNightDiscards(rescuedOnly(['oveja', 'llama']))).toEqual(['oveja', 'llama'])
    expect(resolveNightDiscards(rescuedOnly(['llama']))).toEqual(['llama', 'vaca'])
  })

  it('falls back to vaca/gato — a plausible distractor — when nothing else is rescued yet', () => {
    expect(resolveNightDiscards(rescuedOnly([]))).toEqual(['vaca', 'gato'])
  })

  it('always returns two DISTINCT animals, for every subset of rescued candidates', () => {
    const candidates = ['pato', 'oveja', 'llama']
    // Every subset of the three real candidates (2^3 = 8), including empty.
    for (let mask = 0; mask < 8; mask++) {
      const rescued = candidates.filter((_, i) => (mask & (1 << i)) !== 0)
      const [a, b] = resolveNightDiscards(rescuedOnly(rescued))
      expect(a, `mask ${mask}`).not.toBe(b)
    }
  })
})

// [T26, `odd/tasks/prewriting-stage-completion.md`, `docs/19` §2.3's THIRD
// form of deducing: "los carteles de los recintos vacíos del prólogo"]
const fishCase = DETECTIVE_CASES.find((k) => k.id === 'fish')!

describe('the fish case (T26): the lineup is enclosure SIGNS, not animal silhouettes', () => {
  it('culprit is pez; tortuga/mono are exempted via rescuedDistractors, not ruledOutBy (no clue backs either dismissal)', () => {
    expect(fishCase.culprit).toBe('pez')
    expect(fishCase.options).toEqual(['pez', 'tortuga', 'mono'])
    expect(fishCase.ruledOutBy).toEqual({})
    expect(fishCase.rescuedDistractors).toEqual(['tortuga', 'mono'])
  })

  it('every non-culprit option has a hint, same invariant every other case satisfies', () => {
    for (const animal of fishCase.options) {
      if (animal === fishCase.culprit) continue
      expect(fishCase.hint[animal], animal).toBeDefined()
    }
  })

  it('optionArt overrides every option with its own enclosure sign — never an animal silhouette', () => {
    expect(fishCase.optionArt?.pez).toBe(SIGN_ART.fish)
    expect(fishCase.optionArt?.tortuga).toBe(SIGN_ART.turtles)
    expect(fishCase.optionArt?.mono).toBe(SIGN_ART.monkeys)
  })

  it('trailIds names only the case\'s own pistas levels (three since T44), not the collect levels past the deduction', () => {
    expect(fishCase.trailIds).toEqual(['f2-guirnalda', 'f2-agua2', 'f2-buceo'])
  })

  it('clueKindsOf derives three distinct clue kinds (bubble, scale, seaweed) from the pistas trails (optionArt does not touch clueArt)', () => {
    expect(fishCase.clueArt).toBeUndefined()
    expect(clueKindsOf(fishCase)).toEqual(['bubble', 'scale', 'seaweed'])
  })
})

// T40 (`odd/tasks/prewriting-stage-completion.md`, author's play-test: "Las
// pistas del pato quiero que haya una por nivel"). The duck's four clues come
// from four pistas levels, one kind each, instead of T29's two levels with
// two alternating kinds apiece; `ruledOutBy` (the actual deduction logic)
// stays exactly as it was.
describe('duck case: four clues, one per pistas level (T40)', () => {
  const duckCase = DETECTIVE_CASES.find((k) => k.id === 'duck')!

  it('names four pistas levels, in play order', () => {
    expect(duckCase.trailIds).toEqual(['duck-trail1', 'duck-trail5', 'duck-trail2', 'duck-trail6'])
  })

  it('clueKindsOf derives one kind per level: puddle, seeds, duckFeather, webfoot', () => {
    expect(clueKindsOf(duckCase)).toEqual(['puddle', 'seeds', 'duckFeather', 'webfoot'])
  })

  it('each pistas level authors exactly one clue kind (no second kind hides on the trail)', () => {
    for (const id of duckCase.trailIds) {
      // [T44] `at` says WHERE the marks go (duck-trail1's puddles at the
      // bridges' feet), never a second kind.
      expect(Object.keys(getLevel(id).clue ?? {}).filter((k) => k !== 'at').sort(), id).toEqual(['kind', 'spacing'])
    }
  })

  it('ruledOutBy is untouched: still exactly the two RULING kinds, never seeds or webfoot', () => {
    expect(duckCase.ruledOutBy).toEqual({ vaca: 'duckFeather', gato: 'puddle' })
    expect(Object.values(duckCase.ruledOutBy)).not.toContain('seeds')
    expect(Object.values(duckCase.ruledOutBy)).not.toContain('webfoot')
  })
})

describe('nightCaseOptions/resolveCase (the live lineup Deduction.tsx actually renders)', () => {
  it('always leads with the erizo, the culprit, regardless of progress', () => {
    expect(nightCaseOptions(rescuedOnly([]))[0]).toBe('erizo')
    expect(nightCaseOptions(rescuedOnly(['pato', 'oveja', 'llama']))[0]).toBe('erizo')
  })

  it('resolveCase only swaps options for the night case; every other case is untouched', () => {
    const duck = DETECTIVE_CASES.find((k) => k.id === 'duck')!
    expect(resolveCase(duck, rescuedOnly([]))).toBe(duck)
    const resolved = resolveCase(nightCase, rescuedOnly(['pato', 'oveja']))
    expect(resolved.options).toEqual(['erizo', 'pato', 'oveja'])
    // Everything but `options` is untouched — same culprit, hint, clueArt.
    expect(resolved.culprit).toBe(nightCase.culprit)
    expect(resolved.hint).toBe(nightCase.hint)
  })

  it('a fallback-resolved lineup still names only animals the case has a hint for', () => {
    const resolved = resolveCase(nightCase, rescuedOnly([]))
    for (const animal of resolved.options) {
      if (animal === nightCase.culprit) continue
      expect(nightCase.hint[animal], `no hint for a resolved discard: ${animal}`).toBeDefined()
    }
  })

  it('a fallback-resolved lineup still names only animals with a silhouette (Deduction.tsx would throw otherwise)', () => {
    const resolved = resolveCase(nightCase, rescuedOnly([]))
    for (const animal of resolved.options) {
      expect(ANIMAL_SILHOUETTE_ART[animal], `no silhouette for a resolved option: ${animal}`).toBeDefined()
    }
  })
})

// [T27, `odd/tasks/prewriting-stage-completion.md`, `docs/19` §2.3/§3 monos
// row] The `monkeys` case: culprit `mono` (a `PLACEHOLDER_ZOO_ANIMALS`
// entry, so `Deduction.tsx` branches around calling `silhouetteArtFor` for
// it — never checked here the way the night sweep above checks every
// resolved option has a REAL silhouette), two FIXED distractors (erizo,
// abeja — never swapped for a different animal, unlike night's priority
// list), and a progress-resolved FRAMING for each: "ya rescatado" once
// genuinely met, a real clue-based verdict otherwise.
const monkeysCase = DETECTIVE_CASES.find((k) => k.id === 'monkeys')!

describe('the monkeys case (docs/19 §2.3/§3 monos row)', () => {
  it('culprit is mono, options are exactly [mono, erizo, abeja], answer closes the case', () => {
    expect(monkeysCase.culprit).toBe('mono')
    expect(monkeysCase.options).toEqual(['mono', 'erizo', 'abeja'])
  })

  it('the static entry names the ordinary "ya rescatado" hint for both distractors', () => {
    expect(monkeysCase.hint.erizo).toMatch(/ya lo encontramos/)
    expect(monkeysCase.hint.abeja).toMatch(/ya volvió a su panal/)
  })

  it('carries exactly the clue kinds its pistas levels author, pairwise distinct (T44: + the peel)', () => {
    expect(clueKindsOf(monkeysCase)).toEqual(['handprint', 'banana', 'bananaPeel'])
  })
})

describe('resolveMonkeysCase / resolveCase (the live framing Deduction.tsx actually renders)', () => {
  it('options never change with progress — only night ever swaps who appears', () => {
    expect(resolveMonkeysCase(monkeysCase, rescuedOnly([])).options).toEqual(monkeysCase.options)
    expect(resolveMonkeysCase(monkeysCase, rescuedOnly(['erizo', 'abeja'])).options).toEqual(
      monkeysCase.options,
    )
  })

  it('the ordinary path (both already rescued): both distractors are "ya rescatado", no clue verdict needed', () => {
    const resolved = resolveMonkeysCase(monkeysCase, rescuedOnly(['erizo', 'abeja']))
    expect(resolved.rescuedDistractors).toEqual(['erizo', 'abeja'])
    expect(resolved.ruledOutBy).toEqual({})
    expect(resolved.hint.erizo).toBe(monkeysCase.hint.erizo)
    expect(resolved.hint.abeja).toBe(monkeysCase.hint.abeja)
  })

  it('a non-linear session that has rescued neither: both fall back to a real clue-based verdict', () => {
    const resolved = resolveMonkeysCase(monkeysCase, rescuedOnly([]))
    expect(resolved.rescuedDistractors).toEqual([])
    expect(resolved.ruledOutBy).toEqual({ erizo: 'banana', abeja: 'handprint' })
    expect(resolved.hint.erizo).toMatch(/no come bananas/)
    expect(resolved.hint.abeja).toMatch(/no tiene manos/)
  })

  it('mixed progress: only the unrescued one falls back, the other still reads "ya rescatado"', () => {
    const onlyErizo = resolveMonkeysCase(monkeysCase, rescuedOnly(['erizo']))
    expect(onlyErizo.rescuedDistractors).toEqual(['erizo'])
    expect(onlyErizo.ruledOutBy).toEqual({ abeja: 'handprint' })
    expect(onlyErizo.hint.erizo).toBe(monkeysCase.hint.erizo)
    expect(onlyErizo.hint.abeja).toMatch(/no tiene manos/)

    const onlyAbeja = resolveMonkeysCase(monkeysCase, rescuedOnly(['abeja']))
    expect(onlyAbeja.rescuedDistractors).toEqual(['abeja'])
    expect(onlyAbeja.ruledOutBy).toEqual({ erizo: 'banana' })
    expect(onlyAbeja.hint.abeja).toBe(monkeysCase.hint.abeja)
    expect(onlyAbeja.hint.erizo).toMatch(/no come bananas/)
  })

  it('every fallback verdict is one of this case\'s own carried clue kinds (cases.test.ts\'s generic invariant, restated for the resolved branch)', () => {
    const carried = new Set(clueKindsOf(monkeysCase))
    const resolved = resolveMonkeysCase(monkeysCase, rescuedOnly([]))
    for (const kind of Object.values(resolved.ruledOutBy)) {
      expect(carried.has(kind!), `${kind} is not among monkeys' own clues`).toBe(true)
    }
    // Pairwise distinct, the same "no clue kind rules out more than one
    // animal" invariant every static case's own ruledOutBy satisfies.
    const verdicts = Object.values(resolved.ruledOutBy)
    expect(new Set(verdicts).size).toBe(verdicts.length)
  })

  it('resolveCase routes id "monkeys" through resolveMonkeysCase; every other case stays untouched', () => {
    const duck = DETECTIVE_CASES.find((k) => k.id === 'duck')!
    expect(resolveCase(duck, rescuedOnly([]))).toBe(duck)
    const resolved = resolveCase(monkeysCase, rescuedOnly([]))
    expect(resolved).toEqual(resolveMonkeysCase(monkeysCase, rescuedOnly([])))
  })
})

// [T45, `docs/21` N5/N6] The two new cases.
const sheepCase = DETECTIVE_CASES.find((k) => k.id === 'sheep')!
const turtlesCase = DETECTIVE_CASES.find((k) => k.id === 'turtles')!

describe('the sheep case (T45): "¿De quién es esta lana?" — three samples to compare', () => {
  it('compares the wool it collected with a duck feather and cat fur', () => {
    expect(sheepCase.question).toBe('¿De quién es esta lana?')
    expect(sheepCase.form).toBe('comparison')
    expect(sheepCase.options).toEqual(['oveja', 'pato', 'gato'])
    expect(sheepCase.ruledOutBy).toEqual({})
    expect(clueKindsOf(sheepCase)).toEqual(['wool'])
    expect(sheepCase.optionArt?.oveja).toBe(CLUE_ART.wool.art.earned)
    expect(sheepCase.optionArt?.pato).toBe(CLUE_ART.duckFeather.art.earned)
    expect(sheepCase.optionArt?.gato).toBe(CAT_FUR_SAMPLE_ART)
    // The cat fur is a sample like the other two, not a silhouette of the cat:
    // the child compares textures, so the options must be comparable.
    expect(CAT_FUR_SAMPLE_ART.href).not.toBe(ANIMAL_SILHOUETTE_ART.gato?.href)
    expect(new Set(sheepCase.options.map((id) => sheepCase.optionArt?.[id]?.href)).size).toBe(3)
  })

  it('says what each wrong sample is, in the existing style', () => {
    expect(sheepCase.hint).toEqual({
      pato: 'Mmm, eso es una pluma de pato, no lana. ¡Probá con otro!',
      gato: 'Mmm, eso es pelo de gato, no lana. ¡Probá con otro!',
    })
    // Not progress-dependent: the same lines with or without a rescued duck.
    expect(resolveCase(sheepCase, rescuedOnly([]))).toBe(sheepCase)
  })
})

describe('the turtles case (T45): "¿De quién es esta huella?" — three prints to compare', () => {
  it('shows three prints, not silhouettes, and the culprit is the print the trail carries', () => {
    expect(turtlesCase.question).toBe('¿De quién es esta huella?')
    expect(turtlesCase.form).toBe('comparison')
    expect(turtlesCase.options).toEqual(['tortuga', 'pato', 'gallina'])
    expect(clueKindsOf(turtlesCase)).toEqual(['turtlePrint'])
    expect(turtlesCase.optionArt?.tortuga).toBe(CLUE_ART.turtlePrint.art.earned)
    expect(turtlesCase.optionArt?.pato).toBe(CLUE_ART.webfoot.art.earned)
    expect(turtlesCase.optionArt?.gallina).toBe(CLUE_ART.footprint.art.earned)
  })

  it('never shows the same picture twice in the lineup', () => {
    const hrefs = turtlesCase.options.map((id) => turtlesCase.optionArt?.[id]?.href)
    expect(new Set(hrefs).size).toBe(3)
  })

  it('every wrong print has its own reason', () => {
    expect(turtlesCase.hint.pato).toMatch(/pato/)
    expect(turtlesCase.hint.gallina).toMatch(/gallina/)
  })
})

describe('every case on the journey can be solved', () => {
  it('every wrong-pick line is warm and invites another try: no verdict on the child, no failure words', () => {
    const everyHint = [
      ...DETECTIVE_CASES.flatMap((kase) => Object.values(kase.hint)),
      ...Object.values(resolveMonkeysCase(monkeysCase, () => false).hint),
      ...Object.values(resolveMonkeysCase(monkeysCase, () => true).hint),
    ].filter((line): line is string => typeof line === 'string')
    expect(everyHint.length).toBeGreaterThan(12)
    for (const line of everyHint) {
      expect(line, line).toMatch(/¡Probá con otro!$/)
      expect(line, line).not.toMatch(/no fue|incorrect|mal\b|error|perdiste/i)
    }
  })

  it('picking the culprit closes it; any other pick only rules that option out, with a line', () => {
    for (const kase of DETECTIVE_CASES) {
      const live = resolveCase(kase, rescuedOnly(['pato', 'oveja', 'llama', 'erizo', 'abeja']))
      let state = initialDeductionState()
      for (const id of live.options) {
        if (id === live.culprit) continue
        state = pickAnimal(state, id, live.culprit)
        expect(state.closed, `${kase.id}: ${id}`).toBe(false)
        expect(deductionHint(live, state), `${kase.id}: ${id}`).toBe(live.hint[id])
      }
      expect(solvesCase(state, live.culprit, live.culprit), kase.id).toBe(true)
      expect(pickAnimal(state, live.culprit, live.culprit).closed, kase.id).toBe(true)
    }
  })

  it('opens with the case\'s own question, or the generic one', () => {
    expect(deductionHint(sheepCase, initialDeductionState())).toBe('¿De quién es esta lana?')
    expect(deductionHint(DETECTIVE_CASES[0], initialDeductionState())).toBe('¿Quién dejó todo esto?')
  })
})

// [T46] The card order must not give the answer away: every case lists its
// culprit first in `options`, so the screen shows a fixed, seeded
// permutation instead.
describe('lineupOrder (T46: the culprit is not always the first card)', () => {
  const JOURNEY_CASES = ['duck', 'sheep', 'night', 'fish', 'turtles', 'monkeys']
  const byId = (id: string) => DETECTIVE_CASES.find((k) => k.id === id)!

  it('is a permutation of the options, the same on every call', () => {
    for (const kase of DETECTIVE_CASES) {
      expect([...lineupOrder(kase)].sort()).toEqual([...kase.options].sort())
      expect(lineupOrder(kase)).toEqual(lineupOrder(kase))
    }
  })

  it('pins the culprit position per journey case: varied, first at most once, never the same twice in a row', () => {
    const positions = JOURNEY_CASES.map((id) => lineupOrder(byId(id)).indexOf(byId(id).culprit))
    expect(positions).toEqual([0, 1, 2, 1, 2, 1])
    expect(positions.filter((p) => p === 0).length).toBeLessThanOrEqual(1)
    expect(new Set(positions).size).toBe(3)
    for (let i = 1; i < positions.length; i++) expect(positions[i]).not.toBe(positions[i - 1])
  })

  it('keeps the night case\'s shape for any progress-resolved lineup', () => {
    const night = byId('night')
    for (const options of [nightCaseOptions(() => false), nightCaseOptions(() => true)]) {
      expect(lineupOrder({ ...night, options }).indexOf('erizo')).toBe(lineupOrder(night).indexOf('erizo'))
    }
  })
})

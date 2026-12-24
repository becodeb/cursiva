// The bridge to the letters as data (`docs/25` 4.2 to 4.6): every level must be
// playable by the stroke it asks for, and impossible with the stroke it exists to
// discourage. Simulated strokes; real children are still owed.
import { describe, expect, it } from 'vitest'
import { abruptTurnCount } from '../canvas/validation/fluency'
import { evaluateLevel } from '../game/evaluateLevel'
import { notebookHelpFor } from '../screen/notebookStep'
import { EVENT_RATES, reportAt, wobblyFiveYearOldLine, zigzagLine } from '../testing/childStrokes'
import { baseCharOf } from '../letters/anchors'
import { LETTER_REGISTRY } from '../letters/registry'
import { buildLevelTarget } from './buildLevel'
import { DEGRADED_LEVEL_IDS, LEVELS, getLevel } from './catalog'
import { adventureFor } from '../zoo/adventures'
import { JOURNEY } from '../zoo/journey'
import { BRIDGE_LEVELS, CHAPTER_LEVEL_IDS, DICTATION_LEVELS, LETTER_LEVELS, MODEL_GAP, RESTING_LEVEL_IDS, SIGNS, SIGN_LEVELS, WORDS, WORD_LEVELS, copyLayout, dictationId, finishingMarks, letterLevelIds, slotShift } from './notebookLevels'

const ALL = [...BRIDGE_LEVELS, ...LETTER_LEVELS, ...WORD_LEVELS, ...DICTATION_LEVELS]
/** Every letter the notebook teaches, in the order it teaches them. */
const TAUGHT = LETTER_LEVELS.filter((l) => l.notebook?.step === 'memory').map((l) => l.letters[0])
/** The steps of a chapter where the child writes, chapter after chapter. */
const STORY = Object.values(CHAPTER_LEVEL_IDS).flat()

describe('the notebook levels', () => {
  it('are all in the catalog, and none degraded', () => {
    for (const level of ALL) expect(LEVELS).toContain(level)
    for (const level of ALL) expect(DEGRADED_LEVEL_IDS).not.toContain(level.id)
  })

  it('never ask for more than a short sentence (`docs/25` 4.4)', () => {
    for (const level of ALL) expect(level.hint.length, level.id).toBeLessThanOrEqual(80)
  })

  it('every step of the sequence pins its own band, in order', () => {
    for (const char of TAUGHT) {
      const bands = letterLevelIds(char).map((id) => getLevel(id).guideBand)
      expect(bands).toEqual(['full', 'dotted', 'minimal', 'none'])
    }
  })

  it('the demonstration opens the first step and the morph comes before it', () => {
    for (const char of TAUGHT) {
      const first = getLevel(letterLevelIds(char)[0])
      expect(first.demo).toBe(true)
      expect(first.demoSeconds).toBeGreaterThanOrEqual(4)
      expect(first.notebook?.morph?.line).toBeTruthy()
    }
  })

  it('the model stands beside the writing on the copy step, clear of it', () => {
    for (const char of TAUGHT) {
      const copy = getLevel(letterLevelIds(char)[2])
      const target = buildLevelTarget(copy)
      const xs = target.polyline.map((p) => p.x)
      const dx = copy.notebook!.modelDx!
      expect(Math.max(...xs) - dx, char).toBeLessThan(Math.min(...xs) + 40)
      expect(Math.min(...xs) - dx, char).toBeGreaterThanOrEqual(0)
      expect(Math.max(...xs), char).toBeLessThanOrEqual(target.viewBoxWidth)
    }
  })

  it('leaves clear paper between the model and the start dot, for every letter', () => {
    // The dot is 22 wide on each side of the start, so with less than the model's gap the
    // model reads as the line the child has to carry on from (m used to leave 16).
    for (const char of TAUGHT) {
      const copy = getLevel(letterLevelIds(char)[2])
      const target = buildLevelTarget(copy)
      const xs = target.polyline.map((p) => p.x)
      const modelEnd = Math.max(...xs) - copy.notebook!.modelDx!
      expect(target.start!.x - modelEnd, char).toBeGreaterThanOrEqual(MODEL_GAP - 1)
    }
  })

  it('does not shrink the widest letter by more than a few percent to make that room', () => {
    // m, the widest, was on an 806-unit sheet before the gap; the sheet is what sets the size.
    expect(copyLayout(323).width).toBeLessThanOrEqual(806 * 1.05)
  })

  it('keeps the steps of a letter that share a page on one sheet size', () => {
    for (const char of TAUGHT) {
      const [trace, dotted, copy, memory] = letterLevelIds(char).map((id) => getLevel(id).view?.width)
      // The two steps written as a row of three share the long line; copy and memory the single page.
      expect(trace, char).toBe(dotted)
      expect(copy, char).toBe(memory)
      expect(trace, char).toBeGreaterThan(copy!)
    }
  })

  it('writes the calco and the punteado as a row of three, and nothing else', () => {
    for (const level of LETTER_LEVELS) {
      const step = level.notebook?.step
      const row = step === 'trace' || step === 'dotted'
      expect(level.notebook?.repeat, level.id).toBe(row ? 3 : undefined)
      if (row) {
        // Three slots side by side must fit the line: each slot is wider than its letter.
        const slot = level.notebook!.slotWidth!
        expect(slot * 3, level.id).toBeLessThanOrEqual(level.view!.width)
      }
    }
    for (const level of WORD_LEVELS) expect(level.notebook?.repeat, level.id).toBeUndefined()
  })

  it('moves the guide one slot along the line, left to right, centred as a whole', () => {
    expect(slotShift(0, 400)).toBe(-400)
    expect(slotShift(1, 400)).toBe(0)
    expect(slotShift(2, 400)).toBe(400)
  })

  it('puts two-letter words before the longer ones that use their letters', () => {
    const order = [...CHAPTER_LEVEL_IDS.u, ...CHAPTER_LEVEL_IDS.oa, ...CHAPTER_LEVEL_IDS.le]
    expect(order.indexOf('palabra-un')).toBe(CHAPTER_LEVEL_IDS.u.length - 1)
    expect(CHAPTER_LEVEL_IDS.oa.indexOf('palabra-no')).toBe(CHAPTER_LEVEL_IDS.oa.indexOf('palabra-mano') - 1)
    expect(CHAPTER_LEVEL_IDS.le.indexOf('palabra-la')).toBeLessThan(CHAPTER_LEVEL_IDS.le.indexOf('palabra-el'))
    expect(CHAPTER_LEVEL_IDS.le.indexOf('palabra-el')).toBeLessThan(CHAPTER_LEVEL_IDS.le.indexOf('palabra-ola'))
    for (const id of ['palabra-un', 'palabra-no', 'palabra-la', 'palabra-el']) {
      expect(getLevel(id).notebook?.step, id).toBe('word')
      expect(getLevel(id).letters, id).toHaveLength(2)
    }
  })

  it('offers the same help in a word as in a letter: it hangs on the notebook, not on the step', () => {
    for (const level of ALL.filter((l) => l.letters.length > 0)) expect(level.notebook, level.id).toBeDefined()
    for (const level of WORD_LEVELS) expect(level.notebook?.step, level.id).toBe('word')
    expect(notebookHelpFor(2)).toBe('show-again')
    expect(notebookHelpFor(4)).toBe('offer-continue')
  })

  it('keeps letters large: x-height stays well over the corridor at the widest sheet', () => {
    for (const level of ALL) {
      const target = buildLevelTarget(level)
      // A row of three letters is three pages wide on purpose; `tortuga` is the widest word.
      expect(target.viewBoxWidth, level.id).toBeLessThanOrEqual(level.notebook?.repeat ? 1560 : 1290)
      expect(target.corridorWidth, level.id).toBeGreaterThanOrEqual(46)
    }
  })

  it('a word uses only letters already practised by then, in journey order', () => {
    // An accented vowel is its plain letter with a mark; the ñ is a letter of its own.
    const taughtAt = (char: string): number => STORY.indexOf(letterLevelIds(char === 'ñ' ? char : baseCharOf(char))[3])
    for (const { id, word } of WORDS) {
      for (const char of word) {
        expect(taughtAt(char), `${word}: ${char}`).toBeGreaterThanOrEqual(0)
        expect(taughtAt(char), `${word}: ${char}`).toBeLessThan(STORY.indexOf(id))
      }
    }
    // A sign too, along the journey the child actually walks.
    const walked = JOURNEY.flatMap((entry) => [...(adventureFor(entry)?.levelIds ?? [entry])])
    for (const { id, word } of SIGNS) {
      for (const char of word) {
        const memory = letterLevelIds(char === 'ñ' ? char : baseCharOf(char))[3]
        expect(walked.indexOf(memory), `${word}: ${char}`).toBeGreaterThanOrEqual(0)
        expect(walked.indexOf(memory), `${word}: ${char}`).toBeLessThan(walked.indexOf(id))
      }
    }
  })

  it('a sign is a word written on the wooden board, with the keepsake kept under the word', () => {
    expect(SIGN_LEVELS.map((l) => l.id)).toEqual([
      'cartel-llama', 'cartel-mono', 'cartel-pato', 'cartel-tortuga', 'cartel-delfin', 'cartel-oveja',
      'cartel-abeja', 'cartel-vibora', 'cartel-erizo', 'cartel-pez', 'cartel-zoo',
    ])
    for (const level of SIGN_LEVELS) {
      expect(level.notebook?.step, level.id).toBe('word')
      expect(level.notebook?.surface, level.id).toBe('sign')
      expect(level.keepWriting, level.id).toBe(level.notebook?.text)
      expect(level.hint, level.id).toContain(level.notebook!.text)
    }
    // No other word is on a board.
    for (const level of WORD_LEVELS.filter((l) => !SIGN_LEVELS.includes(l))) expect(level.notebook?.surface, level.id).toBeUndefined()
  })

  it('a word is one joined stroke, plus one stroke for each dot or cross it leaves for last', () => {
    for (const level of WORD_LEVELS) {
      // The only pen lifts are the ones the letters themselves ask for (the cross of a t, the
      // dot of an i), drawn after the word; a word without them has none.
      const lifts = level.letters.filter((char) => LETTER_REGISTRY[char].pathDefinition.segments !== undefined).length
      expect(level.paths, level.id).toHaveLength(1 + lifts)
      expect(level.rules.mustBeContinuous, level.id).toBe(lifts === 0)
      expect(level.rules.strokeCount, level.id).toBe(lifts === 0 ? undefined : 1 + lifts)
      // Each stroke is a line of its own: no jump inside any of them.
      for (const path of level.paths) expect(path.match(/M/g), level.id).toHaveLength(1)
      // Every seam of the joined stroke shows as at most a small corner, not a jump: a jump
      // would be a long straight run the letter does not have.
      const target = buildLevelTarget(level)
      for (const route of target.routes) {
        for (let i = 1; i < route.polyline.length; i++) {
          const a = route.polyline[i - 1]
          const b = route.polyline[i]
          expect(Math.hypot(a.x - b.x, a.y - b.y), level.id).toBeLessThan(40)
        }
      }
      // Two letters can join with no corner at all (`el`); the longer words always show one.
      if (level.letters.length > 2) expect(abruptTurnCount(target.polyline), level.id).toBeGreaterThan(0)
    }
  })

  it('a letter with a dot or a cross is its body, then that one stroke, and a body alone is not the letter', () => {
    for (const char of 'ti') {
      const level = getLevel(`${char}-memoria`)
      expect(level.paths, char).toHaveLength(2)
      expect(level.rules.mustBeContinuous, char).toBe(false)
      const target = buildLevelTarget(level)
      const body = reportAt(wobblyFiveYearOldLine(target.routes[0].polyline), [16.7])
      const lift = reportAt(wobblyFiveYearOldLine(target.routes[1].polyline), [16.7])
      expect(evaluateLevel([body, lift], target, 'touch').approved, `${char} whole`).toBe(true)
      expect(evaluateLevel([body], target, 'touch').approved, `${char} without its ${char === 't' ? 'cross' : 'dot'}`).toBe(false)
      // The dot or the cross comes last.
      expect(evaluateLevel([lift, body], target, 'touch').approved, `${char} lift first`).toBe(false)
    }
  })

  it('the other letters of the curriculum stay one stroke', () => {
    for (const char of 'mnuoalepdgrcsvbhyzkw') expect(getLevel(`${char}-memoria`).paths, char).toHaveLength(1)
  })

  for (const level of [...LETTER_LEVELS, ...WORD_LEVELS, ...DICTATION_LEVELS]) {
    const target = buildLevelTarget(level)
    it(`${level.id}: a clean wobbly stroke passes on every event rate, a zigzag on none`, () => {
      for (const gaps of Object.values(EVENT_RATES)) {
        // A letter with a dot or a cross is written as the body, then that stroke.
        const written = target.routes.map((route) => reportAt(wobblyFiveYearOldLine(route.polyline), gaps))
        const good = evaluateLevel(written, target, 'touch')
        expect(good.approved, JSON.stringify(good)).toBe(true)
        const scribble = [reportAt(zigzagLine(target.polyline), gaps), ...written.slice(1)]
        const bad = evaluateLevel(scribble, target, 'touch')
        expect(bad.approved).toBe(false)
      }
    })
  }

  for (const level of BRIDGE_LEVELS) {
    const target = buildLevelTarget(level)
    it(`${level.id}: the family's gesture at letter size, passable by a wobbly stroke`, () => {
      const ys = target.polyline.map((p) => p.y)
      expect(Math.max(...ys)).toBeLessThanOrEqual(430)
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(175)
      expect(level.surface).toBe('ruled')
      expect(level.peekingRule).toBe(true)
      const good = evaluateLevel([reportAt(wobblyFiveYearOldLine(target.polyline), [16.7])], target, 'touch')
      expect(good.approved, JSON.stringify(good)).toBe(true)
    })
  }
})

describe('a chapter fits a sitting', () => {
  const sittings = (ids: readonly string[]): string[][] => {
    const out: string[][] = [[]]
    for (const id of ids) {
      out[out.length - 1].push(id)
      if (getLevel(id).notebook?.sittingEnd) out.push([])
    }
    return out
  }

  it('never asks a child for more than five levels before the map', () => {
    for (const ids of Object.values(CHAPTER_LEVEL_IDS)) {
      for (const sitting of sittings(ids)) expect(sitting.length, sitting.join()).toBeLessThanOrEqual(5)
    }
  })

  it('stops the two-letter chapters right after the first letter, on its last step', () => {
    expect(CHAPTER_LEVEL_IDS.mn.indexOf('m-memoria')).toBe(4)
    expect(getLevel('m-memoria').notebook?.sittingEnd?.named).toBe('la eme')
    expect(getLevel('o-memoria').notebook?.sittingEnd?.named).toBe('la o')
    expect(getLevel('l-memoria').notebook?.sittingEnd?.named).toBe('la ele')
    // u and e now end a sitting too: the two-letter words after them would make a sitting too long.
    expect(getLevel('u-memoria').notebook?.sittingEnd?.named).toBe('la u')
    expect(getLevel('e-memoria').notebook?.sittingEnd?.named).toBe('la e')
    // The box by the pond: te and pe end a sitting; the one after i ends on its last word.
    expect(getLevel('t-memoria').notebook?.sittingEnd?.named).toBe('la te')
    expect(getLevel('p-memoria').notebook?.sittingEnd?.named).toBe('la pe')
    expect(getLevel('i-memoria').notebook?.sittingEnd).toBeUndefined()
    expect(getLevel('palabra-ti').notebook?.sittingEnd?.named).toBe('ti')
    expect(sittings(CHAPTER_LEVEL_IDS.tip).map((s) => s.length)).toEqual([5, 5, 4, 3])
    // Tramos 2 to 6: a new letter, then a letter with the words it opens.
    expect(sittings(CHAPTER_LEVEL_IDS.dgr).map((s) => s.length)).toEqual([4, 5, 5, 3])
    expect(sittings(CHAPTER_LEVEL_IDS.csf).map((s) => s.length)).toEqual([4, 5, 5])
    expect(sittings(CHAPTER_LEVEL_IDS.vbj).map((s) => s.length)).toEqual([4, 5, 5])
    expect(sittings(CHAPTER_LEVEL_IDS.hyz).map((s) => s.length)).toEqual([4, 5, 5])
    expect(sittings(CHAPTER_LEVEL_IDS.enie).map((s) => s.length)).toEqual([5])
    expect(sittings(CHAPTER_LEVEL_IDS.qkxw).map((s) => s.length)).toEqual([4, 5, 4, 5])
  })

  it('counts the levels the story now asks for', () => {
    expect(CHAPTER_LEVEL_IDS.mn).toHaveLength(8)
    expect(CHAPTER_LEVEL_IDS.u).toHaveLength(6)
    expect(CHAPTER_LEVEL_IDS.oa).toHaveLength(10)
    expect(CHAPTER_LEVEL_IDS.le).toHaveLength(12)
    expect(CHAPTER_LEVEL_IDS.tip).toHaveLength(17)
  })

  it('leaves out a dotted step only, and keeps those levels in the catalog', () => {
    const inStory = new Set<string>(Object.values(CHAPTER_LEVEL_IDS).flat())
    expect(RESTING_LEVEL_IDS).toEqual([
      'n-punteado', 'a-punteado', 'e-punteado', 'i-punteado', 'g-punteado', 'r-punteado', 's-punteado', 'f-punteado',
      'b-punteado', 'j-punteado', 'y-punteado', 'z-punteado', 'enie-punteado', 'k-punteado', 'x-punteado', 'w-punteado',
    ])
    for (const id of RESTING_LEVEL_IDS) {
      expect(inStory.has(id), id).toBe(false)
      expect(getLevel(id).id).toBe(id)
    }
    for (const row of LETTER_LEVELS) if (!RESTING_LEVEL_IDS.includes(row.id)) expect(inStory.has(row.id), row.id).toBe(true)
  })
})

describe('the whole alphabet', () => {
  it('teaches the 26 letters and the ñ, each once', () => {
    expect([...TAUGHT].sort((a, b) => a.localeCompare(b, 'es')).join('')).toBe('abcdefghijklmnñopqrstuvwxyz')
  })

  it('names what each new letter is for: every letter opens a word or a sign with it', () => {
    const written = [...WORDS, ...SIGNS].map((row) => row.word).join('')
    for (const char of TAUGHT) expect(written, char).toContain(char)
  })
})

describe('the dictations', () => {
  it('ask for every word once more, with nothing to trace on the page', () => {
    expect(DICTATION_LEVELS.map((l) => l.id)).toEqual(WORDS.map((w) => dictationId(w.id)))
    for (const level of DICTATION_LEVELS) {
      expect(level.guideBand, level.id).toBe('none')
      expect(level.notebook?.step, level.id).toBe('memory')
      expect(level.hint, level.id).toContain(level.notebook!.text)
    }
  })

  it('come in the story only after the same word was traced', () => {
    const inStory = STORY.filter((id) => id.startsWith('dictado-'))
    expect(inStory.length).toBeGreaterThan(0)
    for (const id of inStory) expect(STORY.indexOf(id.replace('dictado-', 'palabra-')), id).toBeLessThan(STORY.indexOf(id))
    for (const id of inStory) expect(STORY.indexOf(id.replace('dictado-', 'palabra-')), id).toBeGreaterThanOrEqual(0)
  })
})

describe('finishingMarks: what the pen goes back for', () => {
  it('names each mark once, and nothing for a word without them', () => {
    expect(finishingMarks('mano')).toBeNull()
    expect(finishingMarks('tapa')).toBe('la rayita')
    expect(finishingMarks('papá')).toBe('la tilde')
    expect(finishingMarks('niño')).toBe('el puntito y el sombrerito')
  })
})

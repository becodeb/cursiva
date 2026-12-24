// Every level of the notebook pages can be built, read and written (`levels/practice.ts`).
import { describe, expect, it } from 'vitest'
import { evaluateLevel } from '../game/evaluateLevel'
import { EVENT_RATES, reportAt, wobblyFiveYearOldLine, zigzagLine } from '../testing/childStrokes'
import { PRACTICE_TEXTS } from '../zoo/practicePath'
import { stickerFor, SHEET_SIZE } from '../zoo/stickers'
import { buildLevelTarget } from './buildLevel'
import { LEVELS, getLevel } from './catalog'
import { GROUPS } from './curriculum'
import { PRACTICE_STEPS, isGroup, practiceLevel, practiceLevelId, spokenText } from './practice'

const JOINED = PRACTICE_TEXTS.filter((text) => text.length > 1)

describe('the practice levels', () => {
  it('have an id that says what they are, and no two texts share one', () => {
    const ids = PRACTICE_TEXTS.flatMap((text) => PRACTICE_STEPS.map((step) => practiceLevelId(text, step)))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-zA-Z0-9-]+$/)
    expect(practiceLevelId('mamá', 'copia')).toBe('cuaderno-copia-mamA')
    expect(practiceLevelId('la luna', 'calco')).toBe('cuaderno-calco-la-luna')
    // A letter and a dictation keep theirs, so what was already written counts; the traced word
    // of the story does not, or a page would tick it off before its turn.
    expect(practiceLevelId('m', 'copia')).toBe('m-copia')
    expect(practiceLevelId('mano', 'calco')).toBe('cuaderno-calco-mano')
    expect(practiceLevelId('mano', 'memoria')).toBe('dictado-mano')
  })

  it('are not in the catalog, so the app does not build them to open', () => {
    expect(LEVELS.some((level) => level.id.startsWith('cuaderno-'))).toBe(false)
    expect(practiceLevel('cuaderno-copia-')).toBeNull()
    expect(practiceLevel('cuaderno-copia-a--b')).toBeNull()
    expect(practiceLevel('m-calco')).toBeNull()
    expect(() => getLevel('cuaderno-volar-ma')).toThrow()
  })

  it('no syllable repeats a word', () => {
    for (const text of GROUPS) expect(isGroup(text)).toBe(true)
    expect(isGroup('sol')).toBe(false)
    expect(spokenText('mn')).toBe('eme y ene')
    expect(spokenText('ma')).toBe('ma')
  })

  it('say it in a short sentence, and fit the line', () => {
    for (const text of JOINED) {
      for (const step of PRACTICE_STEPS) {
        const level = getLevel(practiceLevelId(text, step))
        expect(level.hint.length, level.id).toBeLessThanOrEqual(80)
        expect(buildLevelTarget(level).viewBoxWidth, level.id).toBeLessThanOrEqual(1720)
      }
    }
  }, 120_000)

  it('can be written by a small unsteady hand and not by a scribble', () => {
    for (const text of JOINED) {
      // The shape is the same at every step; the freehand one is judged in its own way.
      for (const step of ['calco', 'memoria'] as const) {
        const target = buildLevelTarget(getLevel(practiceLevelId(text, step)))
        const gaps = EVENT_RATES[Object.keys(EVENT_RATES)[0] as keyof typeof EVENT_RATES]
        const written = target.routes.map((route) => reportAt(wobblyFiveYearOldLine(route.polyline), gaps))
        const good = evaluateLevel(written, target, 'touch')
        expect(good.approved, `${step} ${text} ${JSON.stringify(good)}`).toBe(true)
        const scribble = [reportAt(zigzagLine(target.polyline), gaps), ...written.slice(1)]
        expect(evaluateLevel(scribble, target, 'touch').approved, `${step} ${text}`).toBe(false)
      }
    }
  }, 180_000)
})

describe('the figuritas', () => {
  it('are a different one every page for a whole sheet, and new again on the next', () => {
    const key = (n: number) => `${stickerFor(n).art.href} ${stickerFor(n).paper}`
    expect(new Set(Array.from({ length: SHEET_SIZE * 8 }, (_, i) => key(i + 1))).size).toBe(SHEET_SIZE * 8)
    expect(SHEET_SIZE).toBeGreaterThanOrEqual(30)
  })
})

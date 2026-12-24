import { describe, expect, it } from 'vitest'
import type { LevelAttempt } from '../game/types'
import { buildLevelTarget } from '../levels/buildLevel'
import { LEVELS, getLevel } from '../levels/catalog'
import { INK_COLOR } from '../canvas/TraceCanvas'
import { compareShift, directionMarks, exitCueOf, inkPathD, letterCoachLine, startNumberAt, writingEnd, MODEL_INK, notebookHelpFor, notebookBandFor, REJECTED_ACT, REJECTED_INK_OPACITY, rejectedFadeMs, rejectedStroke } from './notebookStep'

const attempt = (over: Partial<LevelAttempt>): LevelAttempt => ({
  accuracy: 80,
  directionOk: true,
  wrongDirection: false,
  fluency: 80,
  extraLifts: 0,
  approved: false,
  failedPillar: null,
  ...over,
})

describe('letterCoachLine', () => {
  it('names the gesture and never the fault', () => {
    const lines = [
      letterCoachLine(attempt({ wrongDirection: true }), 'trace'),
      letterCoachLine(attempt({ wrongDirection: true }), 'memory'),
      letterCoachLine(attempt({ backAndForth: true, failedPillar: 'direction' }), 'trace'),
      letterCoachLine(attempt({ extraLifts: 1, failedPillar: 'fluency' }), 'copy'),
      letterCoachLine(attempt({ failedPillar: 'accuracy' }), 'trace'),
      letterCoachLine(attempt({ failedPillar: 'accuracy' }), 'memory'),
      letterCoachLine(attempt({ failedPillar: 'direction' }), 'dotted'),
      letterCoachLine(attempt({ failedPillar: 'fluency' }), 'word'),
    ]
    for (const line of lines) expect(line.toLowerCase()).not.toMatch(/\bmal\b|error|incorrect|no es/)
    expect(new Set(lines).size).toBeGreaterThan(5)
  })

  it('never mentions a green dot or a path where none is on the page', () => {
    expect(letterCoachLine(attempt({ wrongDirection: true }), 'memory')).not.toMatch(/verde/)
    expect(letterCoachLine(attempt({ failedPillar: 'accuracy' }), 'memory')).not.toMatch(/camin/)
  })
})

describe('writingEnd: where the finish flag stands', () => {
  const body = [{ x: 0, y: 0 }, { x: 100, y: 0 }]
  it('is the end of the body, not of the dot or the cross drawn after it', () => {
    expect(writingEnd([body, [{ x: 40, y: -30 }, { x: 41, y: -28 }]])).toEqual({ x: 100, y: 0 })
  })
  it('is the end of the last long stroke when a word lifts the pen in its middle', () => {
    expect(writingEnd([body, [{ x: 100, y: 0 }, { x: 160, y: 0 }], [{ x: 50, y: -30 }, { x: 52, y: -30 }]])).toEqual({ x: 160, y: 0 })
  })
  it('stands after the last letter of taxi, whose second body is a third of the first', () => {
    const routes = buildLevelTarget(getLevel('palabra-taxi')).routes.map((r) => r.polyline)
    expect(writingEnd(routes)).toEqual(routes[1][routes[1].length - 1])
  })
  it('ignores the marks of every word and letter of the notebook', () => {
    for (const level of LEVELS.filter((l) => l.notebook && l.letters.length > 0 && !l.letters.includes('x'))) {
      const body = buildLevelTarget(level).routes[0].polyline
      expect(writingEnd(buildLevelTarget(level).routes.map((r) => r.polyline)), level.id).toEqual(body[body.length - 1])
    }
  })
  it('has nothing to say with no strokes', () => {
    expect(writingEnd([])).toBeUndefined()
  })
})

describe('notebookHelpFor: the app never blocks (`docs/01` §5)', () => {
  it('gives the guide back, then a way forward, and never takes either away', () => {
    expect(notebookHelpFor(0)).toBe('none')
    expect(notebookHelpFor(1)).toBe('none')
    expect(notebookHelpFor(2)).toBe('show-again')
    expect(notebookHelpFor(3)).toBe('show-again')
    expect(notebookHelpFor(4)).toBe('offer-continue')
    expect(notebookHelpFor(40)).toBe('offer-continue')
  })
})

describe('exitCueOf', () => {
  it('sits on the last point and runs on along the last heading', () => {
    const cue = exitCueOf([{ x: 0, y: 100 }, { x: 60, y: 60 }, { x: 100, y: 40 }])!
    expect(cue).toMatchObject({ x: 100, y: 40 })
    const [, tx, ty] = cue.tail.match(/L([\d.]+) ([\d.]+)/)!
    expect(Number(tx)).toBeGreaterThan(100)
    expect(Number(ty)).toBeLessThan(40)
  })

  it('has nothing to say about a degenerate line', () => {
    expect(exitCueOf([])).toBeUndefined()
    expect(exitCueOf([{ x: 1, y: 1 }])).toBeUndefined()
  })
})

const channel = (hex: string, at: number): number => {
  const v = parseInt(hex.slice(at, at + 2), 16) / 255
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const luminance = (hex: string): number => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const hueOf = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d === 0) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}

describe('the model the child copies', () => {
  it('has its own ink, far from the child\'s own in hue, and not a warning colour', () => {
    const gap = Math.abs(hueOf(MODEL_INK) - hueOf(INK_COLOR))
    expect(Math.min(gap, 360 - gap)).toBeGreaterThan(90)
    // Red is punishment (`docs/09` §0.2): hue 345 to 15 is out.
    const hue = hueOf(MODEL_INK)
    expect(hue > 15 && hue < 345).toBe(true)
  })

  it('stays strongly legible on the cream page and on the pale blue band', () => {
    expect(contrast(MODEL_INK, '#fdfcf7')).toBeGreaterThanOrEqual(6)
    expect(contrast(MODEL_INK, '#e8f2f7')).toBeGreaterThanOrEqual(5.5)
  })
})

describe('a stroke that did not count', () => {
  it('lets the ink go after a beat, fades it, and only then clears the way', () => {
    const plan = rejectedStroke(1, false)
    expect(plan.letGoAtMs).toBeGreaterThanOrEqual(500)
    expect(plan.fadeMs).toBeGreaterThan(0)
    expect(plan.clearAtMs).toBeGreaterThan(plan.letGoAtMs + plan.fadeMs)
    expect(plan.showAgainAtMs).toBeNull()
  })

  it('leaves the ink faint but still there while it fades, so the page stays readable under it', () => {
    expect(REJECTED_INK_OPACITY).toBeGreaterThan(0.05)
    expect(REJECTED_INK_OPACITY).toBeLessThan(0.3)
  })

  it('does not wave (a greeting) or cheer', () => {
    expect(REJECTED_ACT).not.toBe('wave')
    expect(REJECTED_ACT).not.toBe('cheer')
  })

  it('changes without moving under reduced motion: no fade, the same clearing', () => {
    expect(rejectedFadeMs(true)).toBe(0)
    const plan = rejectedStroke(1, true)
    expect(plan.fadeMs).toBe(0)
    expect(plan.clearAtMs).toBeGreaterThan(plan.letGoAtMs)
  })

  it('shows the letter again on the second miss, once the ink has cleared', () => {
    for (const reduced of [false, true]) {
      const plan = rejectedStroke(2, reduced)
      expect(plan.showAgainAtMs).toBe(plan.clearAtMs)
      expect(rejectedStroke(3, reduced).showAgainAtMs).toBe(rejectedStroke(3, reduced).clearAtMs)
    }
    expect(notebookHelpFor(2)).toBe('show-again')
  })

  it('offers to go on from the fourth miss, and the plan itself never blocks', () => {
    expect(notebookHelpFor(4)).toBe('offer-continue')
    expect(rejectedStroke(4, false).clearAtMs).toBeLessThan(3000)
  })
})

describe('notebookBandFor', () => {
  const band = { y: 100, height: 400 }
  it('adds paper above the sheet only on a short, sideways phone', () => {
    const short = notebookBandFor(band, 390)
    expect(short.y).toBeLessThan(band.y)
    expect(short.y + short.height).toBe(band.y + band.height)
    expect(notebookBandFor(band, 768)).toBe(band)
    expect(notebookBandFor(band, 1280)).toBe(band)
  })
})

describe('numbered arrow cues', () => {
  const line = Array.from({ length: 101 }, (_, i) => ({ x: i * 4, y: 300 }))

  it('spaces chevrons evenly along the line, clear of both ends, each pointing along the stroke', () => {
    const marks = directionMarks(line)
    expect(marks.length).toBeGreaterThanOrEqual(3)
    for (const m of marks) {
      expect(m.angle).toBeCloseTo(0)
      expect(m.x).toBeGreaterThan(40)
      expect(m.x).toBeLessThan(400 - 40)
    }
    const gaps = marks.slice(1).map((m, i) => m.x - marks[i].x)
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 0)
  })

  it('marks nothing on a stroke too short to carry a chevron', () => {
    expect(directionMarks([{ x: 0, y: 0 }, { x: 50, y: 0 }])).toEqual([])
    expect(directionMarks([])).toEqual([])
  })

  it('follows the direction of travel on a falling line', () => {
    const down = Array.from({ length: 51 }, (_, i) => ({ x: 100, y: i * 8 }))
    for (const m of directionMarks(down)) expect(m.angle).toBeCloseTo(90)
  })

  it('puts the number behind the start, away from where the stroke goes', () => {
    const at = startNumberAt(line)!
    expect(at.x).toBeLessThan(0)
    expect(at.y).toBeCloseTo(300)
    expect(startNumberAt([{ x: 1, y: 1 }])).toBeUndefined()
  })
})

describe('compare after memory', () => {
  const model = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]

  it('centres the model on the child\'s ink, wherever it landed', () => {
    const ink = [[{ x: 300, y: 50 }, { x: 400, y: 50 }, { x: 400, y: 150 }]]
    expect(compareShift(model, ink)).toEqual({ dx: 300, dy: 50 })
  })

  it('does not move the model when there is no ink to compare with', () => {
    expect(compareShift(model, [])).toEqual({ dx: 0, dy: 0 })
  })

  it('writes ink as one path, a move per stroke', () => {
    const d = inkPathD([[{ x: 1, y: 2 }, { x: 3, y: 4 }], [], [{ x: 5, y: 6 }]])
    expect(d).toBe('M1 2 L3 4M5 6')
  })
})

import { describe, expect, it } from 'vitest'
import { attemptData, attemptSummary, deviceInfo, downsampleStrokes, MAX_STROKE_POINTS } from './events'
import type { LevelAttempt } from '../game/types'

const line = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i + 0.4, y: i * 2 + 0.6 }))

const attempt: LevelAttempt = {
  accuracy: 71.6,
  directionOk: true,
  wrongDirection: false,
  fluency: 88.2,
  extraLifts: 1,
  approved: false,
  failedPillar: 'accuracy',
  durationMs: 4321.7,
}

describe('downsampleStrokes', () => {
  it('rounds to integers and keeps short strokes whole', () => {
    expect(downsampleStrokes([[{ x: 1.4, y: 2.6 }, { x: 3.5, y: 4.4 }]])).toEqual([[[1, 3], [4, 4]]])
  })

  it('thins a long stroke to the cap and keeps its first and last point', () => {
    const [stroke] = downsampleStrokes([line(1000)])
    expect(stroke.length).toBeLessThanOrEqual(MAX_STROKE_POINTS)
    expect(stroke[0]).toEqual([0, 1])
    expect(stroke[stroke.length - 1]).toEqual([999, 1999])
  })

  it('shares the budget between strokes and never drops a stroke', () => {
    const out = downsampleStrokes([line(600), line(300), line(2)])
    expect(out).toHaveLength(3)
    expect(out.reduce((n, s) => n + s.length, 0)).toBeLessThanOrEqual(MAX_STROKE_POINTS + 2)
    expect(out[2]).toHaveLength(2)
  })

  it('skips empty strokes and handles nothing at all', () => {
    expect(downsampleStrokes([])).toEqual([])
    expect(downsampleStrokes([[], line(3)])).toHaveLength(1)
  })
})

describe('attempt payloads', () => {
  it('summarises the outcome with whole numbers', () => {
    expect(attemptSummary({ levelId: 'a1', attempt })).toEqual({
      levelId: 'a1',
      approved: false,
      failedPillar: 'accuracy',
      accuracy: 72,
      fluency: 88,
      directionOk: true,
      wrongDirection: false,
      extraLifts: 1,
      backAndForth: false,
      durationMs: 4322,
      spineRejection: null,
    })
  })

  it('adds the stroke, the sheet size and the spine rejection so it can be redrawn and explained', () => {
    const data = attemptData({
      levelId: 'hedgehog1',
      attempt,
      strokes: [line(10)],
      viewBox: { width: 1000.2, height: 600 },
      spineRejection: 'straightness',
      pointerType: 'touch',
    })
    expect(data).toMatchObject({ levelId: 'hedgehog1', spineRejection: 'straightness', viewBox: { w: 1000, h: 600 }, pointerType: 'touch' })
    expect((data.strokes as unknown[]).length).toBe(1)
  })

  it('reports no duration for a synthetic attempt', () => {
    expect(attemptSummary({ levelId: 'x', attempt: { ...attempt, durationMs: undefined } }).durationMs).toBeNull()
  })
})

describe('deviceInfo', () => {
  it('describes the screen briefly', () => {
    expect(
      deviceInfo({ innerWidth: 800, innerHeight: 1280, devicePixelRatio: 2, navigator: { userAgent: 'U'.repeat(300), maxTouchPoints: 5 } }),
    ).toEqual({ width: 800, height: 1280, orientation: 'portrait', pixelRatio: 2, input: 'touch', userAgent: 'U'.repeat(120) })
    expect(deviceInfo({ innerWidth: 1024, innerHeight: 768, navigator: { maxTouchPoints: 0 } })).toMatchObject({ orientation: 'landscape', input: 'mouse' })
  })
})

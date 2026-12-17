// Builders for the payloads of the activity log. Pure: no DOM, no storage.
import type { LevelAttempt } from '../game/types'

export const MAX_STROKE_POINTS = 120

export interface XY {
  x: number
  y: number
}

/** One stroke as `[x, y]` integer pairs. */
export type LoggedStroke = Array<[number, number]>

/**
 * Evenly thins `strokes` to at most `max` points in total (never fewer than 2 per non-empty
 * stroke, so each one stays a line), keeping the first and last point of every stroke, and
 * rounds to integers. The budget is shared in proportion to each stroke's length.
 */
export function downsampleStrokes(strokes: ReadonlyArray<ReadonlyArray<XY>>, max = MAX_STROKE_POINTS): LoggedStroke[] {
  const live = strokes.filter((s) => s.length > 0)
  if (live.length === 0) return []
  const total = live.reduce((n, s) => n + s.length, 0)
  const out: LoggedStroke[] = []
  for (const stroke of live) {
    const share = Math.max(2, Math.floor((max * stroke.length) / total))
    const keep = Math.min(stroke.length, share)
    const picked: LoggedStroke = []
    if (keep >= stroke.length) {
      for (const p of stroke) picked.push([Math.round(p.x), Math.round(p.y)])
    } else if (keep === 1) {
      picked.push([Math.round(stroke[0].x), Math.round(stroke[0].y)])
    } else {
      const last = stroke.length - 1
      for (let i = 0; i < keep; i++) {
        const p = stroke[Math.round((i * last) / (keep - 1))]
        picked.push([Math.round(p.x), Math.round(p.y)])
      }
    }
    out.push(picked)
  }
  return out
}

export interface AttemptLogInput {
  levelId: string
  attempt: LevelAttempt
  strokes?: ReadonlyArray<ReadonlyArray<XY>>
  /** The sheet the strokes were drawn on, so they can be redrawn. */
  viewBox?: { width: number; height: number }
  spineRejection?: string | null
  pointerType?: string
}

/** The small summary of an attempt (also what the comment dialog shows as the recent history). */
export interface AttemptSummary {
  levelId: string
  approved: boolean
  failedPillar: LevelAttempt['failedPillar']
  accuracy: number
  fluency: number
  directionOk: boolean
  wrongDirection: boolean
  extraLifts: number
  backAndForth: boolean
  durationMs: number | null
  spineRejection: string | null
}

export function attemptSummary(input: AttemptLogInput): AttemptSummary {
  const a = input.attempt
  return {
    levelId: input.levelId,
    approved: a.approved,
    failedPillar: a.failedPillar,
    accuracy: Math.round(a.accuracy),
    fluency: Math.round(a.fluency),
    directionOk: a.directionOk,
    wrongDirection: a.wrongDirection,
    extraLifts: a.extraLifts,
    backAndForth: a.backAndForth === true,
    durationMs: typeof a.durationMs === 'number' ? Math.round(a.durationMs) : null,
    spineRejection: input.spineRejection ?? null,
  }
}

export function attemptData(input: AttemptLogInput): Record<string, unknown> {
  const data: Record<string, unknown> = { ...attemptSummary(input) }
  if (input.pointerType) data.pointerType = input.pointerType
  if (input.strokes) data.strokes = downsampleStrokes(input.strokes)
  if (input.viewBox) data.viewBox = { w: Math.round(input.viewBox.width), h: Math.round(input.viewBox.height) }
  return data
}

export interface DeviceInfo {
  width: number
  height: number
  orientation: 'portrait' | 'landscape'
  pixelRatio: number
  input: 'touch' | 'mouse'
  userAgent: string
}

export interface DeviceSource {
  innerWidth?: number
  innerHeight?: number
  devicePixelRatio?: number
  navigator?: { userAgent?: string; maxTouchPoints?: number }
}

/** What the log learns about the screen once per session. Short on purpose. */
export function deviceInfo(source: DeviceSource): DeviceInfo {
  const width = Math.round(source.innerWidth ?? 0)
  const height = Math.round(source.innerHeight ?? 0)
  return {
    width,
    height,
    orientation: height > width ? 'portrait' : 'landscape',
    pixelRatio: Math.round((source.devicePixelRatio ?? 1) * 100) / 100,
    input: (source.navigator?.maxTouchPoints ?? 0) > 0 ? 'touch' : 'mouse',
    userAgent: String(source.navigator?.userAgent ?? '').slice(0, 120),
  }
}

// The one activity log of the app, and the few helpers the screens call. Everything here is
// best-effort: a failure inside telemetry is swallowed, never shown to a child.
import { getActiveProfile } from '../profiles/active'
import { deviceStorage } from '../profiles/storage'
import { isTeacher } from '../canvas/teacherMode'
import { adventureFor } from '../zoo/adventures'
import { sectorOf } from '../zoo/sectors'
import {
  FLUSH_INTERVAL_MS,
  createActivityLog,
  type ActivityLog,
  type LogFetch,
} from './activityLog'
import { attemptData, attemptSummary, deviceInfo, type AttemptLogInput } from './events'
import { getLogContext, rememberAttempt, setLogContext, type LogContext } from './context'

let instance: ActivityLog | null = null
let started = false
let network: LogFetch | null = null

function build(): string | undefined {
  const id = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_BUILD_ID
  return id || undefined
}

function realFetch(): LogFetch | null {
  if (typeof fetch !== 'function') return null
  return (url, init) => fetch(url, init).then((r) => ({ ok: r.ok, status: r.status }))
}

function activityLog(): ActivityLog {
  if (!instance) {
    instance = createActivityLog({
      storage: typeof window === 'undefined' ? null : deviceStorage(),
      // Off until `startActivityLog`: tests and SSR renders never touch the network.
      getFetch: () => network,
      now: () => Date.now(),
      random: Math.random,
      childId: () => getActiveProfile()?.id ?? null,
      teacher: () => isTeacher(),
      build: build(),
    })
  }
  return instance
}

/** Records one event. Never throws, never waits. */
export function logEvent(kind: string, data?: Record<string, unknown>): void {
  try {
    activityLog().log(kind, data)
  } catch {
    // telemetry is never allowed to break the game
  }
}

/** The screen the child is on now: remembered for the comment button and logged once. */
export function noteScreen(screen: string, detail: Partial<Omit<LogContext, 'screen'>> = {}): void {
  try {
    const levelId = detail.levelId ?? null
    const adventure = detail.adventure ?? (levelId ? (adventureFor(levelId)?.id ?? null) : null)
    const sector = detail.sector ?? (levelId ? (sectorOf(levelId)?.id ?? null) : null)
    const ctx = setLogContext({ ...detail, screen, adventure, sector })
    logEvent('screen', {
      screen,
      ...(ctx.levelId ? { levelId: ctx.levelId } : {}),
      ...(ctx.caseId ? { caseId: ctx.caseId } : {}),
    })
  } catch {
    // see logEvent
  }
}

/** One finished attempt: logged with its stroke, and kept in memory for the teacher's comment. */
export function logAttempt(input: AttemptLogInput): void {
  try {
    rememberAttempt(attemptSummary(input))
    logEvent('attempt', attemptData(input))
  } catch {
    // see logEvent
  }
}

export { getLogContext }

/** The log's own queue, for a flush from the comment dialog. */
export function flushActivityLog(): void {
  void activityLog().flush({ force: true })
}

/**
 * Called once from `main.tsx`: turns the network on, flushes on an interval and when the
 * page is hidden, and records the session start with the device (once per session).
 */
export function startActivityLog(): void {
  if (started || typeof window === 'undefined') return
  started = true
  try {
    const active = activityLog()
    network = realFetch()
    active.log('session-start', { device: deviceInfo(window) })
    window.setInterval(() => void active.flush(), FLUSH_INTERVAL_MS)
    void active.flush()
    const closing = (): void => {
      active.persist()
      void active.flush({ force: true, keepalive: true })
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') closing()
    })
    window.addEventListener('pagehide', closing)
  } catch {
    // no telemetry is better than a broken start
  }
}

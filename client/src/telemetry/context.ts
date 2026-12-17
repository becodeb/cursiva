// Where the child is right now, kept OUTSIDE React on purpose: logging and the teacher's
// comment button read it at the moment they need it, and nothing re-renders because of it.
import type { AttemptSummary } from './events'

export const RECENT_ATTEMPTS_KEPT = 5

export interface LogContext {
  screen: string | null
  levelId: string | null
  caseId: string | null
  adventure: string | null
  sector: string | null
}

const EMPTY: LogContext = { screen: null, levelId: null, caseId: null, adventure: null, sector: null }

let current: LogContext = EMPTY
const recent = new Map<string, AttemptSummary[]>()

export function setLogContext(next: Partial<LogContext> & { screen: string }): LogContext {
  current = { ...EMPTY, ...next }
  return current
}

export function getLogContext(): LogContext {
  return current
}

export function rememberAttempt(summary: AttemptSummary): void {
  const list = recent.get(summary.levelId) ?? []
  list.push(summary)
  while (list.length > RECENT_ATTEMPTS_KEPT) list.shift()
  recent.set(summary.levelId, list)
}

/** The last attempts on a level (oldest first). */
export function recentAttempts(levelId: string | null): readonly AttemptSummary[] {
  if (!levelId) return []
  return recent.get(levelId) ?? []
}

/** Tests only. */
export function resetLogContext(): void {
  current = EMPTY
  recent.clear()
}

// Errors nobody caught, written to the activity log so they can be read next to what the
// child was doing. Without this a level that breaks on one tablet is never heard of.
import { getLogContext, logEvent } from '.'

/** A loop that throws on every frame must not push the child's own events out of the queue. */
export const MAX_ERRORS_PER_SESSION = 10
const MAX_MESSAGE = 300
const MAX_STACK = 1500

export type ErrorSource = 'render' | 'window' | 'promise'

export interface ErrorData {
  source: ErrorSource
  message: string
  stack: string | null
}

/** The payload of an `error` event. Pure: anything can be thrown, so anything is accepted. */
export function errorData(source: ErrorSource, thrown: unknown): ErrorData {
  const isError = thrown instanceof Error
  let message: string
  try {
    message = isError ? `${thrown.name}: ${thrown.message}` : String(thrown)
  } catch {
    message = 'unprintable'
  }
  return {
    source,
    message: message.slice(0, MAX_MESSAGE),
    stack: isError && typeof thrown.stack === 'string' ? thrown.stack.slice(0, MAX_STACK) : null,
  }
}

/** Says whether an error is worth a line: each different one once, up to the session's cap. */
export function createErrorGate(max = MAX_ERRORS_PER_SESSION): (data: ErrorData) => boolean {
  const seen = new Set<string>()
  return ({ message, stack }) => {
    const key = `${message}\n${stack ?? ''}`
    if (seen.has(key) || seen.size >= max) return false
    seen.add(key)
    return true
  }
}

const gate = createErrorGate()

/** Records one error with the screen it happened on. Never throws. */
export function logError(source: ErrorSource, thrown: unknown): void {
  try {
    const data = errorData(source, thrown)
    if (!gate(data)) return
    const { screen, levelId, caseId } = getLogContext()
    logEvent('error', { ...data, screen, levelId, caseId })
  } catch {
    // telemetry is never allowed to break the game
  }
}

/** Called once from `main.tsx`. Render errors arrive through `screen/RescueBoundary.tsx`. */
export function watchErrors(target: Window): void {
  target.addEventListener('error', (event) => {
    // A script from another origin (a browser extension) says nothing but "Script error.".
    if (event.error == null && !event.filename) return
    logError('window', event.error ?? event.message)
  })
  target.addEventListener('unhandledrejection', (event) => logError('promise', event.reason))
}

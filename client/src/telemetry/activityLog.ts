// The activity log: every child's session is recorded as small events and sent to the
// Node server (`POST /api/log`). Pure and injectable on purpose (storage, fetch, clock,
// timers), so vitest can run it in node with no DOM.
//
// Rules this module keeps, because a child facing a frozen screen is worse than a lost event:
//  - nothing here ever throws or returns a promise that rejects;
//  - nothing here blocks: `log` only pushes to an array;
//  - without a server the queue just waits (capped, oldest dropped) and retries later.

export const QUEUE_KEY = 'cursiva.log.queue.v1'
export const LOG_ENDPOINT = '/api/log'
export const MAX_QUEUE_EVENTS = 2000
/** About 1.5 MB of JSON: `localStorage` gives roughly 5 MB per origin and the game owns the rest. */
export const MAX_QUEUE_BYTES = 1_500_000
/** The server refuses more than 500 events or 256 KB per request. */
export const MAX_BATCH_EVENTS = 200
export const MAX_BATCH_BYTES = 120_000
/** `fetch({ keepalive })` is capped at 64 KB by browsers. */
export const MAX_KEEPALIVE_BYTES = 60_000
export const FLUSH_INTERVAL_MS = 10_000
export const PERSIST_DELAY_MS = 800
const MAX_BACKOFF_MS = 5 * 60_000

export interface LogEvent {
  kind: string
  at: string
  sessionId: string
  childId: string | null
  teacher: boolean
  build?: string
  data?: Record<string, unknown>
}

export interface LogStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface LogResponse {
  ok: boolean
  status: number
}

export type LogFetch = (url: string, init: { method: 'POST'; headers: Record<string, string>; body: string; keepalive?: boolean }) => Promise<LogResponse>

export interface ActivityLogDeps {
  storage: LogStorage | null
  /** Answers `null` until the app starts the log: events then just queue. */
  getFetch: () => LogFetch | null
  now: () => number
  random: () => number
  childId: () => string | null
  teacher: () => boolean
  build?: string
  /** Schedules the debounced save to storage. Defaults to `setTimeout`. */
  schedule?: (run: () => void, ms: number) => void
}

export interface ActivityLog {
  /** Records one event. Never throws. */
  log(kind: string, data?: Record<string, unknown>): void
  /** Sends what is queued, in batches. Resolves when done or on the first failure. Never rejects. */
  flush(opts?: { force?: boolean; keepalive?: boolean }): Promise<void>
  /** Number of queued events. */
  size(): number
  /** A copy of the queue, oldest first (tests and the comment dialog's own context). */
  peek(): readonly LogEvent[]
  /** Writes the queue to storage now. */
  persist(): void
  sessionId: string
}

function randomId(random: () => number): string {
  let id = ''
  for (let i = 0; i < 12; i++) id += Math.floor(random() * 16).toString(16)
  return id
}

function readQueue(storage: LogStorage | null): LogEvent[] {
  try {
    const raw = storage?.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (e): e is LogEvent => typeof e === 'object' && e !== null && typeof (e as { kind?: unknown }).kind === 'string',
    )
  } catch {
    return []
  }
}

function sizeOf(event: LogEvent): number {
  try {
    return JSON.stringify(event).length
  } catch {
    return 0
  }
}

export function createActivityLog(deps: ActivityLogDeps): ActivityLog {
  const sessionId = randomId(deps.random)
  let queue: LogEvent[] = readQueue(deps.storage)
  let dirty = false
  let persistScheduled = false
  let flushing = false
  let failures = 0
  let retryAt = 0

  const persist = (): void => {
    dirty = false
    try {
      deps.storage?.setItem(QUEUE_KEY, JSON.stringify(queue))
    } catch {
      // Quota or private mode: the in-memory queue still works for this session.
    }
  }

  const schedulePersist = (): void => {
    dirty = true
    if (persistScheduled) return
    persistScheduled = true
    const run = (): void => {
      persistScheduled = false
      if (dirty) persist()
    }
    try {
      if (deps.schedule) deps.schedule(run, PERSIST_DELAY_MS)
      else if (typeof setTimeout === 'function') setTimeout(run, PERSIST_DELAY_MS)
      else persistScheduled = false
    } catch {
      persistScheduled = false
    }
  }

  const cap = (): void => {
    if (queue.length > MAX_QUEUE_EVENTS) queue = queue.slice(queue.length - MAX_QUEUE_EVENTS)
    // A byte cap too: strokes make some events big. Checked cheaply, only when the count is high enough to matter.
    if (queue.length > 50) {
      let total = 0
      const sizes = queue.map((e) => {
        const s = sizeOf(e)
        total += s
        return s
      })
      let drop = 0
      while (total > MAX_QUEUE_BYTES && drop < queue.length - 1) total -= sizes[drop++]
      if (drop > 0) queue = queue.slice(drop)
    }
  }

  const takeBatch = (maxBytes: number): LogEvent[] => {
    const batch: LogEvent[] = []
    let bytes = 0
    for (const event of queue) {
      const size = sizeOf(event) + 1
      if (batch.length > 0 && (batch.length >= MAX_BATCH_EVENTS || bytes + size > maxBytes)) break
      batch.push(event)
      bytes += size
    }
    return batch
  }

  const drop = (batch: readonly LogEvent[]): void => {
    const gone = new Set(batch)
    queue = queue.filter((e) => !gone.has(e))
    schedulePersist()
  }

  return {
    sessionId,
    log(kind, data) {
      try {
        const event: LogEvent = {
          kind,
          at: new Date(deps.now()).toISOString(),
          sessionId,
          childId: deps.childId(),
          teacher: deps.teacher(),
        }
        if (deps.build) event.build = deps.build
        if (data) event.data = data
        queue.push(event)
        cap()
        schedulePersist()
      } catch {
        // Logging must never reach the game.
      }
    },
    async flush(opts = {}) {
      const send = deps.getFetch()
      if (!send || flushing) return
      if (!opts.force && deps.now() < retryAt) return
      flushing = true
      try {
        while (queue.length > 0) {
          const batch = takeBatch(opts.keepalive ? MAX_KEEPALIVE_BYTES : MAX_BATCH_BYTES)
          if (batch.length === 0) break
          let response: LogResponse | null = null
          try {
            response = await send(LOG_ENDPOINT, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ events: batch }),
              ...(opts.keepalive ? { keepalive: true } : {}),
            })
          } catch {
            response = null
          }
          if (response?.ok) {
            failures = 0
            retryAt = 0
            drop(batch)
            if (opts.keepalive) break // one batch is all a closing page gets
            continue
          }
          // 400/413: the server will never take this batch; drop it so it cannot jam the queue.
          if (response && (response.status === 400 || response.status === 413)) {
            drop(batch)
            continue
          }
          failures += 1
          retryAt = deps.now() + Math.min(MAX_BACKOFF_MS, FLUSH_INTERVAL_MS * 2 ** Math.min(failures, 5))
          break
        }
      } catch {
        // never reject
      } finally {
        flushing = false
      }
    },
    size: () => queue.length,
    peek: () => queue.slice(),
    persist,
  }
}

// Append-only activity log: one JSON line per event in `<dataDir>/log/YYYY-MM-DD.jsonl`.
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { timingSafeEqual } from 'node:crypto'

export const MAX_LOG_BODY_BYTES = 256 * 1024
export const MAX_EVENTS_PER_REQUEST = 500
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const KIND_PATTERN = /^[a-z][a-z0-9-]{0,39}$/

export function isDay(value) {
  if (typeof value !== 'string' || !DAY_PATTERN.test(value)) return false
  return !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
}

/** Keeps only events that are plain objects with a sane `kind`; returns null when `events` is not usable. */
export function validateEvents(parsed) {
  if (typeof parsed !== 'object' || parsed === null || !Array.isArray(parsed.events)) return null
  if (parsed.events.length === 0 || parsed.events.length > MAX_EVENTS_PER_REQUEST) return null
  const events = []
  for (const event of parsed.events) {
    if (typeof event !== 'object' || event === null || Array.isArray(event)) return null
    if (typeof event.kind !== 'string' || !KIND_PATTERN.test(event.kind)) return null
    events.push(event)
  }
  return events
}

export function tokenMatches(expected, given) {
  if (!expected || typeof given !== 'string') return false
  const a = Buffer.from(expected)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}

export class ActivityLog {
  constructor(dataDir, now = () => new Date()) {
    this.dir = join(dataDir, 'log')
    this.now = now
  }

  async append(events) {
    const at = this.now()
    const receivedAt = at.toISOString()
    await mkdir(this.dir, { recursive: true })
    const lines = events.map((event) => JSON.stringify({ ...event, receivedAt })).join('\n') + '\n'
    await appendFile(join(this.dir, `${receivedAt.slice(0, 10)}.jsonl`), lines)
  }

  /** Parsed lines of one day, optionally only one kind. Missing day gives an empty list. */
  async read(day, kind) {
    let text
    try {
      text = await readFile(join(this.dir, `${day}.jsonl`), 'utf8')
    } catch {
      return []
    }
    const out = []
    for (const line of text.split('\n')) {
      if (!line) continue
      try {
        const event = JSON.parse(line)
        if (!kind || event.kind === kind) out.push(event)
      } catch {
        // a torn line is skipped, never fatal
      }
    }
    return out
  }
}

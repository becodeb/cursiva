// What reviewers write along the tour (`client/src/tour`): one JSON line per comment in
// `<dataDir>/recorridos/<code>.jsonl`. The code travels in the link and nobody lists codes.
import { appendFile, mkdir, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

export const TOUR_CODE_PATTERN = /^[a-z0-9][a-z0-9-]{10,38}[a-z0-9]$/
export const MAX_TOUR_BODY_BYTES = 16 * 1024
const MAX_TEXT = 4000
const ID_PATTERN = /^[a-z0-9-]{8,40}$/
const STOP_PATTERN = /^[a-z0-9-]{1,40}$/
const VERDICTS = new Set(['bien', 'ajustar', 'cambiar'])

/** Only the known fields, each in shape; `null` when it is not a comment. */
export function validateComment(raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const { id, stop, verdict = null, text = '', at, levelId = null, attempts = 0, approved = 0 } = raw
  if (typeof id !== 'string' || !ID_PATTERN.test(id)) return null
  if (typeof stop !== 'string' || !STOP_PATTERN.test(stop)) return null
  if (verdict !== null && !VERDICTS.has(verdict)) return null
  if (typeof text !== 'string' || text.length > MAX_TEXT) return null
  if (!text.trim() && !verdict) return null
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at)) || at.length > 40) return null
  if (levelId !== null && (typeof levelId !== 'string' || levelId.length > 80)) return null
  if (!Number.isInteger(attempts) || !Number.isInteger(approved) || attempts < 0 || approved < 0) return null
  return { id, stop, verdict, text: text.trim(), at, levelId, attempts, approved }
}

export class TourStore {
  #dir
  #maxTours
  #maxComments
  /** One write at a time, so the limits are counted against what is really there. */
  #tail = Promise.resolve()

  constructor(dataDir, { maxTours = 200, maxComments = 500 } = {}) {
    this.#dir = join(dataDir, 'recorridos')
    this.#maxTours = maxTours
    this.#maxComments = maxComments
  }

  /** In the order they were written; the same comment sent twice counts once. */
  async read(code) {
    let text
    try {
      text = await readFile(join(this.#dir, `${code}.jsonl`), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return []
      throw error
    }
    const byId = new Map()
    for (const line of text.split('\n')) {
      try {
        const comment = line ? validateComment(JSON.parse(line)) : null
        if (comment) byId.set(comment.id, comment)
      } catch {
        // a torn line is skipped, never fatal
      }
    }
    return [...byId.values()]
  }

  /** `'ok'` or `'full'`. */
  add(code, comment) {
    const run = this.#tail.then(async () => {
      await mkdir(this.#dir, { recursive: true })
      const known = await this.read(code)
      if (known.some((c) => c.id === comment.id)) return 'ok'
      if (known.length >= this.#maxComments) return 'full'
      if (known.length === 0 && (await readdir(this.#dir)).length >= this.#maxTours) return 'full'
      await appendFile(join(this.#dir, `${code}.jsonl`), JSON.stringify(comment) + '\n')
      return 'ok'
    })
    this.#tail = run.catch(() => undefined)
    return run
  }
}

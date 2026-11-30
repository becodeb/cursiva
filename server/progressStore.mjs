// Anonymous progress snapshots on disk: one JSON file per picture key.
// The key is five hex digits (`client/src/profiles/pictureKey.ts`); nothing about
// the child is stored, only what the client sends under it.
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const KEY_PATTERN = /^[0-9a-f]{5}$/

export function etagOf(buffer) {
  return `"${createHash('sha1').update(buffer).digest('hex')}"`
}

export class ProgressStore {
  #dir
  #maxKeys
  #count = 0
  #locks = new Map()

  constructor(dir, { maxKeys = 20000 } = {}) {
    this.#dir = dir
    this.#maxKeys = maxKeys
  }

  async init() {
    await mkdir(this.#dir, { recursive: true })
    const names = await readdir(this.#dir)
    this.#count = names.filter((n) => n.endsWith('.json')).length
  }

  #file(key) {
    if (!KEY_PATTERN.test(key)) throw new Error('invalid key')
    return join(this.#dir, `${key}.json`)
  }

  /** Runs `task` after every earlier task on the same key, so check-then-write is atomic here. */
  async #exclusive(key, task) {
    const previous = this.#locks.get(key) ?? Promise.resolve()
    const run = previous.then(task, task)
    const tail = run.catch(() => undefined)
    this.#locks.set(key, tail)
    try {
      return await run
    } finally {
      if (this.#locks.get(key) === tail) this.#locks.delete(key)
    }
  }

  /** The stored bytes, or `null` when the key is unknown. */
  async get(key) {
    try {
      return await readFile(this.#file(key))
    } catch (error) {
      if (error?.code === 'ENOENT') return null
      throw error
    }
  }

  /**
   * Writes `body` (a Buffer of JSON) atomically.
   * `precondition`: `{ ifMatch?: string, ifNoneMatch?: '*' }`.
   * Returns `{ status: 'created' | 'updated' | 'precondition_failed' | 'full', etag? }`.
   */
  put(key, body, precondition = {}) {
    const file = this.#file(key)
    return this.#exclusive(key, async () => {
      const current = await this.get(key)
      if (precondition.ifNoneMatch === '*' && current) return { status: 'precondition_failed' }
      if (precondition.ifMatch !== undefined) {
        if (!current || etagOf(current) !== precondition.ifMatch) return { status: 'precondition_failed' }
      }
      if (!current && this.#count >= this.#maxKeys) return { status: 'full' }
      const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
      try {
        await writeFile(tmp, body)
        await rename(tmp, file)
      } catch (error) {
        await unlink(tmp).catch(() => undefined)
        throw error
      }
      if (!current) this.#count += 1
      return { status: current ? 'updated' : 'created', etag: etagOf(body) }
    })
  }

  get count() {
    return this.#count
  }
}

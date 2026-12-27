// What a reviewer writes. Kept on their device first and sent right after, so a bad
// connection loses nothing: whatever could not be sent goes with the next try.
import type { StorageLike } from '../profiles/storage'
import { TOUR_STOPS } from './stops'

export type Verdict = 'bien' | 'ajustar' | 'cambiar'
export const VERDICTS: readonly { readonly id: Verdict; readonly label: string }[] = [
  { id: 'bien', label: 'Está bien' },
  { id: 'ajustar', label: 'Le ajustaría algo' },
  { id: 'cambiar', label: 'Lo cambiaría' },
]
export const verdictLabel = (id: Verdict): string => VERDICTS.find((v) => v.id === id)!.label

export const MAX_COMMENT = 4000

export interface TourComment {
  readonly id: string
  readonly stop: string
  readonly verdict: Verdict | null
  readonly text: string
  readonly at: string
  readonly levelId: string | null
  readonly attempts: number
  readonly approved: number
}

export interface KeptComment extends TourComment {
  /** Not on the server yet. */
  readonly pending?: true
}

const keyOf = (code: string): string => `cursiva.recorrido.${code}`

export interface TourPlace {
  readonly comments: readonly KeptComment[]
  /** Where the reviewer was, by stop id. */
  readonly stop: string | null
}

export function loadPlace(storage: StorageLike, code: string): TourPlace {
  try {
    const raw = JSON.parse(storage.getItem(keyOf(code)) ?? '{}') as Partial<TourPlace> | null
    return {
      comments: Array.isArray(raw?.comments) ? raw.comments.filter((c) => typeof c?.id === 'string' && typeof c.text === 'string') : [],
      stop: typeof raw?.stop === 'string' ? raw.stop : null,
    }
  } catch {
    return { comments: [], stop: null }
  }
}

export function savePlace(storage: StorageLike, code: string, place: TourPlace): void {
  try {
    storage.setItem(keyOf(code), JSON.stringify(place))
  } catch {
    // no room: the comments are still on the screen and on their way
  }
}

/** The server's list and this device's, each comment once, oldest first. */
export function mergeComments(kept: readonly KeptComment[], server: readonly TourComment[]): readonly KeptComment[] {
  const byId = new Map<string, KeptComment>()
  for (const c of kept) byId.set(c.id, c)
  for (const c of server) byId.set(c.id, c)
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at))
}

const urlOf = (code: string): string => `/api/recorrido/${code}`

/** Resolves `null` when it could not be read. */
export async function fetchComments(code: string, send: typeof fetch = fetch): Promise<readonly TourComment[] | null> {
  try {
    const res = await send(urlOf(code))
    if (!res.ok) return null
    const body = (await res.json()) as { comments?: unknown }
    return Array.isArray(body.comments) ? (body.comments as TourComment[]) : null
  } catch {
    return null
  }
}

/** The ids that arrived. */
export async function sendComments(code: string, pending: readonly KeptComment[], send: typeof fetch = fetch): Promise<readonly string[]> {
  const arrived: string[] = []
  for (const { pending: _pending, ...comment } of pending) {
    try {
      const res = await send(urlOf(code), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(comment),
        keepalive: true,
      })
      if (!res.ok) break
      arrived.push(comment.id)
    } catch {
      break
    }
  }
  return arrived
}

/** The comments of each stop, in the order of the tour; stops with none are left out. */
export function byStop(comments: readonly KeptComment[]): readonly { readonly number: number; readonly title: string; readonly comments: readonly KeptComment[] }[] {
  return TOUR_STOPS.flatMap((stop, i) => {
    const own = comments.filter((c) => c.stop === stop.id)
    return own.length > 0 ? [{ number: i + 1, title: stop.title, comments: own }] : []
  })
}

/** Everything as plain text, to paste in a message. */
export function asText(comments: readonly KeptComment[]): string {
  const blocks = byStop(comments).map(({ number, title, comments: own }) =>
    [`${number}. ${title}`, ...own.map((c) => `- ${[c.verdict ? verdictLabel(c.verdict) : null, c.text || null].filter(Boolean).join(': ')}`)].join('\n'),
  )
  return ['Comentarios sobre Cursiva', ...blocks].join('\n\n')
}

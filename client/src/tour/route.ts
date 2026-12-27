// The two links of the reviewer's tour (`docs/33`). `?recorrido=<code>` is the tour itself,
// and with `&comentarios` it opens on what was written. `?parada=<id>` is one stop, shown
// inside the tour's frame.
export const TOUR_CODE = /^[a-z0-9][a-z0-9-]{10,38}[a-z0-9]$/

export type TourRoute =
  | { at: 'tour'; /** `null`: the link lost its end on the way. */ code: string | null; reading: boolean }
  | { at: 'stop'; stopId: string }

export function tourRoute(search: string): TourRoute | null {
  const params = new URLSearchParams(search)
  const code = params.get('recorrido')
  if (code !== null) return { at: 'tour', code: TOUR_CODE.test(code) ? code : null, reading: params.has('comentarios') }
  const stopId = params.get('parada')
  return stopId ? { at: 'stop', stopId } : null
}

/** What a stop tells the tour when it is over. */
export const STOP_DONE = 'cursiva-parada-lista'

/** What the frame reads from the stop when a comment is sent. */
export interface StopContext {
  readonly levelId: string | null
  readonly attempts: number
  readonly approved: number
}

declare global {
  interface Window {
    cursivaStop?: () => StopContext
  }
}

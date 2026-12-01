// What the key screen shows and says after a lookup that did not end in a profile.
// Pure, so the two cases stay distinct and testable: "that key does not exist" (the child
// tapped a wrong picture: the slots shake and the Pulpito shrugs) and "the server cannot be
// reached" (nobody's fault: a small no-signal picture, no shake). Both come with their own
// spoken line, because with the voice muted a child who cannot read gets only the picture.
export type KeyNotice = 'missing' | 'offline' | null

export const KEY_LINE = 'Tocá los cinco dibujos de tu llave.'
export const KEY_MISSING_LINE = 'No encontré esa llave. Probá de nuevo.'
export const KEY_OFFLINE_LINE = 'Ahora no me puedo conectar. Probá más tarde.'

export type KeyCue = 'shrug' | 'nosignal' | null

export interface KeyNoticeView {
  line: string
  cue: KeyCue
  /** Whether the five slots shake. */
  shake: boolean
}

export function keyNoticeView(notice: KeyNotice): KeyNoticeView {
  if (notice === 'missing') return { line: KEY_MISSING_LINE, cue: 'shrug', shake: true }
  if (notice === 'offline') return { line: KEY_OFFLINE_LINE, cue: 'nosignal', shake: false }
  return { line: KEY_LINE, cue: null, shake: false }
}

/** How a lookup ends: a status from the sync layer, a thrown error, or success (null). */
export function noticeAfterLookup(result: KeyNotice | undefined, threw: boolean): KeyNotice {
  if (threw) return 'offline'
  return result === 'missing' || result === 'offline' ? result : null
}

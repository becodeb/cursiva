// The psychopedagogue's comment button. Teacher mode only (`?docente=pulpito`): a child never
// gets this component rendered, so it cannot appear in a child-mode screenshot either.
// A comment is one more event in the activity log (kind `comment`), sent with where she was
// and the last few attempts on that level, so it can be read next to what the child did.
import { useState, type CSSProperties, type PointerEvent, type SyntheticEvent } from 'react'
import { SHEET_PAPER } from '../canvas/TraceCanvas'
import { PAPER_CARD_SHADOW, PAPER_EDGE } from '../puppet/rig'
import { isTeacher } from '../canvas/teacherMode'
import { getLogContext, recentAttempts, type LogContext } from './context'
import type { AttemptSummary } from './events'
import { flushActivityLog, logEvent } from '.'

export const MAX_COMMENT_CHARS = 4000

export interface CommentData {
  text: string
  screen: string | null
  levelId: string | null
  caseId: string | null
  adventure: string | null
  sector: string | null
  lastAttempts: readonly AttemptSummary[]
}

/** The payload of a `comment` event. Pure. */
export function commentData(text: string, context: LogContext, attempts: readonly AttemptSummary[]): CommentData {
  return {
    text: text.trim().slice(0, MAX_COMMENT_CHARS),
    screen: context.screen,
    levelId: context.levelId,
    caseId: context.caseId,
    adventure: context.adventure,
    sector: context.sector,
    lastAttempts: attempts.slice(-5),
  }
}

export interface CommentButtonProps {
  /** Tests pass it; the app reads the teacher flag. */
  teacher?: boolean
}

export default function CommentButton({ teacher }: CommentButtonProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [thanks, setThanks] = useState(false)
  if (!(teacher ?? isTeacher())) return null

  // Nothing typed or tapped here may reach the tracing canvas underneath.
  const contain = (event: SyntheticEvent): void => event.stopPropagation()
  const containPointer = (event: PointerEvent): void => event.stopPropagation()

  const send = (): void => {
    if (!text.trim()) return
    const context = getLogContext()
    logEvent('comment', { ...commentData(text, context, recentAttempts(context.levelId)) })
    flushActivityLog()
    setText('')
    setOpen(false)
    setThanks(true)
    setTimeout(() => setThanks(false), 2500)
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          data-comment-button=""
          data-paper-card=""
          className="cv-paper-btn"
          style={BUTTON}
          onClick={() => setOpen(true)}
          aria-label="Dejar un comentario"
        >
          Comentar
        </button>
      )}
      {thanks && (
        <div role="status" style={THANKS}>
          ¡Gracias! Comentario guardado.
        </div>
      )}
      {open && (
        <div
          data-comment-dialog=""
          role="dialog"
          aria-modal="true"
          aria-label="Comentario"
          style={OVERLAY}
          onPointerDown={containPointer}
          onPointerMove={containPointer}
          onPointerUp={containPointer}
          onTouchStart={contain}
          onTouchMove={contain}
          onTouchEnd={contain}
          onClick={contain}
        >
          <div style={SHEET}>
            <label htmlFor="cv-comment-text" style={LABEL}>
              ¿Qué notaste en esta parte?
            </label>
            <textarea
              id="cv-comment-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX_COMMENT_CHARS}
              rows={7}
              style={TEXTAREA}
              autoFocus
            />
            <div style={ROW}>
              <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button type="button" data-paper-card="" className="cv-paper-btn cv-paper-btn--go" onClick={send} disabled={!text.trim()}>
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// Adults only, so it may use words: the same sheet, edge and buttons as the grown-ups' area.
const INK = '#22303a'
const BUTTON: CSSProperties = { position: 'fixed', right: 8, bottom: 52, zIndex: 9998 }
const CARD: CSSProperties = {
  border: `3px solid ${PAPER_EDGE}`,
  borderRadius: 22,
  background: SHEET_PAPER,
  boxShadow: PAPER_CARD_SHADOW,
  color: INK,
  fontWeight: 800,
}
const THANKS: CSSProperties = {
  ...CARD,
  position: 'fixed',
  left: '50%',
  bottom: 24,
  transform: 'translateX(-50%)',
  zIndex: 10001,
  padding: '12px 20px',
  fontSize: 17,
}
const OVERLAY: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 10000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(20,30,28,0.55)',
  touchAction: 'none',
}
const SHEET: CSSProperties = {
  ...CARD,
  width: 'min(560px, 92vw)',
  boxSizing: 'border-box',
  maxHeight: '90dvh',
  padding: 20,
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  touchAction: 'auto',
}
const LABEL: CSSProperties = { fontSize: 22, fontWeight: 800 }
const TEXTAREA: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  minHeight: 140,
  padding: 12,
  fontSize: 18,
  fontWeight: 600,
  border: `3px solid ${PAPER_EDGE}`,
  borderRadius: 16,
  background: '#ffffff',
  color: INK,
  resize: 'vertical',
  outlineColor: '#3e9a7f',
}
const ROW: CSSProperties = { display: 'flex', gap: 12, justifyContent: 'flex-end' }

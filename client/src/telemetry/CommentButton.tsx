// The psychopedagogue's comment button. Teacher mode only (`?docente=pulpito`): a child never
// gets this component rendered, so it cannot appear in a child-mode screenshot either.
// A comment is one more event in the activity log (kind `comment`), sent with where she was
// and the last few attempts on that level, so it can be read next to what the child did.
import { useState, type CSSProperties, type PointerEvent, type SyntheticEvent } from 'react'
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
              <button type="button" data-paper-card="" style={SECONDARY} onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button type="button" data-paper-card="" style={PRIMARY} onClick={send} disabled={!text.trim()}>
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const PAPER = '#fdfcf7'
const INK = '#1a1a1a'
const FACE: CSSProperties = {
  border: `2px solid ${INK}`,
  borderRadius: 12,
  background: PAPER,
  color: '#1e293b',
  font: '600 15px system-ui, sans-serif',
  boxShadow: '3px 5px 0 rgba(26,26,26,0.35)',
  cursor: 'pointer',
}
const BUTTON: CSSProperties = { ...FACE, position: 'fixed', right: 8, bottom: 52, zIndex: 9998, padding: '10px 14px', minHeight: 44 }
const THANKS: CSSProperties = {
  ...FACE,
  position: 'fixed',
  left: '50%',
  bottom: 24,
  transform: 'translateX(-50%)',
  zIndex: 10001,
  padding: '10px 16px',
  cursor: 'default',
}
const OVERLAY: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 10000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(30,41,59,0.45)',
  touchAction: 'none',
}
const SHEET: CSSProperties = {
  ...FACE,
  cursor: 'default',
  width: 'min(560px, 92vw)',
  maxHeight: '90dvh',
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  touchAction: 'auto',
}
const LABEL: CSSProperties = { fontSize: 18, fontWeight: 700 }
const TEXTAREA: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  minHeight: 140,
  padding: 10,
  fontSize: 17,
  fontFamily: 'system-ui, sans-serif',
  border: `2px solid ${INK}`,
  borderRadius: 8,
  background: '#ffffff',
  color: '#1e293b',
  resize: 'vertical',
}
const ROW: CSSProperties = { display: 'flex', gap: 12, justifyContent: 'flex-end' }
const SECONDARY: CSSProperties = { ...FACE, padding: '10px 16px', minHeight: 44 }
const PRIMARY: CSSProperties = { ...FACE, padding: '10px 20px', minHeight: 44, background: '#f2d377' }

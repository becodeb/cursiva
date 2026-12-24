// The letters a child has written, in their own stroke, in a row: no word anywhere. Used
// on the notebook's first page and at the closing of a letter, where the new one grows in.
import { SHEET_PAPER } from '../canvas/TraceCanvas'
import { PAPER_CARD_SHADOW, PAPER_EDGE } from '../puppet/rig'
import { canAutoSpeak, speak } from '../voice/narrator'
import { spokenLetter } from '../levels/notebookLevels'
import { strokeBox } from '../zoo/letterStrip'
import type { Writing } from '../zoo/notebookWriting'
import { strokePath } from './NotebookKeepsake'

export const LETTER_STRIP_CSS = `
.cv-letter-strip { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
.cv-letter-chip { box-sizing: border-box; flex: none; width: var(--cv-letter-chip, clamp(40px, 8dvh, 64px)); height: var(--cv-letter-chip, clamp(40px, 8dvh, 64px)); padding: 4px; border: 3px solid ${PAPER_EDGE}; border-radius: 14px; background: ${SHEET_PAPER}; box-shadow: ${PAPER_CARD_SHADOW}; cursor: pointer; }
.cv-letter-strip > span.cv-letter-chip { display: block; }
.cv-letter-chip svg { width: 100%; height: 100%; display: block; }
.cv-letter-chip--new { animation: cv-letter-grow 1.1s cubic-bezier(0.34, 1.56, 0.64, 1) var(--cv-letter-delay, 0s) both; }
@keyframes cv-letter-grow {
  0% { transform: scale(0); opacity: 0; box-shadow: 0 0 0 0 rgba(242, 211, 119, 0); }
  60% { transform: scale(1.3); opacity: 1; box-shadow: 0 0 0 10px rgba(242, 211, 119, 0.9); }
  100% { transform: scale(1); opacity: 1; box-shadow: 0 0 0 4px rgba(242, 211, 119, 0.7); }
}
@media (prefers-reduced-motion: reduce) { .cv-letter-chip--new { animation: none; box-shadow: 0 0 0 4px rgba(242, 211, 119, 0.9); } }
`

/** One letter, written the way this child wrote it. */
export function LetterInk({ writing, color = '#22303a' }: { writing: Writing; color?: string }) {
  const { viewBox, strokeWidth } = strokeBox(writing)
  return (
    <svg viewBox={viewBox} aria-hidden="true" data-cv-picture="true">
      {writing.strokes.map((stroke, i) => (
        <path key={i} d={strokePath(stroke)} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

export interface LetterStripProps {
  letters: readonly Writing[]
  /** Letters that grow in (just learned, not yet opened in the notebook). */
  fresh?: readonly string[]
  /** Seconds before a fresh letter starts growing (after the writing finished drawing). */
  delay?: number
  /** Chips are buttons that say the letter; off inside another button (the keepsake page). */
  interactive?: boolean
}

export default function LetterStrip({ letters, fresh = [], delay = 0, interactive = true }: LetterStripProps) {
  if (letters.length === 0) return null
  const Root = interactive ? 'div' : 'span'
  return (
    <Root className="cv-letter-strip" role="group" aria-label="Mis letras" data-cv-letter-strip={letters.map((l) => l.key).join('')}>
      {letters.map((writing) => {
        const isNew = fresh.includes(writing.key)
        const className = isNew ? 'cv-letter-chip cv-letter-chip--new' : 'cv-letter-chip'
        const style = isNew && delay ? ({ '--cv-letter-delay': `${delay}s` } as React.CSSProperties) : undefined
        if (!interactive) {
          return (
            <span key={writing.key} data-cv-letter={writing.key} className={className} style={style}>
              <LetterInk writing={writing} />
            </span>
          )
        }
        return (
          <button
            key={writing.key}
            type="button"
            data-paper-tap=""
            data-cv-letter={writing.key}
            className={className}
            style={style}
            aria-label={writing.key}
            onClick={() => {
              if (canAutoSpeak()) speak(spokenLetter(writing.key))
            }}
          >
            <LetterInk writing={writing} />
          </button>
        )
      })}
    </Root>
  )
}

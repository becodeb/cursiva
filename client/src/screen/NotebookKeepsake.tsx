// A finished word, on the page where it now lives: the child's own stroke writes
// itself again, the animal they rescued reacts, and it goes into the notebook. The
// reward of the letter stage is this line, not a star (`docs/25` 4.5).
import { useEffect, useMemo, useRef, useState } from 'react'
import { OCTOPUS_EMPTY_HANDED_ART, ZOO_ANIMAL_ART } from '../detective/assets'
import { WORD_ART } from '../detective/wordArt'
import type { LevelConfig } from '../levels/types'
import { ArtImg } from '../puppet/ArtFigure'
import { useNarration } from '../voice/useNarration'
import { prefersReducedMotion } from '../canvas/Tentacle'
import { loadWritings, type Writing } from '../zoo/notebookWriting'
import { smoothStrokePath } from '../zoo/tracedLine'
import NotebookPaper, { NotebookFrame, NotebookRule } from './NotebookPaper'
import LetterStrip, { LETTER_STRIP_CSS } from './LetterStrip'
import { learnedLetters } from '../zoo/letterStrip'

const KEEPSAKE_CSS = `
${LETTER_STRIP_CSS}
/* The child's letters between the Pulpito and the animal; in portrait they sit above both. */
.cv-keepsake-letters { position: absolute; left: calc(6% + 34dvh + 2%); right: calc(6% + 34dvh + 2%); bottom: 4%; pointer-events: none; --cv-letter-chip: clamp(44px, 9dvh, 72px); }
@media (orientation: portrait) { .cv-keepsake-letters { left: 6%; right: 6%; bottom: calc(3% + 34dvh + 1.5dvh); } }
.cv-keepsake { position: relative; height: 100dvh; width: 100vw; overflow: hidden; }
.cv-keepsake-stage { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: none; background: none; cursor: pointer; display: block; }
.cv-keepsake-stage > svg { position: absolute; left: 4%; right: 4%; top: 2%; width: 92%; height: 66%; display: block; }
.cv-keepsake-animal { position: absolute; left: 6%; bottom: 3%; height: 34dvh; aspect-ratio: 1 / 1; pointer-events: none; }
.cv-keepsake-octopus { position: absolute; right: 6%; bottom: 3%; height: 34dvh; aspect-ratio: 1 / 1; pointer-events: none; }
.cv-keepsake-animal > *, .cv-keepsake-octopus > * { display: block; width: 100%; height: 100%; }
.cv-keepsake-ink { stroke-dasharray: 1 1; stroke-dashoffset: 1; animation: cv-keepsake-write 2.6s ease-in-out 0.3s forwards; }
@keyframes cv-keepsake-write { to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) { .cv-keepsake-ink { animation: none; stroke-dashoffset: 0; } }
`

const HOLD_MS = 5200
const CALM_HOLD_MS = 3600

export function keepsakeLine(word: string, onSign = false): string {
  if (onSign) return `¡Escribiste ${word} en el cartel! ¡Mirá qué lindo te quedó!`
  return `¡Escribiste ${word}! ¡Mirá qué lindo te quedó!`
}

/** The end of a sitting says it is one: the map keeps the next letter for later. */
export function sittingEndLine(named: string): string {
  return `¡Escribiste ${named}! Ya son amigos. La vamos a practicar juntos, de a poquito.`
}

/** What is said over the keepsake: a word that ends a sitting still says the word it wrote. */
export function keepsakeNarration(word: string, onSign: boolean, sittingEndNamed?: string): string {
  if (sittingEndNamed === undefined) return keepsakeLine(word, onSign)
  return word.length === 1 ? sittingEndLine(sittingEndNamed) : `${keepsakeLine(word, onSign)} Ahora volvemos al mapa.`
}

export function strokePath(stroke: Writing['strokes'][number]): string {
  return smoothStrokePath(stroke)
}

/** A window around the writing, the rule's lines kept in it. */
export function writingViewBox(writing: Writing, margin = 40): string {
  const points = writing.strokes.flat()
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const left = Math.min(...xs) - margin
  const width = Math.max(...xs) - Math.min(...xs) + margin * 2
  const top = Math.min(Math.min(...ys), 300) - margin
  const bottom = Math.max(Math.max(...ys), 420) + margin
  return `${left.toFixed(0)} ${top.toFixed(0)} ${width.toFixed(0)} ${(bottom - top).toFixed(0)}`
}

export interface NotebookKeepsakeProps {
  level: LevelConfig
  onDone: () => void
  /** Tests pin it: there is no `localStorage` under `renderToString`. */
  writing?: Writing | null
}

export default function NotebookKeepsake({ level, onDone, writing }: NotebookKeepsakeProps) {
  const word = level.notebook?.text ?? ''
  const [shown] = useState(() => writing ?? loadWritings()[word] ?? null)
  const [calm] = useState(prefersReducedMotion)
  const sittingEnd = level.notebook?.sittingEnd
  const onSign = level.notebook?.surface === 'sign'
  useNarration(keepsakeNarration(word, onSign, sittingEnd?.named))
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  useEffect(() => {
    const done = window.setTimeout(() => doneRef.current(), calm ? CALM_HOLD_MS : HOLD_MS)
    return () => window.clearTimeout(done)
  }, [calm])
  // Every letter written so far, the one just learned growing in once its ink has dried.
  const [letters] = useState(() => {
    const all = { ...loadWritings(), ...(shown ? { [shown.key]: shown } : {}) }
    return learnedLetters(all)
  })
  const justLearned = word.length === 1 ? [word] : []
  const viewBox = useMemo(() => (shown ? writingViewBox(shown) : '0 240 1000 240'), [shown])
  return (
    <main className="cv-keepsake" data-cv-keepsake={word}>
      <style>{KEEPSAKE_CSS}</style>
      <NotebookPaper sign={onSign} />
      <button type="button" className="cv-keepsake-stage" aria-label="Seguir" onClick={() => doneRef.current()}>
        <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <NotebookRule sign={onSign} />
          {shown?.strokes.map((stroke, i) => (
            <path
              key={i}
              className="cv-keepsake-ink"
              d={strokePath(stroke)}
              pathLength={1}
              fill="none"
              stroke="#22303a"
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>
        <NotebookFrame sign={onSign} />
        <span className="cv-keepsake-letters">
          <LetterStrip letters={onSign ? [] : letters} fresh={calm ? [] : justLearned} delay={3.1} interactive={false} />
        </span>
        <span className="cv-keepsake-octopus">
          <ArtImg art={OCTOPUS_EMPTY_HANDED_ART} still={calm} entrance={{ act: 'cheer', seconds: 3 }} />
        </span>
        <span className="cv-keepsake-animal">
          <ArtImg art={WORD_ART[word] ?? sittingEnd?.animal ?? level.notebook?.animal ?? ZOO_ANIMAL_ART.tortuga} still={calm} holding="cheer" />
        </span>
      </button>
    </main>
  )
}

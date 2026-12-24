// A page of the notebook (`zoo/practicePath.ts`): a paper strip over each of its lines that
// says where the child is, and the short celebration with a figurita when the page is done.
// No red, no count of mistakes: the dots only fill in.
import { useEffect, useRef, useState } from 'react'
import { OCTOPUS_EMPTY_HANDED_ART } from '../detective/assets'
import { ArtImg } from '../puppet/ArtFigure'
import { PAPER_CARD_SHADOW, PAPER_EDGE } from '../puppet/rig'
import { prefersReducedMotion } from '../canvas/Tentacle'
import { useNarration } from '../voice/useNarration'
import { loadWritings } from '../zoo/notebookWriting'
import { learnedLetters } from '../zoo/letterStrip'
import { PAGE_DONE_LINE, PAGE_DONE_NARRATION, pageTitle } from '../zoo/practicePath'
import { stickerFor } from '../zoo/stickers'
import StickerCard, { STICKER_CSS } from './StickerCard'
import NotebookPaper, { NotebookFrame } from './NotebookPaper'
import LetterStrip, { LETTER_STRIP_CSS } from './LetterStrip'

const PAGE_CSS = `
.cv-page-head { position: fixed; top: max(6px, env(safe-area-inset-top)); left: clamp(84px, 9vw, 130px); z-index: 30; display: flex; align-items: center; gap: 10px; padding: 5px 16px 6px; border-radius: 14px; border: 3px solid ${PAPER_EDGE}; background: #fff4d8; box-shadow: ${PAPER_CARD_SHADOW}; color: #22303a; font-weight: 800; font-size: clamp(13px, 2.4dvh, 18px); pointer-events: none; white-space: nowrap; }
.cv-page-dots { display: flex; gap: 6px; }
.cv-page-dot { width: 12px; height: 12px; border-radius: 50%; border: 2px solid #c98a4a; background: transparent; box-sizing: border-box; }
.cv-page-dot--done { background: #3e9a7f; border-color: #2f7a64; }
.cv-page-dot--now { background: #c98a4a; border-color: #c98a4a; }
.cv-page-done { position: relative; height: 100dvh; width: 100vw; overflow: hidden; }
.cv-page-done-stage { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: none; background: none; cursor: pointer; display: block; }
.cv-page-done-line { position: absolute; left: 12%; right: 12%; top: 9%; margin: 0; text-align: center; font-weight: 900; font-size: clamp(24px, 6.4dvh, 56px); color: #22303a; }
.cv-page-done-sticker { position: absolute; left: 50%; top: 25%; height: 42dvh; transform: translateX(-50%); display: block; }
.cv-page-done-letters { position: absolute; left: calc(6% + 34dvh + 2%); right: 10%; bottom: 6%; display: flex; justify-content: center; pointer-events: none; --cv-letter-chip: clamp(44px, 9dvh, 72px); }
.cv-page-done-octopus { position: absolute; left: 6%; bottom: 3%; height: 34dvh; aspect-ratio: 1 / 1; pointer-events: none; }
.cv-page-done-octopus > * { display: block; width: 100%; height: 100%; }
${LETTER_STRIP_CSS}
${STICKER_CSS}
`

const HOLD_MS = 5200
const CALM_HOLD_MS = 3600

/** The strip over a line of the page: its number, its theme and `index` of `total` dots. */
export function PageHeader({ number, theme, index, total }: { number: number; theme: string | null; index: number; total: number }) {
  const title = theme ? `${pageTitle(number)}: ${theme}` : pageTitle(number)
  return (
    <div className="cv-page-head" data-cv-page-head="" role="status" aria-label={`${title}, renglón ${index + 1} de ${total}`}>
      <style>{PAGE_CSS}</style>
      <span>{title}</span>
      <span className="cv-page-dots" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`cv-page-dot${i < index ? ' cv-page-dot--done' : i === index ? ' cv-page-dot--now' : ''}`} />
        ))}
      </span>
    </div>
  )
}

export interface PageDoneProps {
  number: number
  onDone: () => void
}

/** The page is finished: its figurita, the letters the child already has, a tap or a few seconds to go on. */
export default function PageDone({ number, onDone }: PageDoneProps) {
  const [calm] = useState(prefersReducedMotion)
  useNarration(PAGE_DONE_NARRATION)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), calm ? CALM_HOLD_MS : HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [calm])
  const [letters] = useState(() => learnedLetters(loadWritings()))
  return (
    <main className="cv-page-done" data-cv-page-done="">
      <style>{PAGE_CSS}</style>
      <NotebookPaper />
      <button type="button" className="cv-page-done-stage" aria-label="Seguir" onClick={() => doneRef.current()}>
        <p className="cv-page-done-line">{PAGE_DONE_LINE}</p>
        <NotebookFrame />
        <span className="cv-page-done-sticker" data-cv-page-sticker="">
          <StickerCard sticker={stickerFor(number)} fresh={!calm} />
        </span>
        <span className="cv-page-done-letters">
          <LetterStrip letters={letters} fresh={[]} interactive={false} />
        </span>
        <span className="cv-page-done-octopus">
          <ArtImg art={OCTOPUS_EMPTY_HANDED_ART} still={calm} entrance={{ act: 'cheer', seconds: 3 }} />
        </span>
      </button>
    </main>
  )
}

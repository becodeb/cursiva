// The notebook page of the day (`zoo/dailyPage.ts`): a paper strip over each of its levels
// that says where the child is (three dots), and the short celebration when the page is done.
// No red, no count of mistakes: the dots only fill in.
import { useEffect, useRef, useState } from 'react'
import { OCTOPUS_EMPTY_HANDED_ART } from '../detective/assets'
import { ArtImg } from '../puppet/ArtFigure'
import { prefersReducedMotion } from '../canvas/Tentacle'
import { useNarration } from '../voice/useNarration'
import { loadWritings } from '../zoo/notebookWriting'
import { learnedLetters } from '../zoo/letterStrip'
import { PAGE_DONE_LINE, PAGE_TITLE } from '../zoo/dailyPage'
import NotebookPaper, { NotebookFrame } from './NotebookPaper'
import LetterStrip, { LETTER_STRIP_CSS } from './LetterStrip'

const PAGE_CSS = `
.cv-page-head { position: fixed; top: max(6px, env(safe-area-inset-top)); left: clamp(84px, 9vw, 130px); z-index: 30; display: flex; align-items: center; gap: 10px; padding: 5px 16px 6px; border-radius: 10px 10px 12px 9px; background: #fdf6df; box-shadow: 0 2px 0 #d9c9a0, 0 3px 8px rgba(60, 40, 10, 0.22); color: #4a3a22; font-weight: 800; font-size: clamp(13px, 2.4dvh, 18px); pointer-events: none; white-space: nowrap; }
.cv-page-dots { display: flex; gap: 6px; }
.cv-page-dot { width: 12px; height: 12px; border-radius: 50%; border: 2px solid #8a6a3c; background: transparent; box-sizing: border-box; }
.cv-page-dot--done { background: #8a6a3c; }
.cv-page-dot--now { background: #f2b84b; border-color: #8a6a3c; }
.cv-page-done { position: relative; height: 100dvh; width: 100vw; overflow: hidden; }
.cv-page-done-stage { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: none; background: none; cursor: pointer; display: block; }
.cv-page-done-line { position: absolute; left: 12%; right: 12%; top: 22%; margin: 0; text-align: center; font-weight: 900; font-size: clamp(30px, 9dvh, 76px); color: #4a3a22; }
.cv-page-done-sub { position: absolute; left: 12%; right: 12%; top: calc(22% + clamp(44px, 13dvh, 100px)); margin: 0; text-align: center; font-weight: 700; font-size: clamp(16px, 3.6dvh, 28px); color: #7a6240; }
.cv-page-done-letters { position: absolute; left: 14%; right: 14%; top: 52%; display: flex; justify-content: center; pointer-events: none; --cv-letter-chip: clamp(44px, 9dvh, 72px); }
.cv-page-done-octopus { position: absolute; left: 6%; bottom: 3%; height: 34dvh; aspect-ratio: 1 / 1; pointer-events: none; }
.cv-page-done-octopus > * { display: block; width: 100%; height: 100%; }
${LETTER_STRIP_CSS}
`

const HOLD_MS = 5200
const CALM_HOLD_MS = 3600

/** The strip over a level of the page: the title and `index` of `total` dots. */
export function PageHeader({ index, total }: { index: number; total: number }) {
  return (
    <div className="cv-page-head" data-cv-page-head="" role="status" aria-label={`${PAGE_TITLE}, ${index + 1} de ${total}`}>
      <style>{PAGE_CSS}</style>
      <span>{PAGE_TITLE}</span>
      <span className="cv-page-dots" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`cv-page-dot${i < index ? ' cv-page-dot--done' : i === index ? ' cv-page-dot--now' : ''}`} />
        ))}
      </span>
    </div>
  )
}

export interface PageDoneProps {
  onDone: () => void
}

/** The page is finished: one line, the letters the child already has, a tap or a few seconds to go on. */
export default function PageDone({ onDone }: PageDoneProps) {
  const [calm] = useState(prefersReducedMotion)
  useNarration(PAGE_DONE_LINE)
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
        <p className="cv-page-done-sub">Tu mano ya está calentita.</p>
        <NotebookFrame />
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

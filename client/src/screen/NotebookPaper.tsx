// The detective's notebook as a place: one cut-paper page on the desk, drawn in
// code. Calm on purpose: letters are written on it, so it holds still and asks for
// nothing (`docs/01` §5). The page colour is `SHEET_PAPER`, so the canvas's base rect
// disappears into it. No `url(#)`, mask or filter (`canvas/TraceCanvas.tsx`).
import { SHEET_PAPER } from '../canvas/TraceCanvas'
import { PAPER_SHADOW_FILL } from '../puppet/rig'

const DESK = '#b98d5e'
const DESK_DARK = '#a57c50'
const RING = '#6f7d8c'
const RING_LIGHT = '#c5ced8'

export const NOTEBOOK_PAPER_CSS = `
.cv-nb-paper, .cv-nb-frame { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.cv-nb-paper { background: ${SHEET_PAPER}; }
.cv-nb-frame svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cv-nb-rings { position: absolute; left: 1.2%; top: 4%; bottom: 4%; width: clamp(16px, 2.6vw, 30px); display: flex; flex-direction: column; justify-content: space-around; }
.cv-nb-ring { height: clamp(9px, 1.6dvh, 13px); border-radius: 999px; background: ${RING}; box-shadow: inset 0 -3px 0 ${RING_LIGHT}; }
`

/** Cut by hand: the corners are not quite square and the edges not quite straight. */
const PAGE = '3.2 2.2L40 1.7L71 2.3L97.4 1.9L97.9 34L97.3 68L97.7 97.8L62 98.3L30 97.7L3 98.2L3.6 62L2.9 30Z'
const FOLD = '97.9,84 97.7,97.8 88,98'

// The enclosure sign (part 2): the same page-on-a-desk idea, as a pale wooden board on
// the grass. Planks are a CSS gradient and the edge a stroke: no `url(#)`.
const GRASS = '#a9cf8c'
const WOOD = '#f0d9a6'
const WOOD_PLANK = '#e6c88c'
const WOOD_EDGE = '#9a6636'
const NAIL = '#6b4a2b'

export const SIGN_BOARD_CSS = `
.cv-nb-paper--sign { background: ${WOOD} repeating-linear-gradient(0deg, transparent 0, transparent 31.6%, ${WOOD_PLANK} 31.6%, ${WOOD_PLANK} 32.2%); }
.cv-sign-nail { position: absolute; width: clamp(8px, 1.4vw, 14px); aspect-ratio: 1; border-radius: 50%; background: ${NAIL}; box-shadow: inset 0 -2px 0 rgba(255,255,255,0.25); }
`

/** The page, under the canvas; or, with `sign`, the board. */
export default function NotebookPaper({ sign = false }: { sign?: boolean }) {
  return (
    <div className={sign ? 'cv-nb-paper cv-nb-paper--sign' : 'cv-nb-paper'} aria-hidden="true" data-cv-notebook-paper="">
      <style>{NOTEBOOK_PAPER_CSS}</style>
      {sign && <style>{SIGN_BOARD_CSS}</style>}
    </div>
  )
}

/** Cut by hand, like the page. */
const BOARD = '2.8 3.6L30 2.6L70 3.2L97.2 2.8L97.6 50L97 96.8L65 97.4L30 96.6L2.6 97.2L3.2 50Z'

/** The grass around the board, over the canvas. Same even-odd hole as the desk. */
function SignFrame() {
  return (
    <div className="cv-nb-frame" aria-hidden="true" data-cv-sign-frame="">
      <style>{SIGN_BOARD_CSS}</style>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d={`M0 0H100V100H0Z M${BOARD}`} fill={PAPER_SHADOW_FILL} fillRule="evenodd" transform="translate(0.5 0.9)" />
        <path d={`M0 0H100V100H0Z M${BOARD}`} fill={GRASS} fillRule="evenodd" />
        <path d={`M${BOARD}`} fill="none" stroke={WOOD_EDGE} strokeWidth={9} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* On the sides, clear of the buttons in the corners. */}
      <span className="cv-sign-nail" style={{ left: '4%', top: '30%' }} />
      <span className="cv-sign-nail" style={{ left: '4%', top: '62%' }} />
      <span className="cv-sign-nail" style={{ right: '4%', top: '30%' }} />
      <span className="cv-sign-nail" style={{ right: '4%', top: '62%' }} />
    </div>
  )
}

/** The desk around the page, over the canvas: the rule runs past the screen's edge,
 *  and this is what makes it stop where the paper stops. An even-odd hole, so no
 *  mask (`canvas/TraceCanvas.tsx`'s ban). Goes after the canvas in the document. */
export function NotebookFrame({ sign = false }: { sign?: boolean }) {
  if (sign) return <SignFrame />
  return (
    <div className="cv-nb-frame" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d={`M0 0H100V100H0Z M${PAGE}`} fill={PAPER_SHADOW_FILL} fillRule="evenodd" transform="translate(0.5 0.9)" />
        <path d={`M0 0H100V100H0Z M${PAGE}`} fill={DESK} fillRule="evenodd" />
        <polygon points={FOLD} fill={DESK_DARK} opacity={0.45} />
      </svg>
      <div className="cv-nb-rings">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="cv-nb-ring" />
        ))}
      </div>
    </div>
  )
}

/** The three zones, across whatever the screen shows of the page. In sheet units:
 *  the same lines `canvas/TraceCanvas.tsx` draws, carried past the sheet's edge. */
export function NotebookRule({ tint = true, sign = false }: { tint?: boolean; sign?: boolean }) {
  const line = { x1: -3000, x2: 4000 }
  // Painted on the board: the same three lines, in brown.
  const c = sign
    ? { tint: '#f6e7c3', top: '#c9a974', mid: '#b88d57', base: '#8a5a2b' }
    : { tint: '#e8f2f7', top: '#a9b6c4', mid: '#8fb6cf', base: '#5d7185' }
  return (
    <g pointerEvents="none" data-cv-notebook-rule="">
      {tint && <rect x={-3000} y={300} width={7000} height={120} fill={c.tint} />}
      <line {...line} y1={180} y2={180} stroke={c.top} strokeWidth={2} strokeDasharray="10 9" />
      <line {...line} y1={300} y2={300} stroke={c.mid} strokeWidth={2.5} />
      <line {...line} y1={420} y2={420} stroke={c.base} strokeWidth={3.5} />
    </g>
  )
}

/** The rule as it first shows up in a scene (`docs/25` 4.2): over a drawing, each
 *  line carries a pale edge so it reads whatever is under it. */
export function PeekingRule() {
  const line = { x1: -3000, x2: 4000 }
  const pair = (y: number, width: number) => (
    <g key={y}>
      <line {...line} y1={y} y2={y} stroke="#fffdf5" strokeWidth={width + 4} opacity={0.85} />
      <line {...line} y1={y} y2={y} stroke="#46596b" strokeWidth={width} />
    </g>
  )
  return (
    <g pointerEvents="none" data-cv-peeking-rule="">
      {pair(300, 2)}
      {pair(420, 3)}
    </g>
  )
}

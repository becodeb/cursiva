// The detective's notebook as a place: one cut-paper page on the desk, drawn in
// code. Calm on purpose: letters are written on it, so it holds still and asks for
// nothing (`docs/01` §5). The page colour is `SHEET_PAPER`, so the canvas's base rect
// disappears into it. No `url(#)`, mask or filter (`canvas/TraceCanvas.tsx`).
import { SHEET_PAPER } from '../canvas/TraceCanvas'
import { PAPER_SHADOW_FILL } from '../puppet/rig'

const DESK = '#c99b63'
/** The cover is the green of the notebook drawn on the buttons (`puppet/chrome.ts`, `PAD`). */
const COVER = '#3e9a7f'
const COVER_LIGHT = '#57b093'
const RING = '#97a3a4'
const RING_LIGHT = '#dfe4e2'
const HOLE = '#c9bb96'

export const NOTEBOOK_PAPER_CSS = `
.cv-nb-paper, .cv-nb-frame { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.cv-nb-paper { background: ${SHEET_PAPER}; }
.cv-nb-frame svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cv-nb-rings { position: absolute; left: 0.9%; top: 5%; bottom: 5%; width: 5.4%; display: flex; flex-direction: column; justify-content: space-around; }
.cv-nb-ring { position: relative; height: clamp(9px, 1.7dvh, 14px); border-radius: 999px; background: ${RING_LIGHT}; box-shadow: inset 0 -4px 0 ${RING}, 2px 3px 0 rgba(16,28,24,.3); }
.cv-nb-ring::before { content: ""; position: absolute; right: -5px; top: 50%; width: clamp(12px, 2.3dvh, 19px); aspect-ratio: 1; border-radius: 50%; background: ${HOLE}; transform: translateY(-50%); z-index: -1; }
`

/** Cut by hand: the corners are not quite square and the edges not quite straight. */
const PAGE = '4.4 3L40 2.6L71 3.1L96.4 2.7L96.8 34L96.3 68L96.6 96.4L62 96.9L30 96.4L4.3 96.8L4.7 62L4.2 30Z'
/** The cover the pages lie on, and what shows of the desk around it. */
const COVER_EDGE = '1.7 1.1L50 0.8L98.5 1.2L98.8 50L98.4 98.9L50 99.2L1.5 98.8L1.3 50Z'
/** The pages still to be written, showing past the right and lower edges of this one. */
const PAGES_UNDER = [
  { d: '4.4 3L40 2.6L71 3.1L97.6 3.6L97.9 34L97.5 68L97.8 97.9L62 98.3L30 97.9L5 98.2L4.3 96.8L4.7 62L4.2 30Z', fill: '#e2d3ac' },
  { d: '4.4 3L40 2.6L71 3.1L97 3.2L97.3 34L96.9 68L97.2 97.2L62 97.6L30 97.2L4.7 97.5L4.3 96.8L4.7 62L4.2 30Z', fill: '#f4ebd0' },
] as const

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
        <path d={`M0 0H100V100H0Z M${COVER_EDGE}`} fill={DESK} fillRule="evenodd" />
        <path d={`M${COVER_EDGE} M${PAGE}`} fill={COVER} fillRule="evenodd" />
        <path d={`M${COVER_EDGE}`} fill="none" stroke={COVER_LIGHT} strokeWidth={3} vectorEffect="non-scaling-stroke" />
        {PAGES_UNDER.map(({ d, fill }) => (
          <path key={fill} d={`M${d} M${PAGE}`} fill={fill} fillRule="evenodd" />
        ))}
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
    ? { band: '#f8ecce', shade: '#cfae74', top: '#c08c4c', mid: '#c9a56a', base: '#8a5a2b' }
    : { band: '#d3ece3', shade: '#b9cfc4', top: '#d2b27a', mid: '#8cc9b6', base: '#2f7a64' }
  return (
    <g pointerEvents="none" data-cv-notebook-rule="">
      {/* The writing band is a strip of coloured paper glued on the page: its lower edge
          is the line the letters stand on, and its shadow falls below it. */}
      {tint && <rect x={-3000} y={424} width={7000} height={6} fill={c.shade} />}
      {tint && <rect x={-3000} y={300} width={7000} height={120} fill={c.band} />}
      <line {...line} y1={180} y2={180} stroke={c.top} strokeWidth={3} strokeDasharray="14 12" />
      <line {...line} y1={300} y2={300} stroke={c.mid} strokeWidth={4} />
      <line {...line} y1={420} y2={420} stroke={c.base} strokeWidth={5} />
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
      <line {...line} y1={y} y2={y} stroke="#2f7a64" strokeWidth={width} />
    </g>
  )
  return (
    <g pointerEvents="none" data-cv-peeking-rule="">
      {pair(300, 2)}
      {pair(420, 3)}
    </g>
  )
}

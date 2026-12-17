// The enclosure signs on the map (`zoo/signs.ts`): a small wooden board by each animal that
// has one. Blank and smudged where the rain erased it, the child's own ink once written.
// Drawn in code, cut-paper like the rest of the map: no `url(#)`, no mask, no filter.
import { PAPER_SHADOW_FILL } from '../puppet/rig'
import type { MapSign } from '../zoo/signs'
import { strokePath } from './NotebookKeepsake'

const WOOD = '#f0d9a6'
const WOOD_EDGE = '#9a6636'
const POST = '#b07a45'
const INK = '#2a3442'

/** Where the ink goes, as a share of the board. */
const INK_AREA = { x: 0.08, y: 0.1, w: 0.84, h: 0.8 }

function MapSignInk({ strokes, w, h }: { strokes: MapSign['writing'] & object; w: number; h: number }) {
  const points = strokes.strokes.flat()
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const ww = Math.max(Math.max(...xs) - left, 1)
  const hh = Math.max(Math.max(...ys) - top, 1)
  const pad = Math.max(ww, hh) * 0.03
  return (
    <svg
      x={w * INK_AREA.x}
      y={h * INK_AREA.y}
      width={w * INK_AREA.w}
      height={h * INK_AREA.h}
      viewBox={`${(left - pad).toFixed(1)} ${(top - pad).toFixed(1)} ${(ww + pad * 2).toFixed(1)} ${(hh + pad * 2).toFixed(1)}`}
      preserveAspectRatio="xMidYMid meet"
      overflow="hidden"
    >
      {strokes.strokes.map((stroke, i) => (
        <path key={i} d={strokePath(stroke)} fill="none" stroke={INK} strokeWidth={Math.max(ww, hh) * 0.034} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

/** What the rain left: pale streaks and a few soft stains. */
function Smudges({ w, h }: { w: number; h: number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={w * 0.3} cy={h * 0.36} rx={w * 0.2} ry={h * 0.16} fill="#a08560" opacity={0.2} />
      <ellipse cx={w * 0.64} cy={h * 0.5} rx={w * 0.22} ry={h * 0.12} fill="#8d7a63" opacity={0.18} />
      <ellipse cx={w * 0.45} cy={h * 0.64} rx={w * 0.14} ry={h * 0.09} fill="#a08560" opacity={0.16} />
      <path d={`M${w * 0.18} ${h * 0.12}Q${w * 0.22} ${h * 0.3} ${w * 0.16} ${h * 0.55}`} fill="none" stroke="#9db3c4" strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
      <path d={`M${w * 0.52} ${h * 0.1}Q${w * 0.56} ${h * 0.3} ${w * 0.5} ${h * 0.6}`} fill="none" stroke="#9db3c4" strokeWidth={1.4} strokeLinecap="round" opacity={0.5} />
      <path d={`M${w * 0.8} ${h * 0.14}Q${w * 0.84} ${h * 0.3} ${w * 0.78} ${h * 0.5}`} fill="none" stroke="#9db3c4" strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
    </g>
  )
}

export function MapSignBoard({ sign }: { sign: MapSign }) {
  const { x, y, w, h } = sign.spot.box
  const boardH = h * 0.78
  const post = Math.max(3, w * 0.07)
  // Cut by hand: the corners are not quite square.
  const board = `M1.2 1.8L${w * 0.5} 0.8L${w - 1} 1.4L${w - 0.6} ${boardH * 0.5}L${w - 1.2} ${boardH - 1}L${w * 0.5} ${boardH - 0.4}L0.8 ${boardH - 1.4}L0.4 ${boardH * 0.5}Z`
  return (
    <g transform={`translate(${x} ${y})`} data-map-sign={sign.animal} data-sign-state={sign.state} aria-hidden="true" pointerEvents="none">
      <rect x={w * 0.16} y={boardH - 2} width={post} height={h - boardH + 2} rx={1} fill={POST} />
      <rect x={w * 0.84 - post} y={boardH - 2} width={post} height={h - boardH + 2} rx={1} fill={POST} />
      <path d={board} fill={PAPER_SHADOW_FILL} transform="translate(1.2 2.2)" />
      <path d={board} fill={WOOD} stroke={WOOD_EDGE} strokeWidth={2.2} strokeLinejoin="round" />
      {sign.state === 'written' && sign.writing ? <MapSignInk strokes={sign.writing} w={w} h={boardH} /> : <Smudges w={w} h={boardH} />}
    </g>
  )
}

export default function MapSigns({ signs }: { signs: readonly MapSign[] }) {
  if (signs.length === 0) return null
  return (
    <g data-map-signs="" aria-hidden="true" pointerEvents="none">
      {signs.map((sign) => (
        <MapSignBoard key={sign.animal} sign={sign} />
      ))}
    </g>
  )
}

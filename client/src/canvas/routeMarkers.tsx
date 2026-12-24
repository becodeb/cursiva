// The marks a level puts on the sheet to say where to begin, which way to go and where
// the road ends. Cut paper like the rest of the game: flat colours, a cream cut edge so
// they read on any ground, and the one offset shadow.
import { ell } from '../puppet/geometry'
import { PAPER_SHADOW_FILL } from '../puppet/rig'

/** The start: the Pulpito's own orange. The spoken lines call it "la patita naranja". */
export const START_ORANGE = '#ef6c35'
/** The goal's pennant, the green of his cap. */
export const GOAL_GREEN = '#3e9a7f'
const POLE = '#8a5a2b'
const CREAM = '#fff4d8'
const START_R = 22
/** How far above its point the goal's pole rises. */
export const GOAL_HEIGHT = 74

interface MarkProps {
  x: number
  y: number
}

/** A round sticker with a scalloped edge, cut with fancy scissors. */
const STICKER = (() => {
  const teeth = 12
  let d = ''
  for (let i = 0; i < teeth; i++) {
    const at = (k: number, r: number): string => {
      const a = ((i + k) / teeth) * Math.PI * 2
      return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
    }
    d += `${i === 0 ? `M${at(0, 25)}` : ''}Q${at(0.5, 32)} ${at(1, 25)}`
  }
  return `${d}Z`
})()

/** The paw of his cap. */
const PAW = [ell(0, 5.5, 8, 6.6), ell(-10.2, -2.6, 3.3, 4), ell(-3.8, -8.6, 3.4, 4.3), ell(3.8, -8.6, 3.4, 4.3), ell(10.2, -2.6, 3.3, 4)].join('')

/** Where the road begins: the detective's paw, on an orange sticker. */
export function StartStamp({ x, y }: MarkProps) {
  return (
    <g transform={`translate(${x} ${y})`} data-start-stamp="">
      <path d={STICKER} transform="translate(2.5 5)" fill={PAPER_SHADOW_FILL} />
      <path d={STICKER} fill={CREAM} />
      <circle r={START_R} fill={START_ORANGE} />
      <path d={PAW} fill={CREAM} />
    </g>
  )
}

const PENNANT = `M2 -${GOAL_HEIGHT}L50 -${GOAL_HEIGHT - 17}L2 -${GOAL_HEIGHT - 34}Z`
const POLE_D = `M-3.5 0V-${GOAL_HEIGHT + 3}H3.5V0Z`

/**
 * Where it ends: a pennant planted on the last point. Another SHAPE, not only another
 * colour, so a colour-blind child never starts from it; and it stands above its point, so
 * a route that ends where it began still shows both.
 */
export function GoalFlag({ x, y, scale = 1 }: MarkProps & { scale?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} data-goal-flag="">
      <g transform={scale === 1 ? undefined : `scale(${scale})`}>
        <path d={POLE_D + PENNANT + ell(0, 0, 12, 12)} transform="translate(3 5)" fill={PAPER_SHADOW_FILL} />
        <circle r={12} fill={CREAM} />
        <path d={POLE_D} fill={POLE} />
        <circle r={7} fill={POLE} />
        <path d={PENNANT} fill={GOAL_GREEN} />
      </g>
    </g>
  )
}

/**
 * Which way to go. A NOTCHED dart, not a plain triangle: a near-equilateral triangle has
 * no vertex that reads as "the point" at the ~23 px it renders at, while swept-back barbs
 * and a concave tail leave one sharp tip. Rest orientation is +x (`screen/directionArrow.ts`).
 */
const DART = '26,0 -14,-16 -5,0 -14,16'
export function DirectionDart({ x, y, angle }: MarkProps & { angle: number }) {
  const turn = `rotate(${angle})`
  return (
    <g pointerEvents="none">
      <path d="M26 0L-14 -16L-5 0L-14 16Z" fill={PAPER_SHADOW_FILL} stroke={PAPER_SHADOW_FILL} strokeWidth={7} strokeLinejoin="round" transform={`translate(${x + 2} ${y + 4}) ${turn}`} />
      <path d="M26 0L-14 -16L-5 0L-14 16Z" fill={CREAM} stroke={CREAM} strokeWidth={7} strokeLinejoin="round" transform={`translate(${x} ${y}) ${turn}`} />
      <polygon points={DART} fill={START_ORANGE} transform={`translate(${x} ${y}) ${turn}`} />
    </g>
  )
}
